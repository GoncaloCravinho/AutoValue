from pydantic import BaseModel, EmailStr, Field, ConfigDict, computed_field, field_validator
from typing import Literal
from datetime import datetime
from math import isfinite


MAX_ASKING_PRICE = 10_000_000

class CarInput(BaseModel):
    brand: str = Field(min_length=1)
    model: str = Field(min_length=1)
    year: int = Field(ge=1967,le=2026)
    fuel: Literal["Diesel","Electric","Gasoline","Hybrid"]
    transmission: Literal["Automatic","Manual"]
    power: float = Field(gt=5, le=1050)
    mileage: float = Field(ge=0, le=1000000)


class PredictionResponse(BaseModel):
    estimated_price: float


class MileageInsightsInput(BaseModel):
    brand: str = Field(min_length=1)
    model: str = Field(min_length=1)
    year: int = Field(ge=1967, le=2026)
    fuel: Literal["Diesel", "Electric", "Gasoline", "Hybrid"]
    transmission: Literal["Automatic", "Manual"]
    power: float = Field(gt=5, le=1050)


class MileageInsightsResponse(BaseModel):
    mileage: list[int]
    estimated_prices: list[float]


class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value):
        if isinstance(value, str):
            return value.strip()

        return value
    

class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class EstimateCreate(CarInput):
    pass


class EstimateResponse(EstimateCreate):
    id: int
    estimated_price: float = Field(ge=0)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ListingCreate(CarInput):
    mileage: int = Field(ge=0, le=1000000)

    asking_price: float = Field(
        gt=0,
        le=MAX_ASKING_PRICE,
        allow_inf_nan=False
    )

    description: str | None = Field(
        default=None,
        max_length=2000
    )


class ListingUpdate(BaseModel):
    asking_price: float = Field(
        gt=0,
        le=MAX_ASKING_PRICE,
        allow_inf_nan=False
    )

    description: str | None = Field(
        default=None,
        max_length=2000
    )

    model_config = ConfigDict(extra="forbid")


class ListingResponse(ListingCreate):
    id: int
    user_id: int
    created_at: datetime
    image_url: str | None = None
    estimated_price: float | None = None

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def price_tolerance(self) -> float | None:

        if (
            self.estimated_price is None
            or not isfinite(self.estimated_price)
            or self.estimated_price <= 0
        ):
            return None

        return round(
            max(1000, self.estimated_price * 0.05),
            2
        )

    @computed_field
    @property
    def market_category(self) -> Literal[
        "below_market",
        "fair_market",
        "above_market"
    ] | None:

        tolerance = self.price_tolerance

        if tolerance is None:
            return None

        lower_bound = self.estimated_price - tolerance
        upper_bound = self.estimated_price + tolerance

        if self.asking_price < lower_bound:
            return "below_market"

        elif self.asking_price > upper_bound:
            return "above_market"

        else:
            return "fair_market"


class ListingDetailsResponse(ListingResponse):
    seller_email: EmailStr