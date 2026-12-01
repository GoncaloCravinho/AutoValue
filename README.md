# AutoValue

**Machine learning-powered used-car valuation and marketplace platform.**

AutoValue is a full-stack web application that estimates the market value of used cars, enables users to publish and explore vehicle listings, and provides interactive insights into the relationship between mileage and estimated vehicle prices.

The project was developed as part of the **Web Development** course of the **Bachelor's Degree in Data Science for Management** at **Coimbra Business School | ISCAC**, during the 2026/2027 academic year.

## Project Overview

AutoValue brings together a responsive web interface, a trained LightGBM regression model, a FastAPI REST API and a relational SQLite database. Its objective is to support more informed decisions in the used-car market by combining vehicle price estimation with a functional marketplace.

The application integrates machine learning inference directly into its core functionalities, from individual vehicle valuations to market price comparisons and mileage-based insights.

## Features

### Home

A responsive landing page introducing AutoValue and providing access to its main functionalities.

### Estimate

Users can estimate the market value of a used vehicle based on seven characteristics:

- Brand and model
- Year of manufacture
- Mileage (km)
- Fuel type
- Transmission
- Engine power (hp)

Brand and model selection is dynamically populated using JSON data derived from the vehicle dataset used for model training. The form sends the selected characteristics to the FastAPI backend, which runs the trained LightGBM model and returns an estimated price in euros.

Authenticated users can save their estimates and review them later in their personal profile. When an estimate is saved, the backend recalculates the price from the submitted vehicle characteristics rather than trusting a price supplied by the browser.

### Marketplace

A dynamic marketplace that retrieves persistent vehicle listings from the backend. Its functionality includes:

- Vehicle cards with photographs, specifications and asking prices.
- Filtering by brand and maximum price, with a reset option.
- Market price indicators comparing asking prices with model-based estimates: **Below Market**, **Fair Market** and **Above Market**.
- Navigation to individual vehicle detail pages.
- Optimized image delivery using WebP thumbnails.

### Car Details

Each listing has a dedicated detail page presenting the vehicle photograph, technical specifications, asking price, description and seller contact information.

The market price analysis compares the asking price with the model's estimated market value. It includes a visual price scale, a market classification, and the absolute and percentage differences between the asking and estimated prices.

### Sell Your Car

Authenticated users can publish vehicle listings by entering technical characteristics, an asking price, an optional description and an optional photograph. The interface includes image preview and client-side validation. The backend validates the submitted data, generates a market price estimate and stores the listing in SQLite. Asking prices must be finite, greater than zero and no higher than €10,000,000. The creation and editing forms also enforce the maximum price.

### Market Insights

An interactive Chart.js 4.6.2 visualization explores how the estimated price of a selected vehicle changes with mileage. The backend evaluates the trained model at mileage values from 0 to 200,000 km, in increments of 10,000 km, while keeping the other vehicle characteristics fixed.

The chart represents model-based estimates rather than observed transactions or a forecast of future depreciation over time.

### Authentication and User Profile

AutoValue supports user registration, login and logout, with password hashing and time-limited JSON Web Tokens (JWTs).

Authenticated users can:

- View and update their account information.
- View their own vehicle listings.
- Edit listing prices and descriptions or delete listings.
- View their previously saved vehicle price estimates.

## Technology Stack

| Layer                      | Technologies                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| Frontend                   | HTML5, CSS3, vanilla JavaScript, Chart.js 4.6.2                                             |
| Backend                    | Python, FastAPI, Pydantic, Uvicorn                                                          |
| Machine learning           | LightGBM, scikit-learn, pandas, NumPy, Joblib                                               |
| Database                   | SQLite, SQLAlchemy                                                                          |
| Authentication             | PyJWT, pwdlib (Argon2), python-dotenv                                                       |
| Image processing           | Pillow, WebP                                                                                |
| Development and validation | VS Code, Live Server, DB Browser for SQLite, Git, GitHub, W3C validators, Chrome Lighthouse |

## Machine Learning Model

The vehicle price estimation engine uses a trained LightGBM regression model stored in `backend/models/autovalue_model.joblib`.

The serialized artifact includes the trained model, the categorical values used during training, and the expected input features and their order. The prediction service prepares incoming data accordingly before performing inference. A shared validation function checks the trained categorical values and verifies brand-model combinations against `data/models_by_brand.json`. This validation is used for individual predictions, mileage-based insights, saved estimates and new marketplace listings.

The same model supports three application functionalities:

1. Individual vehicle price estimation.
2. Market price estimation and comparison for marketplace listings.
3. Mileage-based price analysis in Market Insights.

The model is loaded by the backend and does not need to be retrained to run the application. Predictions are indicative estimates, not guaranteed sale prices or professional appraisals. Their reliability depends on the training data and the vehicle characteristics supplied.

## Application Architecture

```text
                  Web browser
      HTML / CSS / JavaScript / Chart.js
                       |
                HTTP / JSON / JWT
                       |
                  FastAPI API
             /         |         \
       SQLAlchemy   LightGBM     Pillow
           |           |            |
         SQLite    Joblib model   WebP images
           |                       /       \
        Users                 Detailed   Thumbnails
        Listings
        Estimates
```

The frontend communicates with the backend through REST endpoints. FastAPI coordinates request validation, authentication, business logic, database access and machine learning inference. SQLite stores user accounts, listings and saved estimates, while vehicle photographs are stored separately in the filesystem.

### Database

The relational database contains three main tables: `users`, `listings` and `estimates`. Each listing and saved estimate is associated with its owner through a foreign key. User email addresses are unique, and passwords are stored as hashes rather than plaintext.

### Authentication and access control

- JWT bearer authentication with a 30-minute token lifetime.
- Argon2 password hashing through pwdlib.
- Authentication tokens stored in browser session storage.
- Ownership checks for listing updates, image uploads and deletion.
- Server-side validation of API requests using Pydantic.
- JWT signing key supplied through a local environment variable, not embedded in source code.

The local configuration is intended for development. Public deployment requires HTTPS and an appropriate production CORS and security configuration.

### Server-side validation and data integrity

- Listing creation and updates reject non-finite, non-positive and excessively high asking prices. The maximum is defined by the shared `MAX_ASKING_PRICE` constant in `schemas.py`.
- A dedicated `ListingUpdate` schema restricts listing edits to the asking price and optional description. Unexpected fields are rejected, and an omitted description is preserved. Technical vehicle characteristics and their original estimate cannot be changed through this endpoint.
- Saved estimates are recalculated by the backend using LightGBM; the client does not supply the authoritative estimated price.
- Brand-model combinations are validated centrally by the prediction service, independently of frontend dropdowns.
- Registration trims surrounding whitespace from the name before checking its length, without modifying passwords.
- A custom FastAPI validation error handler returns HTTP 422 with the error location, message and type, without echoing invalid input values or sensitive submitted data.
- The Marketplace filters invalid asking prices in successful API responses as an additional frontend safeguard.

These checks apply to new requests. Existing database records are not automatically repaired, and invalid legacy data can still cause response validation errors. The SQLite database should contain valid records before deployment.

### Image optimization

Uploaded JPEG, PNG and WebP photographs are validated and converted to WebP. The maximum accepted upload size is 5 MB (5 MiB), and the backend checks image resolution before processing.

| Image variant       | Maximum dimensions | WebP quality | Usage                   |
| ------------------- | ------------------ | -----------: | ----------------------- |
| Detailed photograph | 1600 × 1200 px     |           80 | Car Details             |
| Thumbnail           | 800 × 800 px       |           75 | Marketplace and Profile |

Both variants preserve the original aspect ratio. The database stores the detailed image URL, and thumbnails use the same filename with the `_thumb.webp` suffix. The frontend falls back to the detailed image if the thumbnail cannot be loaded, and displays a placeholder if neither variant is available.

New uploads generate both variants automatically. The backend is designed to remove both files when a listing is deleted or a photograph is replaced, and to clean up newly created files if saving the image fails.

## Project Structure

```text
AutoValue/
├── index.html
├── estimate.html
├── marketplace.html
├── car-details.html
├── market-insights.html
├── login.html
├── register.html
├── profile.html
├── sell-car.html
├── css/
├── javascript/
├── images/
├── data/
│   └── models_by_brand.json
├── wireframes/
├── .gitignore
├── README.md
└── backend/
    ├── app/
    │   ├── main.py
    │   ├── database.py
    │   ├── db_models.py
    │   ├── schemas.py
    │   ├── dependencies.py
    │   └── services/
    │       ├── prediction.py
    │       └── auth.py
    ├── models/
    │   └── autovalue_model.joblib
    ├── uploads/                  # Generated locally
    ├── autovalue.db              # Generated locally
    ├── .env                      # Local configuration
    └── requirements.txt
```

The virtual environment, local database, `.env`, uploaded photographs and temporary files are excluded from version control. The `wireframes/` directory contains the desktop and mobile design mockups.

## Running the Project Locally

### Requirements

- Python 3.12 (the development environment used by the project).
- A modern web browser.
- Internet access for the initial dependency installation and the Chart.js CDN.
- VS Code with Live Server (optional).

### 1. Obtain the project

Clone the GitHub repository using its **Code** menu or download and extract the repository ZIP. Open the project root in a terminal.

### 2. Configure the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

The activation command above is for macOS/Linux. On Windows PowerShell, use `.venv\Scripts\Activate.ps1` after creating the virtual environment (use `python` instead of `python3` if necessary). The `uvloop` dependency is conditional and is skipped on Windows, where Uvicorn can use `asyncio`. Dependency installation and `pip check` were validated on macOS; a complete Windows installation has not yet been tested.

Create a file named `.env` inside `backend/` if it does not already exist. Generate a unique signing key locally:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Set the generated value in `backend/.env`:

```dotenv
JWT_SECRET_KEY=replace_with_your_generated_secret
```

Never commit this file or reuse the placeholder as a real signing key. Keep an existing secret if you intend to preserve existing sessions.

### 3. Initialize the database

For a fresh installation, run the following command from `backend/`, with the virtual environment active:

```bash
python -c "from app.database import Base, engine; import app.db_models; Base.metadata.create_all(bind=engine)"
```

This creates the SQLite database and any missing tables. It does not migrate an older database schema. A fresh installation starts without registered users, listings or saved estimates; these can be created through the application.

### 4. Start the backend

```bash
python -m uvicorn app.main:app --reload
```

| Resource                      | Local URL                          |
| ----------------------------- | ---------------------------------- |
| API                           | <http://127.0.0.1:8000>            |
| Interactive API documentation | <http://127.0.0.1:8000/docs>       |
| Health check                  | <http://127.0.0.1:8000/api/health> |

The backend must remain running while using the application. The trained model is included in the repository, and the uploads directory is created by the backend as needed. Keep the root-level `data/models_by_brand.json` file available to the backend because it is required for prediction validation.

### 5. Start the frontend

In a second terminal, from the project root, run:

```bash
python3 -m http.server 5500 --bind 127.0.0.1
```

Alternatively, open `index.html` in VS Code using **Open with Live Server** (port 5500).

Access the application at <http://127.0.0.1:5500/index.html>.

Do not open the HTML files directly using `file://`, as the application uses HTTP requests for JSON data and backend communication. The development API address is `http://127.0.0.1:8000`, and CORS is configured for the local frontend on port 5500.

## REST API

The full interactive API reference is available at `/docs` when the backend is running.

| Method | Endpoint                           | Purpose                                         | Authentication |
| ------ | ---------------------------------- | ----------------------------------------------- | -------------- |
| GET    | `/api/health`                      | Health check                                    | No             |
| POST   | `/api/predict`                     | Estimate vehicle price                          | No             |
| POST   | `/api/insights/mileage`            | Generate mileage-based estimates                | No             |
| POST   | `/api/users/register`              | Register a new user                             | No             |
| POST   | `/api/users/login`                 | Obtain an access token                          | No             |
| GET    | `/api/users/me`                    | Retrieve account information                    | Yes            |
| PATCH  | `/api/users/me`                    | Update account information                      | Yes            |
| GET    | `/api/estimates`                   | Retrieve saved estimates                        | Yes            |
| POST   | `/api/estimates`                   | Calculate and save an estimate                  | Yes            |
| GET    | `/api/listings`                    | Retrieve marketplace listings                   | No             |
| GET    | `/api/listings/me`                 | Retrieve the user's listings                    | Yes            |
| GET    | `/api/listings/{listing_id}`       | Retrieve listing details                        | No             |
| POST   | `/api/listings`                    | Publish a listing                               | Yes            |
| PATCH  | `/api/listings/{listing_id}`       | Update an owned listing's price and description | Yes            |
| DELETE | `/api/listings/{listing_id}`       | Delete an owned listing                         | Yes            |
| POST   | `/api/listings/{listing_id}/image` | Upload or replace a listing photograph          | Yes            |

## Quality Assurance and Performance

The application has undergone iterative local testing and optimization for desktop and mobile devices.

| Validation          | Recorded result                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| W3C HTML validation | 9/9 files validated without errors or warnings                                                         |
| W3C CSS validation  | 10/10 files validated without errors; informational or compatibility warnings accepted where justified |
| Responsive layout   | Manual testing at 320, 360, 768, 1024 and 1440 px                                                      |
| Lighthouse          | All nine pages audited in desktop and mobile modes                                                     |

Performance improvements include optimized WebP assets, thumbnail generation, prioritized loading of the first marketplace photograph, lazy loading of secondary images, and preloading of the Market Insights background. Accessibility improvements include semantic HTML, descriptive image alternative text, keyboard navigation, skip links, ARIA attributes and targeted color contrast adjustments. Unique page titles and meta descriptions support basic SEO.

Selected local Lighthouse performance results (30 November–1 December 2026):

| Page / device                | Before optimization | After optimization |
| ---------------------------- | ------------------: | -----------------: |
| Marketplace / Mobile         |                  84 |                 98 |
| Market Insights / Mobile     |                  90 |                 96 |
| Profile / Desktop and Mobile |                 100 |                100 |

These are observed scores from local audits, not guaranteed production results. The Car Details page still exhibits layout shifts when dynamic vehicle images and information are loaded; performance can fall below 90 depending on the listing and test run. Further improvements to image dimension metadata and layout stability remain possible. Automated accessibility scores do not replace manual accessibility testing.

### API and functional regression testing

Following a technical review on 1 December 2026, the application was hardened against invalid prices, manipulated saved estimates, unauthorized changes to vehicle characteristics, invalid brand-model combinations and whitespace-only registration names. A second review of commit `5b2ae79` reported the following results from API and browser tests:

| Test case                                                                    | Reported result                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Invalid listing prices, including Infinity, NaN and values above the maximum | HTTP 422; no invalid listing created or updated              |
| Client-supplied estimated price                                              | Ignored; the backend calculates and saves its own prediction |
| Attempt to edit technical vehicle characteristics                            | HTTP 422; unexpected fields rejected                         |
| Invalid brand-model combination                                              | HTTP 422 across all four prediction-related operations       |
| Whitespace-only registration name                                            | HTTP 422; valid names trimmed                                |
| Listing ownership and authentication                                         | Existing access controls preserved                           |
| Image upload and thumbnail generation                                        | Existing behavior preserved                                  |
| Estimate, Market Insights, Profile and Marketplace                           | Browser workflows reported to work without console errors    |

The second review reported no regressions in the tested workflows. Subsequent minor changes aligned the price forms with the backend maximum, centralized the backend price limit, pinned Chart.js to version 4.6.2 and improved Python formatting. The Chart.js version is fixed in the CDN URL to reduce the risk of unexpected library updates. These results describe local and review-reported testing, not a comprehensive security audit or an automated CI test suite.

## Current Status and Deployment

The core full-stack application is implemented and operational in the local development environment. The frontend, REST API, machine learning model, user authentication, SQLite persistence, marketplace and image optimization are integrated.

Public deployment and production validation remain pending. GitHub Pages can host the static frontend, but cannot run the FastAPI backend. A fully functional public version requires a Python-capable host with HTTPS, updated frontend API references and CORS settings, an environment-provided JWT secret, access to the trained model and brand-model JSON, and persistent storage for the SQLite database and uploaded images. The scope of backend hosting for the academic submission remains to be confirmed.

Final validation on the published site, including Lighthouse audits and tests in two browsers and on a real mobile device, remains pending. The current vehicle year upper bound is 2026; extending it requires reviewing the accepted input range and the model's training coverage. JWT logout clears the browser token but does not revoke an already issued token before its expiry. Seller contact email addresses are visible on public listing details, as part of the current marketplace design.

The public application URL will be added to this README once deployment is complete.

## Author

**Gonçalo Cravinho**

Bachelor's Degree in Data Science for Management  
Coimbra Business School | ISCAC  
Web Development — 2026/2027
