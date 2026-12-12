# AutoValue

**Machine learning-powered used-car valuation and marketplace platform.**

AutoValue is a full-stack web application that estimates the market value of used cars, enables users to publish and explore vehicle listings, and provides interactive insights into the relationship between mileage and estimated vehicle prices.

The project was developed as part of the **Web Development** course of the **Bachelor's Degree in Data Science for Management** at **Coimbra Business School | ISCAC**, during the 2026/2027 academic year.

## Project Overview

AutoValue combines a responsive web interface, a native PHP REST API, a trained LightGBM regression model and a relational SQLite database. Its objective is to support more informed decisions in the used-car market by combining model-based vehicle valuations with a functional marketplace.

The application integrates machine learning inference into its core functionalities, from individual vehicle valuations to market price comparisons and mileage-based insights. PHP handles the application logic, authentication, persistence and image processing, while Python is used exclusively for machine learning inference.

The frontend and API are served from the same origin. The application does not require a separate Python web server, a PHP framework or a JavaScript build process.

## Features

### Home

A responsive landing page introducing AutoValue and providing access to its main functionalities.

### Estimate

Users can estimate the market value of a used vehicle based on seven characteristics:

- Brand
- Model
- Year of manufacture
- Mileage (km)
- Fuel type
- Transmission
- Engine power (hp)

Brand and model selection is dynamically populated using JSON data derived from the vehicle dataset used for model training. The form sends the selected characteristics to the PHP backend, which validates the input, invokes the trained LightGBM model through Python and returns an estimated price in euros.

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

The market classification uses a tolerance equal to the greater of €1,000 or 5% of the estimated price, rounded to two decimal places. Asking prices below the lower bound are classified as Below Market, prices within the tolerance as Fair Market, and prices above the upper bound as Above Market. When a valid positive estimate is unavailable, the market indicator is not calculated.

### Sell Your Car

Authenticated users can publish vehicle listings by entering technical characteristics, an asking price, an optional description and an optional photograph. The interface includes image preview and client-side validation.

The backend validates the submitted data, generates a market price estimate and stores the listing in SQLite. Asking prices must be finite, greater than zero and no higher than €10,000,000. The creation and editing forms also enforce the maximum price.

Listing creation and image upload are separate operations. If a photograph cannot be uploaded after a listing is created, the listing remains published without the photograph, and the user is informed of the upload failure.

### Market Insights

An interactive Chart.js 4.6.2 visualization explores how the estimated price of a selected vehicle changes with mileage. The backend evaluates the trained model at 21 mileage values, from 0 to 200,000 km in increments of 10,000 km, while keeping the other vehicle characteristics fixed.

The chart represents model-based estimates rather than observed transactions or a forecast of future depreciation over time.

### Authentication and User Profile

AutoValue supports user registration, login and logout through server-side PHP sessions, Argon2id password hashing and CSRF protection.

Authenticated users can:

- View and update their account information.
- View their own vehicle listings.
- Edit listing prices and descriptions or delete listings.
- View their previously saved vehicle price estimates.

Logout destroys the authenticated server-side session and removes the corresponding browser session cookie.

## Technology Stack

| Layer                      | Technologies                                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                   | HTML5, CSS3, vanilla JavaScript, Chart.js 4.6.2                                                                                        |
| Backend                    | Native PHP, REST API, JSON                                                                                                             |
| Machine learning           | Python 3.12, LightGBM, scikit-learn, pandas, NumPy, SciPy, Joblib                                                                      |
| PHP–Python integration     | `proc_open()`, standard input/output, JSON                                                                                             |
| Database                   | SQLite, PHP PDO (`pdo_sqlite`)                                                                                                         |
| Authentication             | PHP sessions, Argon2id, HTTP cookies, CSRF tokens                                                                                      |
| Image processing           | PHP GD, EXIF, WebP                                                                                                                     |
| Development and validation | VS Code, PHP development server, Node.js (syntax checking only), DB Browser for SQLite, Git, GitHub, W3C validators, Chrome Lighthouse |

## Machine Learning Model

The vehicle price estimation engine uses a trained LightGBM regression model stored in `backend/models/autovalue_model.joblib`.

The serialized artifact includes the trained model, the categorical values used during training, and the expected input features and their order. The Python inference script prepares incoming data accordingly before performing inference. A shared validation function checks the trained categorical values and verifies brand-model combinations against `public/data/models_by_brand.json`.

The same model supports three main application functionalities:

1. Individual vehicle price estimation, including saved estimates.
2. Market price estimation and comparison for marketplace listings.
3. Mileage-based price analysis in Market Insights.

PHP validates incoming vehicle characteristics and invokes `backend/ml/predict.py` in one of two modes: `predict` for an individual valuation or `mileage` for the mileage-based analysis. The Python script receives JSON through standard input and returns JSON through standard output. PHP manages the subprocess, applies a time limit and handles execution errors.

The model is loaded for each inference invocation. No training is performed when running the application, and no separate Python API or web server is required.

The model is included in the repository. Predictions are indicative estimates, not guaranteed sale prices or professional appraisals. Their reliability depends on the training data and the vehicle characteristics supplied. The application validates vehicle years up to 2026; extending this range requires reviewing both the accepted inputs and the model's training coverage.

## Application Architecture

```text
                      Web browser
             HTML / CSS / JavaScript / Chart.js
                            |
               HTTP / JSON / multipart forms
                 Session cookie / CSRF token
                            |
                   Native PHP REST API
                   public/api/index.php
                            |
       +--------------------+--------------------+
       |                    |                    |
   PHP / PDO           PHP proc_open()         PHP GD
       |                    |                    |
     SQLite              JSON I/O           WebP images
       |                    |                    |
     Users              Python script      Detailed / Thumbnail
     Estimates          LightGBM model       public/uploads/
     Listings           Joblib artifact
```

The PHP development server delivers the frontend and routes API requests to `public/api/index.php`. Backend functionality is separated into procedural PHP modules responsible for HTTP responses, authentication, users, predictions, saved estimates, listings and image processing.

The document root is `public/`. The private `backend/` directory, which contains the database, model, inference script and application modules, remains outside that document root. Frontend API requests and vehicle image URLs are relative to the application origin, so a separate frontend server and cross-origin API configuration are not required for local use.

### Database

The relational database contains three main tables: `users`, `listings` and `estimates`. Each listing and saved estimate is associated with its owner through a foreign key. User email addresses are unique, and passwords are stored as hashes rather than plaintext.

The application uses PDO with prepared statements and enables SQLite foreign key enforcement on its database connection. The database is stored locally in `backend/autovalue-php.db`, and its schema is defined in `backend/schema.sql`.

The initialization script creates the database and upload directory when necessary. It preserves an existing database rather than recreating or migrating it automatically. Vehicle photographs are stored in the filesystem, while their relative URLs are stored in the database.

### Authentication and access control

- Server-side PHP sessions with a 30-minute authenticated session lifetime.
- Argon2id password hashing using PHP's native password functions.
- Session ID regeneration on successful login and strict session mode.
- Session cookies with `HttpOnly`, `SameSite=Lax` and the `Secure` attribute when HTTPS is detected.
- CSRF token validation on registration, login, logout and protected state-changing requests.
- Ownership checks for listing updates, image uploads and deletion.
- Server-side validation of API requests and authenticated user identification from the session rather than client-supplied user IDs.
- Server-side session destruction on logout.

The shared frontend helper `public/javascript/api.js` obtains a CSRF token from `/api/csrf` and attaches it as the `X-CSRF-Token` header to state-changing requests made through the helper. Session cookies are sent with same-origin requests. No JWT, browser-stored bearer token or JWT signing key is required.

Public prediction endpoints use POST to accept structured input but do not modify application data. They do not require authentication or a CSRF token. Protected endpoints return HTTP 401 when authentication is missing or expired, and HTTP 403 for failed ownership or CSRF checks.

### Server-side validation and data integrity

- Listing creation and updates reject non-finite, non-positive and excessively high asking prices (maximum €10,000,000).
- Listing edits are restricted to the asking price and optional description. Unexpected fields are rejected, and an omitted description is preserved. Technical vehicle characteristics and their original estimate cannot be changed through the update endpoint.
- Saved estimates and newly published listings are calculated by the backend using LightGBM; client-supplied estimated prices are not authoritative.
- Vehicle characteristics and brand-model combinations are validated independently of frontend dropdowns, with categorical validation performed against the model artifact and brand-model JSON.
- Registration and profile updates validate names and email addresses. Registration trims surrounding whitespace from names and does not modify passwords.
- JSON request bodies and input types are validated on the server. API errors use a JSON `detail` field; unexpected internal errors return a generic message, with diagnostic information logged on the server.
- The Marketplace filters invalid asking prices in successful API responses as an additional frontend safeguard.

These checks apply to incoming requests. Existing database records are not automatically repaired or migrated, and a database imported from a previous version should be checked for consistency before use.

### Image optimization

Uploaded JPEG, PNG and WebP photographs are validated and converted to WebP using PHP GD. The maximum accepted upload size is 5 MiB (5 × 1024 × 1024 bytes), and the backend checks that the image contains no more than 25 million pixels before decoding it.

| Image variant       | Maximum dimensions | WebP quality | Usage                   |
| ------------------- | ------------------ | -----------: | ----------------------- |
| Detailed photograph | 1600 × 1200 px     |           80 | Car Details             |
| Thumbnail           | 800 × 800 px       |           75 | Marketplace and Profile |

Both variants preserve the original aspect ratio and are not upscaled. JPEG EXIF orientation is corrected where available, and transparent images are rendered on a white background.

Generated filenames use random identifiers. The database stores the detailed image URL, and thumbnails use the same filename with the `_thumb.webp` suffix. The frontend falls back to the detailed image if the thumbnail cannot be loaded and displays a placeholder if neither variant is available.

The backend generates both image variants automatically. It is designed to remove the previous image pair after successful replacement, clean up newly created files if saving fails, and remove both variants when the associated listing is deleted. Only the processed WebP images are stored in the public upload directory.

## Project Structure

```text
AutoValue/
├── backend/
│   ├── auth.php
│   ├── database.php
│   ├── estimates.php
│   ├── http.php
│   ├── images.php
│   ├── init_db.php
│   ├── listings.php
│   ├── prediction.php
│   ├── users.php
│   ├── schema.sql
│   ├── requirements.txt
│   ├── ml/
│   │   └── predict.py
│   ├── models/
│   │   └── autovalue_model.joblib
│   ├── .venv/                     # Created locally
│   └── autovalue-php.db            # Created locally
├── public/
│   ├── api/
│   │   └── index.php              # REST API entry point
│   ├── css/
│   ├── javascript/
│   │   ├── api.js
│   │   ├── car-details.js
│   │   ├── estimate.js
│   │   ├── login.js
│   │   ├── market-insights.js
│   │   ├── marketplace.js
│   │   ├── navbar.js
│   │   ├── profile.js
│   │   ├── register.js
│   │   └── sell-car.js
│   ├── images/
│   ├── data/
│   │   └── models_by_brand.json
│   ├── uploads/                  # Created locally
│   ├── index.html
│   ├── estimate.html
│   ├── marketplace.html
│   ├── car-details.html
│   ├── market-insights.html
│   ├── login.html
│   ├── register.html
│   ├── profile.html
│   └── sell-car.html
├── wireframes/
├── .gitignore
└── README.md
```

The Python virtual environment, local SQLite database, uploaded photographs, environment files and temporary files are excluded from version control. The `wireframes/` directory contains the desktop and mobile design mockups.

## Running the Project Locally

### Requirements

- PHP 8.x with support for the language features used in the project (PHP 8.1 or later), including PDO SQLite, GD with JPEG/PNG/WebP support, EXIF, sessions, Argon2id and `proc_open()`.
- Python 3.12 with `venv` and `pip` available.
- A modern web browser.
- Internet access for the initial dependency installation and the Chart.js CDN used by Market Insights.
- Sufficient disk space and memory for the Python environment, model and image processing.

The complete local installation was validated on macOS ARM64 using PHP 8.6.0 and Python 3.12.6. Other PHP versions and operating systems have not been independently validated end to end. Platform-specific PHP extensions and native libraries may need to be installed separately (for example, an OpenMP runtime if required by the LightGBM installation).

Node.js is optional and is only needed to reproduce JavaScript syntax checks. VS Code is optional. Neither Node.js nor Live Server is needed to run AutoValue.

### 1. Obtain the project

Clone the GitHub repository using its **Code** menu or download and extract the repository ZIP. Open a terminal in the project root (the directory containing `backend/` and `public/`).

All commands in the following installation steps are run from this directory.

### 2. Verify PHP support

```bash
php --version
php -m
php -r 'print_r(gd_info());'
php -r 'var_dump(defined("PASSWORD_ARGON2ID"), function_exists("proc_open"));'
```

Confirm that `PDO`, `pdo_sqlite`, `gd`, `exif` and `session` are available, that GD supports JPEG, PNG and WebP, and that both checks in the last command return `true`.

On Windows, the PHP executable must be available on the command path, and the required extensions must be enabled in the active PHP configuration. The short PHP commands above may require quoting adjustments depending on the shell.

### 3. Create the Python environment and install dependencies

**macOS / Linux**

```bash
python3.12 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
backend/.venv/bin/python -m pip check
```

Use `python3` instead of `python3.12` if it resolves to Python 3.12 on your system.

**Windows PowerShell** (installation instructions provided for reference; full workflow not yet tested on Windows)

```powershell
py -3.12 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\backend\.venv\Scripts\python.exe -m pip check
```

The PHP prediction service expects the virtual environment at `backend/.venv` and selects the corresponding Python executable for the operating system. Activation is not necessary because the application invokes that executable directly.

The six explicitly declared dependencies are pinned to the versions validated with the trained model:

```text
joblib==1.6.0
lightgbm==4.7.0
numpy==2.5.4
pandas==3.0.6
scikit-learn==1.9.1
scipy==1.18.1
```

Additional dependencies are resolved automatically by `pip`. Do not replace the supplied model or remove `public/data/models_by_brand.json`, which is required for input validation. The model does not need to be retrained.

### 4. Initialize the database and upload directory

```bash
php backend/init_db.php
```

Expected output for a fresh installation:

```text
Upload directory created successfully.
Database initialized successfully.
```

This creates `backend/autovalue-php.db` and `public/uploads/` when they do not exist. Re-running the initialization script preserves the existing database and reports `Database already exists.`. The script is not a schema migration tool.

A fresh installation intentionally starts with no registered users, vehicle listings, saved estimates or uploaded photographs. Register an account and publish a vehicle through the application to populate the Marketplace.

### 5. Start the PHP development server

Run this command from the project root (one line, suitable for macOS/Linux terminals and PowerShell):

```bash
php -d upload_max_filesize=5M -d post_max_size=8M -d memory_limit=512M -S 127.0.0.1:8080 -t public
```

The options set the maximum file upload size, the maximum POST body size (including multipart overhead) and the memory limit for image processing. These settings apply to the development server process and do not modify the global PHP configuration.

**Important:** use `public/` as the document root, not the repository root, to keep the private backend files outside the public web directory.

Keep the terminal running while using the application. Press `Ctrl+C` to stop the server.

| Resource     | Local URL                                |
| ------------ | ---------------------------------------- |
| Application  | <http://127.0.0.1:8080/>                 |
| Marketplace  | <http://127.0.0.1:8080/marketplace.html> |
| Health check | <http://127.0.0.1:8080/api/health>       |

The same PHP server delivers the frontend, API and processed vehicle photographs. Do not start a separate Live Server or open HTML files directly using `file://`, as the application relies on same-origin API requests, HTTP sessions and JSON data loaded over HTTP.

### 6. Verify the installation

Visit the health check URL. The expected JSON response is:

```json
{ "status": "ok" }
```

On macOS/Linux, the prediction endpoint can also be tested directly from a second terminal:

```bash
curl -i -X POST http://127.0.0.1:8080/api/predict \
  -H 'Content-Type: application/json' \
  -d '{"brand":"Bmw","model":"320","year":2020,"fuel":"Diesel","transmission":"Automatic","power":190,"mileage":80000}'
```

Expected response with the supplied model and validated dependencies:

```json
{ "estimated_price": 29604.23 }
```

Open the application in a browser and test registration, login, estimation, saved estimates, Market Insights and publishing a vehicle with an optional photograph.

### Troubleshooting

| Issue                             | What to check                                                                                                                                                                                                   |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marketplace is empty              | Expected on a fresh installation; create a listing after registering and logging in.                                                                                                                            |
| Python inference fails            | Confirm the virtual environment path, installed dependencies, model file and brand-model JSON. Inspect the PHP server terminal for diagnostic messages.                                                         |
| Image uploads fail                | Confirm the upload directory exists and is writable, GD supports the image format, the file is within the limits, and the server was started with the documented PHP options.                                   |
| HTTP 401 on `/api/users/me`       | Expected for an unauthenticated or expired session. Log in to access protected functionality.                                                                                                                   |
| HTTP 403 on a protected operation | Verify the session, CSRF token and ownership of the resource.                                                                                                                                                   |
| Address already in use            | Stop the existing process using port 8080 or select another local port. Cookies are scoped by host rather than port, so use separate browser profiles if testing multiple AutoValue instances on the same host. |

## REST API

The API uses JSON request and response bodies, except for photograph uploads, which use `multipart/form-data`. The following table documents all 18 endpoints implemented in the PHP router.

| Method | Endpoint                           | Purpose                                         | Session required | CSRF required |
| ------ | ---------------------------------- | ----------------------------------------------- | :--------------: | :-----------: |
| GET    | `/api/health`                      | Health check                                    |        No        |      No       |
| GET    | `/api/csrf`                        | Obtain the current session's CSRF token         |        No        |      No       |
| POST   | `/api/predict`                     | Estimate vehicle price                          |        No        |      No       |
| POST   | `/api/insights/mileage`            | Generate mileage-based estimates                |        No        |      No       |
| POST   | `/api/users/register`              | Register a new user                             |        No        |      Yes      |
| POST   | `/api/users/login`                 | Authenticate and create a session               |        No        |      Yes      |
| POST   | `/api/users/logout`                | Destroy the authenticated session               |       Yes        |      Yes      |
| GET    | `/api/users/me`                    | Retrieve account information                    |       Yes        |      No       |
| PATCH  | `/api/users/me`                    | Update account information                      |       Yes        |      Yes      |
| GET    | `/api/estimates`                   | Retrieve the user's saved estimates             |       Yes        |      No       |
| POST   | `/api/estimates`                   | Calculate and save an estimate                  |       Yes        |      Yes      |
| GET    | `/api/listings`                    | Retrieve marketplace listings                   |        No        |      No       |
| GET    | `/api/listings/me`                 | Retrieve the user's listings                    |       Yes        |      No       |
| GET    | `/api/listings/{listing_id}`       | Retrieve listing details                        |        No        |      No       |
| POST   | `/api/listings`                    | Publish a listing                               |       Yes        |      Yes      |
| PATCH  | `/api/listings/{listing_id}`       | Update an owned listing's price and description |       Yes        |      Yes      |
| DELETE | `/api/listings/{listing_id}`       | Delete an owned listing                         |       Yes        |      Yes      |
| POST   | `/api/listings/{listing_id}/image` | Upload or replace an owned listing's photograph |       Yes        |      Yes      |

For authenticated API requests outside the browser, retain the PHP session cookie and obtain a CSRF token from `/api/csrf` before submitting protected state-changing requests. Registration and login require CSRF protection even though an authenticated session is not required. Login regenerates the session ID and returns a fresh CSRF token.

### Request data

| Operation               | Input                                                                |
| ----------------------- | -------------------------------------------------------------------- |
| Predict / save estimate | `brand`, `model`, `year`, `fuel`, `transmission`, `power`, `mileage` |
| Mileage insights        | `brand`, `model`, `year`, `fuel`, `transmission`, `power`            |
| Register                | `name`, `email`, `password`                                          |
| Login                   | `email`, `password`                                                  |
| Update profile          | `name`, `email`                                                      |
| Create listing          | Vehicle characteristics, `asking_price`, optional `description`      |
| Update listing          | `asking_price`, optional `description`                               |
| Upload photograph       | Multipart field named `image`                                        |

The individual prediction endpoint returns `estimated_price`. The mileage analysis endpoint returns two arrays, `mileage` and `estimated_prices`. Listing responses include the estimated price and market classification when a valid estimate is available.

### HTTP response codes

| Status | Meaning                                                |
| ------ | ------------------------------------------------------ |
| 200    | Successful request                                     |
| 201    | Resource created                                       |
| 400    | Malformed request or invalid image content             |
| 401    | Authentication required or session expired             |
| 403    | CSRF validation or ownership check failed              |
| 404    | Resource or API endpoint not found                     |
| 409    | Account email conflict                                 |
| 413    | Image file or resolution exceeds the application limit |
| 415    | Unsupported image format                               |
| 422    | Input validation failed                                |
| 500    | Unexpected internal error                              |

The native PHP implementation does not generate an interactive OpenAPI/Swagger interface. The API reference above replaces the former FastAPI documentation endpoint.

## Quality Assurance and Performance

The application has undergone iterative local testing and optimization for desktop and mobile devices. The PHP migration was validated on 11 December 2026 through syntax checks, W3C validation, browser workflows, targeted API tests and an independent clean installation.

### Static code validation

| Validation                         | Recorded result — PHP version            |
| ---------------------------------- | ---------------------------------------- |
| PHP syntax (`php -l`)              | 10/10 files passed                       |
| JavaScript syntax (`node --check`) | 10/10 files passed                       |
| W3C HTML validation                | 9/9 files validated without errors       |
| W3C CSS validation                 | 10/10 files validated without errors     |
| **Total**                          | **39/39 files validated without errors** |

The HTML and CSS results record the absence of errors; no separate warning count was recorded during the latest validation. Syntax checks do not replace functional tests or a security audit.

### Frontend performance and accessibility

Performance improvements include optimized WebP assets, thumbnail generation, prioritized loading of the first Marketplace photograph, lazy loading of secondary images, and preloading of the Market Insights background. Accessibility improvements include semantic HTML, descriptive image alternative text, keyboard navigation, skip links, ARIA attributes and targeted color contrast adjustments. Unique page titles and meta descriptions support basic SEO.

The nine pages were re-audited with Chrome Lighthouse after the PHP migration, in desktop and mobile modes, covering Performance, Accessibility, Best Practices and SEO.

| Latest Lighthouse assessment (11 December 2026)                                     | Reported result                                                                   |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Home, Estimate, Marketplace, Market Insights, Login, Register, Profile and Sell Car | Scores reported above 90                                                          |
| Car Details                                                                         | Scores in the 80s were reported; accepted as a remaining optimization opportunity |

The table summarizes the reported results rather than reconstructing exact page-by-page scores. Lighthouse audits sometimes took a long time to complete, and some earlier Home reports displayed a warning that their results might be incomplete. These reports should be interpreted with that limitation in mind. The precise cause of the warning was not isolated.

Selected historical Lighthouse **Performance** scores from the previous FastAPI version (30 November–1 December 2026) are retained for context, not presented as measurements of the current PHP version:

| Page / device                | Before optimization | After optimization (historical) |
| ---------------------------- | ------------------: | ------------------------------: |
| Marketplace / Mobile         |                  84 |                              98 |
| Market Insights / Mobile     |                  90 |                              96 |
| Profile / Desktop and Mobile |                 100 |                             100 |

The earlier responsive layout checks covered viewport widths of 320, 360, 768, 1024 and 1440 px. The frontend layout was retained during the migration. Those specific viewport checks have not been independently re-recorded for the PHP version.

The Car Details page remains a candidate for further layout stability improvements when dynamic vehicle photographs and information are rendered. Lighthouse scores are environment-dependent local observations, not guaranteed production results. Automated accessibility scores do not replace manual accessibility testing.

### Local HTTP response times

To investigate the slow Lighthouse report generation, three local HTTP requests were measured using `curl` on 11 December 2026, without an authenticated session:

| Endpoint        |    HTTP status | Time to first byte | Total time |
| --------------- | -------------: | -----------------: | ---------: |
| `/`             |            200 |            5.49 ms |    6.13 ms |
| `/api/health`   |            200 |            6.47 ms |    6.54 ms |
| `/api/users/me` | 401 (expected) |            1.66 ms |    1.71 ms |

The Home page's recorded network requests also completed individually within 20 ms during normal browser navigation. These measurements suggest low local response latency for the tested requests but do not establish sustained throughput, end-to-end page performance under load or inference latency.

### Machine learning regression testing

The same reference vehicle was evaluated before and after the migration: BMW 320, 2020, Diesel, Automatic, 190 hp, 80,000 km.

| Validation                                           | Recorded result                                                                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Individual prediction in a clean Python environment  | €29,604.23                                                                                                          |
| Mileage analysis in a clean Python environment       | 21 estimates (0–200,000 km)                                                                                         |
| Prediction through the PHP API after FastAPI removal | €29,604.23; HTTP 200                                                                                                |
| Python dependency consistency                        | `pip check` passed                                                                                                  |
| Python dependency reduction                          | Six explicitly declared packages; 11 installed packages including transitive dependencies in the tested environment |

The reference prediction remained unchanged after rebuilding the Python virtual environment and removing the legacy FastAPI backend. This validates inference compatibility for the tested inputs, not the statistical accuracy of the model on a new dataset. An initial local PHP-to-Python prediction benchmark was approximately one second; a systematic repeated cold/warm latency benchmark was not completed for the final environment.

### API and functional regression testing

The PHP backend was tested through direct HTTP requests in addition to browser workflows. Temporary accounts and listings were used for authorization and image-processing tests.

| Test case                                              | Recorded result                                                            |
| ------------------------------------------------------ | -------------------------------------------------------------------------- |
| User registration, login, logout and profile update    | Successful; protected endpoints reject unauthenticated requests            |
| Duplicate email and invalid profile input              | Rejected during user management tests                                      |
| Invalid brand-model combination                        | HTTP 422 in the tested prediction request                                  |
| Client-supplied listing estimate                       | Ignored; server calculated €29,604.23                                      |
| Editing another user's listing                         | HTTP 403                                                                   |
| Deleting another user's listing                        | HTTP 403                                                                   |
| Editing an owned listing without CSRF                  | HTTP 403                                                                   |
| Negative asking price                                  | HTTP 422                                                                   |
| Attempt to update a prohibited field                   | HTTP 422                                                                   |
| Valid owner update                                     | HTTP 200; market category updated to `above_market`                        |
| Owner deletion                                         | HTTP 200; subsequent listing lookup returned HTTP 404                      |
| Image upload without authentication                    | HTTP 401                                                                   |
| Image upload to another user's listing                 | HTTP 403                                                                   |
| Image upload without CSRF                              | HTTP 403                                                                   |
| Upload exceeding 5 MiB                                 | HTTP 413                                                                   |
| Unsupported GIF upload                                 | HTTP 415                                                                   |
| Invalid image content                                  | HTTP 400                                                                   |
| Valid PNG upload (2000 × 1500 px)                      | HTTP 200; WebP variants generated                                          |
| Generated detailed image                               | 1600 × 1200 px                                                             |
| Generated thumbnail                                    | 800 × 600 px                                                               |
| Listing deletion with associated photograph            | Both generated WebP files removed                                          |
| Direct HTTP requests for private backend and Git files | Seven tested paths returned the homepage rather than private file contents |

The private-file checks confirm that the tested contents were not exposed through the development server. The server returned a homepage fallback rather than HTTP 403 or 404 for those paths. Correct error handling should be configured in a production web server.

The main browser workflows were also exercised: registration and authentication, estimation, saved estimates, mileage insights, Marketplace, vehicle details, publication with a photograph, listing editing and deletion. The automated scripts used for targeted local checks do not constitute a complete automated CI test suite or a production security audit.

### Clean installation validation

An independent copy of the current project files was created without the existing SQLite database, virtual environment, uploaded photographs or legacy backend files. Python dependencies were installed into a new environment, and the database and upload directory were initialized from scratch.

The application was run on a separate local port (8081), and the main browser workflows were successfully exercised against the initially empty database. A first publication attempt failed transiently, but subsequent attempts and the remaining workflows succeeded; the exact cause of the initial failure was not established.

The clean installation was performed on the same macOS ARM64 development machine using the current working tree, including files not yet committed at the time of testing. It was not a remote clone or an independent Windows/Linux installation test.

## Current Status and Deployment

The core full-stack application is implemented and operational in the local development environment. The frontend, native PHP REST API, Python inference engine, session-based authentication, SQLite persistence, marketplace and image optimization are integrated.

The previous FastAPI backend was replaced with PHP, preserving the main application functionality and the trained LightGBM model. Python remains solely responsible for model inference. The new architecture requires one local web server and has a substantially smaller Python dependency set.

Public deployment and production validation remain pending. GitHub Pages can host static frontend files but cannot execute the PHP backend or the Python inference script. A fully functional public version requires:

- A PHP-capable web host configured with `public/` as the document root and API routing to `public/api/index.php`.
- Python 3.12, compatible machine learning libraries, the trained model and brand-model JSON, with subprocess execution available to PHP.
- HTTPS, secure session configuration, appropriate request limits and production error handling.
- Persistent storage and appropriate permissions for SQLite, uploaded images and session data.
- Resource controls, rate limiting, backup procedures and production-specific security and performance validation.

The built-in PHP server is intended for local development and must not be used as a public production server. The database and uploaded photographs are deliberately excluded from the repository. Seller contact email addresses are visible on public listing details as part of the current marketplace design.

Remaining validation includes a systematic inference latency benchmark, repeatable production-like Lighthouse measurements, dedicated cross-browser and real-mobile-device checks, and installation on other operating systems. Additional image edge cases, including all EXIF orientations, replacement cleanup and the maximum pixel limit, were not exhaustively tested. The current local tests do not establish production readiness.

The public application URL will be added to this README once deployment is complete.

## Author

**Gonçalo Cravinho**

Bachelor's Degree in Data Science for Management  
Coimbra Business School | ISCAC  
Web Development — 2026/2027
