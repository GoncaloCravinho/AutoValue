
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.database import get_db

from app.schemas import (
    CarInput,
    PredictionResponse,
    MileageInsightsInput,
    MileageInsightsResponse,
    ListingUpdate,
    UserCreate,
    UserResponse,
    UserLogin,
    TokenResponse,
    UserUpdate
)

from app.services.prediction import (
    predict_price,
    predict_mileage_insights,
)

from app.services.auth import (
    hash_password,
    verify_password,
    create_access_token,
)

from app.db_models import User, Estimate, Listing
from app.schemas import (
    EstimateCreate,
    EstimateResponse,
    ListingCreate,
    ListingResponse,
    ListingDetailsResponse
)
from app.dependencies import get_current_user

from pathlib import Path
from uuid import uuid4
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

# FastAPI application

app = FastAPI(
    title="AutoValue API",
    description="Backend API for AutoValue",
    version="1.0.0",
)

# Request validation error handler

@app.exception_handler(RequestValidationError)
async def validation_error_handler(request, exc):
    return JSONResponse(
        status_code=422,
        content={
            "detail": [
                {
                    "loc": error["loc"],
                    "msg": error["msg"],
                    "type": error["type"]
                }
                for error in exc.errors()
            ]
        }
    )


# CORS configuration

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)

# Image storage configuration

BASE_DIR = Path(__file__).resolve().parents[1]

UPLOAD_DIR = BASE_DIR / "uploads"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads"
)

# Listing image helpers

def thumbnail_path(image_path: Path) -> Path:
    return image_path.with_name(f"{image_path.stem}_thumb.webp")


def delete_image_versions(image_url: str | None) -> None:
    if not image_url:
        return

    image_path = UPLOAD_DIR / Path(image_url).name

    for path in (image_path, thumbnail_path(image_path)):
        try:
            path.unlink(missing_ok=True)
        except OSError as error:
            print(f"Unable to delete listing image {path.name}: {error}")


# Home endpoint

@app.get("/")
def home():
    return {"message": "Welcome to AutoValue API"}


# Health check

@app.get("/api/health")
def health():
    return {"status": "ok"}


# Car price prediction

@app.post(
    "/api/predict",
    response_model=PredictionResponse,
)
def predict(car: CarInput):

    try:
        estimated_price = predict_price(car.model_dump())

        return PredictionResponse(
            estimated_price=round(estimated_price, 2)
        )

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error


# Mileage insights

@app.post(
    "/api/insights/mileage",
    response_model=MileageInsightsResponse,
)
def mileage_insights(car: MileageInsightsInput):

    try:
        insights = predict_mileage_insights(
            car.model_dump()
        )

        return MileageInsightsResponse(**insights)

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error


# User registration

@app.post(
    "/api/users/register",
    response_model=UserResponse,
    status_code=201,
)
def register_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
):

    email = str(user_data.email).lower()

    existing_user = db.scalar(
        select(User).where(func.lower(User.email) == email)
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered.",
        )

    new_user = User(
        name=user_data.name,
        email=email,
        password_hash=hash_password(user_data.password),
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


# User login

@app.post(
    "/api/users/login",
    response_model=TokenResponse,
)
def login_user(
    credentials: UserLogin,
    db: Session = Depends(get_db),
):

    email = str(credentials.email).lower()

    user = db.scalar(
        select(User).where(func.lower(User.email) == email)
    )

    if user is None or not verify_password(
        credentials.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(user.id)

    return TokenResponse(
        access_token=token,
        token_type="bearer",
    )



@app.get("/api/users/me", response_model=UserResponse)
def get_my_profile(
    current_user: User = Depends(get_current_user)
):
    return current_user


# Save vehicle estimate

@app.post("/api/estimates", status_code=201)
def save_estimate(
    estimate_data: EstimateCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Calculate vehicle price on the server

    try:
        estimated_price = predict_price(
            estimate_data.model_dump()
        )

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        ) from error

    # Save estimate

    new_estimate = Estimate(
        user_id=current_user.id,
        estimated_price=round(estimated_price, 2),
        **estimate_data.model_dump()
    )

    db.add(new_estimate)
    db.commit()
    db.refresh(new_estimate)

    return {
        "id": new_estimate.id,
        "message": "Estimate saved successfully."
    }


@app.get("/api/estimates", response_model=list[EstimateResponse])
def get_my_estimates(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    estimates = db.scalars(
        select(Estimate)
        .where(Estimate.user_id == current_user.id)
        .order_by(Estimate.created_at.desc())
    ).all()

    return estimates



@app.patch("/api/users/me", response_model=UserResponse)
def update_profile(
    user_data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    name = user_data.name.strip()
    email = user_data.email.lower()

    if len(name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Name must contain at least 2 characters."
        )

    existing_user = db.scalar(
        select(User).where(
            func.lower(User.email) == email,
            User.id != current_user.id
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email is already in use."
        )

    current_user.name = name
    current_user.email = email

    db.commit()
    db.refresh(current_user)

    return current_user




# Create marketplace listing

@app.post(
    "/api/listings",
    response_model=ListingResponse,
    status_code=201,
)
def create_listing(
    listing_data: ListingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Extract model input features

    car_data = CarInput(
        brand=listing_data.brand,
        model=listing_data.model,
        year=listing_data.year,
        fuel=listing_data.fuel,
        transmission=listing_data.transmission,
        power=listing_data.power,
        mileage=listing_data.mileage
    )

    # Estimate vehicle market price

    try:
        estimated_price = predict_price(
            car_data.model_dump()
        )

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        ) from error

    # Create listing

    new_listing = Listing(
        user_id=current_user.id,
        estimated_price=round(estimated_price, 2),
        **listing_data.model_dump()
    )

    db.add(new_listing)
    db.commit()
    db.refresh(new_listing)

    return new_listing



# Get all marketplace listings

@app.get("/api/listings", response_model=list[ListingResponse])
def get_listings(db: Session = Depends(get_db)):
    listings = db.scalars(
        select(Listing)
        .order_by(Listing.created_at.desc())
    ).all()

    return listings


# Get listings from the authenticated user

@app.get("/api/listings/me", response_model=list[ListingResponse])
def get_my_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    listings = db.scalars(
        select(Listing)
        .where(Listing.user_id == current_user.id)
        .order_by(Listing.created_at.desc())
    ).all()

    return listings


# Update a marketplace listing

@app.patch("/api/listings/{listing_id}", response_model=ListingResponse)
def update_listing(
    listing_id: int,
    listing_data: ListingUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    listing = db.get(Listing, listing_id)

    if listing is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found."
        )

    if listing.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You are not allowed to edit this listing."
        )

    for field, value in listing_data.model_dump(exclude_unset=True).items():
        setattr(listing, field, value)

    db.commit()
    db.refresh(listing)

    return listing


# Delete a marketplace listing

@app.delete("/api/listings/{listing_id}")
def delete_listing(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    listing = db.get(Listing, listing_id)

    if listing is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found."
        )

    if listing.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You are not allowed to delete this listing."
        )

    # Store image path before deleting the listing

    image_url = listing.image_url

    # Delete listing from database

    db.delete(listing)
    db.commit()

    # Delete both associated image versions

    delete_image_versions(image_url)

    return {
        "message": "Listing deleted successfully."
    }


# Get a marketplace listing by ID


# Get a marketplace listing by ID

@app.get(
    "/api/listings/{listing_id}",
    response_model=ListingDetailsResponse
)
def get_listing(
    listing_id: int,
    db: Session = Depends(get_db)
):
    listing = db.get(Listing, listing_id)

    if listing is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found."
        )

    # Get listing owner

    seller = db.get(User, listing.user_id)

    if seller is None:
        raise HTTPException(
            status_code=404,
            detail="Seller not found."
        )

    # Return listing details and seller email

    return ListingDetailsResponse(
    **ListingResponse.model_validate(listing).model_dump(
        exclude={"price_tolerance", "market_category"}
    ),
    seller_email=seller.email
)



# Upload a marketplace listing image

@app.post(
    "/api/listings/{listing_id}/image",
    response_model=ListingResponse
)
def upload_listing_image(
    listing_id: int,
    image: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find listing

    listing = db.get(Listing, listing_id)

    if listing is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found."
        )

    # Verify ownership

    if listing.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You are not allowed to upload images to this listing."
        )

    # Validate file size

    max_size = 5 * 1024 * 1024

    contents = image.file.read(max_size + 1)

    if len(contents) > max_size:
        raise HTTPException(
            status_code=413,
            detail="Image must not exceed 5 MB."
        )

    # Validate and optimize image

    try:
        with Image.open(BytesIO(contents)) as uploaded_image:

            if uploaded_image.format not in ["JPEG", "PNG", "WEBP"]:
                raise HTTPException(
                    status_code=415,
                    detail="Only JPEG, PNG and WebP images are supported."
                )

            if uploaded_image.width * uploaded_image.height > 25000000:
                raise HTTPException(
                    status_code=413,
                    detail="Image resolution is too large."
                )

            optimized_image = ImageOps.exif_transpose(uploaded_image)

            optimized_image = optimized_image.convert("RGB")

            # Create thumbnail from the decoded image

            thumbnail = optimized_image.copy()
            thumbnail.thumbnail((800, 800), Image.Resampling.LANCZOS)

            thumbnail_output = BytesIO()
            thumbnail.save(
                thumbnail_output,
                format="WEBP",
                quality=75,
                method=4
            )

            # Create detailed image

            optimized_image.thumbnail((1600, 1200))

            output = BytesIO()

            optimized_image.save(
                output,
                format="WEBP",
                quality=80,
                method=4
            )

    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image."
        )

    # Generate unique filename

    filename = f"{uuid4().hex}.webp"

    file_path = UPLOAD_DIR / filename
    thumb_path = thumbnail_path(file_path)

    old_image_url = listing.image_url

    # Save both image versions and update database

    try:
        file_path.write_bytes(output.getvalue())
        thumb_path.write_bytes(thumbnail_output.getvalue())

        listing.image_url = f"/uploads/{filename}"

        db.commit()

    except Exception:
        db.rollback()

        delete_image_versions(f"/uploads/{filename}")

        raise HTTPException(
            status_code=500,
            detail="Unable to save listing image."
        )

    # Remove both versions of the previous image, if one exists

    delete_image_versions(old_image_url)

    db.refresh(listing)

    return listing

