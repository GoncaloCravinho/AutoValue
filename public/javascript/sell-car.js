/* SELL CAR PAGE */

const API_URL = "/api/listings";

let modelsByBrand = {};

/* HTML ELEMENTS */

const sellCarForm = document.getElementById("sell-car-form");

const brandSelect = document.getElementById("brand");
const modelSelect = document.getElementById("model");

const yearInput = document.getElementById("year");
const mileageInput = document.getElementById("mileage");
const fuelSelect = document.getElementById("fuel");
const transmissionSelect = document.getElementById("transmission");
const powerInput = document.getElementById("power");

const askingPriceInput = document.getElementById("asking-price");
const descriptionInput = document.getElementById("description");

const listingMessage = document.getElementById("listing-message");

const publishButton = sellCarForm.querySelector('button[type="submit"]');

const imageInput = document.getElementById("vehicle-image");
const imagePreview = document.getElementById("image-preview");

let previewUrl = null;

/* FORM MESSAGES */

function showMessage(message, type) {
  listingMessage.textContent = message;

  listingMessage.classList.remove("success", "error");

  if (type) {
    listingMessage.classList.add(type);
  }
}

/* REDIRECT TO LOGIN */

function redirectToLogin() {
  window.location.replace("login.html");
}

/* LOAD BRANDS AND MODELS */

async function loadBrands() {
  try {
    const response = await fetch("data/models_by_brand.json");

    if (!response.ok) {
      throw new Error("Unable to load brands and models.");
    }

    modelsByBrand = await response.json();

    for (const brand in modelsByBrand) {
      const option = document.createElement("option");

      option.value = brand;
      option.textContent = brand;

      brandSelect.appendChild(option);
    }

    return true;
  } catch (error) {
    console.error("Error loading brands:", error);

    showMessage("Unable to load brands and models.", "error");

    return false;
  }
}

/* UPDATE MODELS WHEN BRAND CHANGES */

brandSelect.addEventListener("change", function () {
  modelSelect.innerHTML = "";

  const defaultOption = document.createElement("option");

  defaultOption.value = "";
  defaultOption.textContent = "Select a model";
  defaultOption.disabled = true;
  defaultOption.selected = true;

  modelSelect.appendChild(defaultOption);

  const models = modelsByBrand[brandSelect.value] || [];

  modelSelect.disabled = models.length === 0;

  models.forEach(function (model) {
    const option = document.createElement("option");

    option.value = model;
    option.textContent = model;

    modelSelect.appendChild(option);
  });
});

/* IMAGE PREVIEW */

imageInput.addEventListener("change", function () {
  showMessage("");

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  imagePreview.hidden = true;
  imagePreview.removeAttribute("src");

  const file = imageInput.files[0];

  if (!file) {
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    showMessage("Please select a JPEG, PNG or WebP image.", "error");

    imageInput.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage("Image must not exceed 5 MB.", "error");

    imageInput.value = "";
    return;
  }

  previewUrl = URL.createObjectURL(file);

  imagePreview.decoding = "async";
  imagePreview.src = previewUrl;
  imagePreview.hidden = false;
});

/* UPLOAD LISTING IMAGE */

async function uploadListingImage(listingId, file) {
  const formData = new FormData();

  formData.append("image", file);

  const response = await apiFetch(`${API_URL}/${listingId}/image`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));

    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : "Unable to upload vehicle image.",
    );
  }

  return await response.json();
}

/* PUBLISH LISTING */

sellCarForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  if (publishButton.disabled) {
    return;
  }

  showMessage("");

  const listing = {
    brand: brandSelect.value,
    model: modelSelect.value,
    year: Number(yearInput.value),
    mileage: Number(mileageInput.value),
    fuel: fuelSelect.value,
    transmission: transmissionSelect.value,
    power: Number(powerInput.value),
    asking_price: Number(askingPriceInput.value),
    description: descriptionInput.value.trim(),
  };

  const imageFile = imageInput.files[0];

  /* VALIDATION */

  if (!listing.brand || !listing.model) {
    showMessage("Please select a brand and model.", "error");
    return;
  }

  if (
    !Number.isFinite(listing.asking_price) ||
    listing.asking_price <= 0 ||
    listing.asking_price > 10_000_000
  ) {
    showMessage("Please enter a valid asking price.", "error");
    return;
  }

  if (imageFile && imageFile.size > 5 * 1024 * 1024) {
    showMessage("Image must not exceed 5 MB.", "error");
    return;
  }

  publishButton.disabled = true;
  imageInput.disabled = true;
  publishButton.textContent = "Publishing...";

  try {
    /* CREATE LISTING */

    const response = await apiFetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(listing),
    });

    if (response.status === 401) {
      alert("Your session has expired. Please log in again.");

      redirectToLogin();
      return;
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));

      throw new Error(
        typeof error.detail === "string"
          ? error.detail
          : "Unable to publish your listing.",
      );
    }

    const data = await response.json();

    /* UPLOAD IMAGE */

    if (imageFile) {
      publishButton.textContent = "Uploading image...";

      try {
        await uploadListingImage(data.id, imageFile);
      } catch (error) {
        console.error("Image upload error:", error);

        alert(
          "Your listing was published, but the image could not be uploaded. " +
            error.message,
        );

        window.location.replace("marketplace.html");
        return;
      }
    }

    /* PUBLICATION SUCCESS */

    showMessage("Listing published successfully!", "success");

    window.location.replace("marketplace.html");
  } catch (error) {
    console.error("Publish listing error:", error);

    showMessage(error.message, "error");

    publishButton.disabled = false;
    imageInput.disabled = false;

    publishButton.textContent = "Publish Listing";
  }
});

/* INITIALIZE PAGE */

async function initializeSellCar() {
  publishButton.disabled = true;

  try {
    const response = await apiFetch("/api/users/me");

    if (response.status === 401) {
      redirectToLogin();
      return;
    }

    if (!response.ok) {
      throw new Error("Unable to verify your session. Please try again.");
    }

    publishButton.disabled = !(await loadBrands());
  } catch (error) {
    console.error("Session verification error:", error);
    showMessage(error.message, "error");
  }
}

initializeSellCar();
