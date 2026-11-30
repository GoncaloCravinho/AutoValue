/* CAR DETAILS PAGE */

const API_BASE = "http://127.0.0.1:8000/api";
const SERVER_URL = "http://127.0.0.1:8000";

/* HTML ELEMENTS */

const mainImage = document.getElementById("main-image");

const carTitle = document.getElementById("car-title");
const carSummary = document.getElementById("car-summary");
const carPrice = document.getElementById("car-price");

const carBrand = document.getElementById("car-brand");
const carModel = document.getElementById("car-model");
const carYear = document.getElementById("car-year");
const carMileage = document.getElementById("car-mileage");
const carFuel = document.getElementById("car-fuel");
const carTransmission = document.getElementById("car-transmission");
const carPower = document.getElementById("car-power");
const carDescription = document.getElementById("car-description");
const sellerEmail = document.getElementById("seller-email");
const carInformation = document.querySelector(".car-information");

const priceAnalysis = document.getElementById("price-analysis");

const estimatedMarketPrice = document.getElementById("estimated-market-price");

const marketCategory = document.getElementById("market-category");
const priceMarker = document.getElementById("price-marker");
const lowerPriceBound = document.getElementById("lower-price-bound");
const upperPriceBound = document.getElementById("upper-price-bound");
const priceDifference = document.getElementById("price-difference");

let imageObserver = null;

/* GET CAR ID FROM URL */

const urlParams = new URLSearchParams(window.location.search);
const carId = urlParams.get("id");

/* LOAD CAR DATA */

async function loadCarDetails() {
  try {
    if (!carId || !/^\d+$/.test(carId)) {
      throw new Error("Invalid car ID.");
    }

    const response = await fetch(`${API_BASE}/listings/${carId}`);

    if (response.status === 404) {
      throw new Error("Car not found.");
    }

    if (!response.ok) {
      throw new Error("Failed to load car data.");
    }

    const car = await response.json();

    displayCarDetails(car);
    displayCarImage(car);
    displayPriceAnalysis(car);
  } catch (error) {
    console.error("Error loading car details:", error);

    carTitle.textContent = error.message;
    carSummary.textContent = "Unable to load vehicle information.";
    carPrice.textContent = "";

    document.querySelector(".car-gallery").hidden = true;
    document.querySelector(".car-specifications").hidden = true;
    document.querySelector(".car-description-section").hidden = true;
    document.querySelector(".seller-contact-section").hidden = true;
  }
}

/* DISPLAY CAR INFORMATION */

function displayCarDetails(car) {
  carTitle.textContent = `${car.brand} ${car.model}`;

  carSummary.textContent =
    `${car.year} · ` +
    `${car.mileage.toLocaleString("pt-PT")} km · ` +
    `${car.fuel} · ${car.transmission}`;

  carPrice.textContent = car.asking_price.toLocaleString("pt-PT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  });

  carBrand.textContent = car.brand;
  carModel.textContent = car.model;
  carYear.textContent = car.year;

  carMileage.textContent = `${car.mileage.toLocaleString("pt-PT")} km`;

  carFuel.textContent = car.fuel;
  carTransmission.textContent = car.transmission;

  carPower.textContent = `${car.power} hp`;

  carDescription.textContent = car.description || "No description available.";

  sellerEmail.textContent =
    car.seller_email || "No contact information available.";

  document.title = `${car.brand} ${car.model} | AutoValue`;
}

/* DISPLAY CAR IMAGE */

function displayCarImage(car) {
  if (imageObserver) {
    imageObserver.disconnect();
  }

  mainImage.textContent = "No image available";
  carInformation.style.maxWidth = "";

  if (!car.image_url) {
    return;
  }

  const image = document.createElement("img");

  image.alt = `${car.brand} ${car.model}`;
  image.loading = "eager";
  image.fetchPriority = "high";
  image.decoding = "async";

  image.addEventListener("load", () => {
    imageObserver = new ResizeObserver(() => {
      const imageWidth = image.getBoundingClientRect().width;

      if (imageWidth > 0) {
        carInformation.style.maxWidth = `${imageWidth}px`;
      }
    });

    imageObserver.observe(image);
  });

  image.addEventListener("error", () => {
    if (imageObserver) {
      imageObserver.disconnect();
    }

    mainImage.textContent = "No image available";
    carInformation.style.maxWidth = "";
  });

  mainImage.replaceChildren(image);

  image.src = `${SERVER_URL}${car.image_url}`;
}

/* DISPLAY MARKET PRICE ANALYSIS */

function displayPriceAnalysis(car) {
  priceAnalysis.hidden = true;

  const estimated = car.estimated_price;
  const asking = car.asking_price;
  const tolerance = car.price_tolerance;

  /* VALIDATE ESTIMATE */

  if (
    !Number.isFinite(estimated) ||
    estimated <= 0 ||
    !Number.isFinite(asking) ||
    !Number.isFinite(tolerance) ||
    tolerance <= 0
  ) {
    return;
  }

  /* MARKET CATEGORIES */

  const categories = {
    below_market: {
      label: "Below Market",
      className: "below-market",
    },

    fair_market: {
      label: "Fair Market",
      className: "fair-market",
    },

    above_market: {
      label: "Above Market",
      className: "above-market",
    },
  };

  const category = categories[car.market_category];

  if (!category) {
    return;
  }

  /* CURRENCY FORMAT */

  const formatPrice = (value) =>
    value.toLocaleString("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 2,
    });

  /* ESTIMATED MARKET PRICE */

  estimatedMarketPrice.textContent = formatPrice(estimated);

  /* MARKET CATEGORY */

  marketCategory.textContent = category.label;
  marketCategory.className = category.className;

  /* PRICE BOUNDS */

  const lowerBound = estimated - tolerance;
  const upperBound = estimated + tolerance;

  lowerPriceBound.textContent = formatPrice(lowerBound);
  upperPriceBound.textContent = formatPrice(upperBound);

  /* PRICE MARKER POSITION */

  const minScale = estimated - 2 * tolerance;
  const maxScale = estimated + 2 * tolerance;

  const position = ((asking - minScale) / (maxScale - minScale)) * 100;

  const boundedPosition = Math.max(0, Math.min(100, position));

  priceMarker.style.left = `${boundedPosition}%`;

  /* PRICE DIFFERENCE */

  const difference = asking - estimated;
  const percentage = (difference / estimated) * 100;

  priceDifference.className = category.className;

  if (difference === 0) {
    priceDifference.textContent =
      "Asking price matches the estimated market price.";
  } else {
    const direction = difference < 0 ? "below" : "above";

    priceDifference.textContent =
      `${formatPrice(Math.abs(difference))} ` +
      `(${Math.abs(percentage).toFixed(1)}%) ${direction} ` +
      `the estimated market price.`;
  }

  /* SHOW MARKET ANALYSIS */

  priceAnalysis.hidden = false;
}

/* INITIALIZE PAGE */

loadCarDetails();
