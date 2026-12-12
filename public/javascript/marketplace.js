/* MARKETPLACE PAGE */

const API_BASE = "/api";

const carListings = document.getElementById("car-listings");

const brandFilter = document.getElementById("filter-brand");
const priceFilter = document.getElementById("filter-price");
const resetButton = document.getElementById("reset-filters");
const noResults = document.getElementById("no-results");

let allCars = [];

/* LOAD CARS FROM API */

async function loadCars() {
  try {
    const response = await fetch(`${API_BASE}/listings`);

    if (!response.ok) {
      throw new Error("Failed to load cars.");
    }

    allCars = (await response.json()).filter(
      (car) =>
        Number.isFinite(car.asking_price) &&
        car.asking_price > 0 &&
        car.asking_price <= 10_000_000,
    );

    populateBrandFilter(allCars);
    displayCars(allCars);
  } catch (error) {
    console.error("Error loading cars:", error);

    noResults.textContent = "Unable to load vehicles. Please try again later.";

    noResults.hidden = false;
  }
}

/* POPULATE BRAND FILTER */

function populateBrandFilter(cars) {
  brandFilter.innerHTML = '<option value="">All Brands</option>';

  const brands = [...new Set(cars.map((car) => car.brand))];

  brands.sort();

  brands.forEach((brand) => {
    const option = document.createElement("option");

    option.value = brand;
    option.textContent = brand;

    brandFilter.appendChild(option);
  });
}

/* CREATE MARKET PRICE INDICATOR */

function createPriceIndicator(car) {
  const indicator = document.createElement("span");

  indicator.className = "market-price-indicator";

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
    indicator.classList.add("unavailable");
    indicator.textContent = "Estimate unavailable";

    return indicator;
  }

  indicator.classList.add(category.className);

  /* PRICE GAUGE */

  indicator.innerHTML = `
    <svg
      class="market-gauge"
      viewBox="0 0 40 22"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        class="gauge-below"
        d="M4 19 A16 16 0 0 1 11.05 5.73"
      />

      <path
        class="gauge-fair"
        d="M12.99 4.62 A16 16 0 0 1 27.01 4.62"
      />

      <path
        class="gauge-above"
        d="M28.95 5.73 A16 16 0 0 1 36 19"
      />
    </svg>
  `;

  const label = document.createElement("span");

  label.textContent = category.label;

  indicator.appendChild(label);

  indicator.title = "Price compared with the AutoValue model estimate.";

  return indicator;
}

/* DISPLAY CAR CARDS */

function displayCars(cars) {
  carListings.innerHTML = "";

  noResults.textContent = "No vehicles found matching your filters.";

  noResults.hidden = cars.length > 0;

  let firstImage = true;

  cars.forEach((car) => {
    const card = document.createElement("article");
    card.className = "car-card";

    /* IMAGE PLACEHOLDER */

    const imagePlaceholder = document.createElement("div");
    imagePlaceholder.className = "car-image-placeholder";
    imagePlaceholder.textContent = "No image available";

    /* CAR IMAGE */

    let carImage = imagePlaceholder;

    if (car.image_url) {
      const image = document.createElement("img");

      const originalUrl = car.image_url;

      const thumbnailUrl = originalUrl.replace(/\.webp$/i, "_thumb.webp");

      image.alt = `${car.brand} ${car.model}`;
      image.className = "car-image";
      image.decoding = "async";

      if (firstImage) {
        image.loading = "eager";
        image.fetchPriority = "high";

        firstImage = false;
      } else {
        image.loading = "lazy";
      }

      /* FALLBACK TO ORIGINAL IMAGE */

      let usingOriginal = thumbnailUrl === originalUrl;

      image.addEventListener("error", () => {
        if (!usingOriginal) {
          usingOriginal = true;
          image.src = originalUrl;
        } else {
          image.replaceWith(imagePlaceholder);
        }
      });

      image.src = thumbnailUrl;

      carImage = image;
    }

    /* CAR TITLE */

    const title = document.createElement("h2");
    title.textContent = `${car.brand} ${car.model}`;

    /* CAR YEAR */

    const year = document.createElement("p");
    year.className = "car-details";
    year.textContent = car.year;

    /* CAR PRICE */

    const price = document.createElement("p");
    price.className = "car-price";

    price.textContent = car.asking_price.toLocaleString("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 2,
    });

    /* VIEW DETAILS LINK */

    const detailsLink = document.createElement("a");
    detailsLink.className = "car-link";
    detailsLink.href = `car-details.html?id=${car.id}`;
    detailsLink.textContent = "View Details →";

    detailsLink.setAttribute(
      "aria-label",
      `View Details for ${car.brand} ${car.model} (${car.year})`,
    );

    /* BUILD CARD */

    const carInfo = document.createElement("div");
    carInfo.className = "car-info";

    const carHeading = document.createElement("div");
    carHeading.className = "car-heading";

    carHeading.appendChild(title);
    carHeading.appendChild(year);

    /* PRICE AND MARKET INDICATOR */

    const priceRow = document.createElement("div");

    priceRow.className = "car-price-row";

    priceRow.appendChild(price);
    priceRow.appendChild(createPriceIndicator(car));

    carInfo.appendChild(carHeading);
    carInfo.appendChild(priceRow);

    const carContent = document.createElement("div");
    carContent.className = "car-content";

    carContent.appendChild(carInfo);
    carContent.appendChild(detailsLink);

    card.appendChild(carImage);
    card.appendChild(carContent);

    carListings.appendChild(card);
  });
}

/* FILTER CARS */

function filterCars() {
  const selectedBrand = brandFilter.value;
  const selectedPrice = priceFilter.value;

  const filteredCars = allCars.filter((car) => {
    const matchesBrand =
      selectedBrand === "" ||
      car.brand.toLowerCase() === selectedBrand.toLowerCase();

    const matchesPrice =
      selectedPrice === "" || car.asking_price <= Number(selectedPrice);

    return matchesBrand && matchesPrice;
  });

  displayCars(filteredCars);
}

/* ACTIVATE FILTERS */

brandFilter.addEventListener("change", filterCars);
priceFilter.addEventListener("change", filterCars);

/* RESET FILTERS */

resetButton.addEventListener("click", () => {
  brandFilter.value = "";
  priceFilter.value = "";

  displayCars(allCars);
});

/* INITIALIZE MARKETPLACE */

loadCars();
