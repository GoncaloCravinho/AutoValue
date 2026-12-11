/* PROFILE PAGE */

const API_BASE = "/api";
const profileForm = document.getElementById("profile-form");
const nameInput = document.getElementById("profile-name");
const emailInput = document.getElementById("profile-email");
const createdAt = document.getElementById("profile-created");
const editButton = document.getElementById("edit-profile");
const cancelButton = document.getElementById("cancel-edit");
const saveButton = document.getElementById("save-profile");
const editActions = document.getElementById("edit-actions");
const profileMessage = document.getElementById("profile-message");
const logoutButton = document.getElementById("logout-button");
const profileEstimates = document.getElementById("profile-estimates");
const profileListings = document.getElementById("profile-listings");

/* ORIGINAL USER DATA */

let originalName = "";
let originalEmail = "";

/* PROFILE MESSAGES */

function showMessage(message, type) {
  profileMessage.textContent = message;
  profileMessage.classList.remove("success", "error");
  if (type) {
    profileMessage.classList.add(type);
  }
}

/* LOGOUT */

async function logout() {
  logoutButton.disabled = true;
  try {
    const response = await apiFetch(`${API_BASE}/users/logout`, {
      method: "POST",
    });
    if (!response.ok && response.status !== 401) {
      throw new Error("Unable to log out. Please try again.");
    }
    window.location.replace("login.html");
  } catch (error) {
    console.error("Logout error:", error);
    showMessage(error.message, "error");
  } finally {
    logoutButton.disabled = false;
  }
}
logoutButton.addEventListener("click", logout);

/* AUTHENTICATED API REQUEST */

async function getData(endpoint) {
  const response = await apiFetch(`${API_BASE}${endpoint}`);
  if (response.status === 401) {
    window.location.replace("login.html");
  }
  if (!response.ok) {
    const error = new Error("Unable to load data.");
    error.status = response.status;
    throw error;
  }
  return await response.json();
}

/* LOAD ACCOUNT INFORMATION */

async function loadAccount() {
  const user = await getData("/users/me");
  nameInput.value = user.name;
  emailInput.value = user.email;
  createdAt.textContent = new Date(user.created_at).toLocaleDateString("en-GB");
  originalName = user.name;
  originalEmail = user.email;
}

/* LOAD USER LISTINGS */

async function loadListings() {
  const listings = await getData("/listings/me");
  profileListings.innerHTML = "";
  if (listings.length === 0) {
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "You haven't listed any vehicles yet.";
    profileListings.appendChild(message);
    return;
  }
  listings.forEach((listing) => {
    const card = document.createElement("article");
    card.className = "listing-card";

    /* LISTING IMAGE */

    const imagePlaceholder = document.createElement("div");
    imagePlaceholder.className = "listing-image-placeholder";
    imagePlaceholder.textContent = "No image available";
    if (listing.image_url) {
      const image = document.createElement("img");
      const originalUrl = listing.image_url;
      const thumbnailUrl = originalUrl.replace(/\.webp$/i, "_thumb.webp");
      image.alt = `${listing.brand} ${listing.model}`;
      image.className = "listing-image";
      image.loading = "lazy";
      image.decoding = "async";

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
      card.appendChild(image);
      image.src = thumbnailUrl;
    } else {
      card.appendChild(imagePlaceholder);
    }

    /* VEHICLE TITLE */

    const title = document.createElement("h3");
    title.className = "listing-title";
    title.textContent = `${listing.brand} ${listing.model}`;
    title.title = title.textContent;

    /* VEHICLE DETAILS */

    const details = document.createElement("p");
    details.className = "listing-details";
    details.textContent =
      `${listing.year} • ` +
      `${listing.mileage.toLocaleString("en-US")} km • ` +
      `${listing.fuel} • ${listing.transmission} • ` +
      `${listing.power} hp`;

    /* ASKING PRICE */

    const price = document.createElement("p");
    price.className = "listing-price";
    price.textContent = listing.asking_price.toLocaleString("en-IE", {
      style: "currency",
      currency: "EUR",
    });

    /* DESCRIPTION DROPDOWN */

    const descriptionDropdown = document.createElement("details");
    descriptionDropdown.className = "listing-description-dropdown";
    const descriptionSummary = document.createElement("summary");
    descriptionSummary.textContent = "Description";
    const description = document.createElement("p");
    description.className = "listing-description";
    description.textContent =
      listing.description || "No description available.";
    descriptionDropdown.appendChild(descriptionSummary);
    descriptionDropdown.appendChild(description);

    /* LISTING DATE */

    const date = document.createElement("p");
    date.className = "listing-date";
    date.textContent = new Date(listing.created_at).toLocaleDateString("en-GB");

    /* BUILD LISTING CARD */

    card.appendChild(title);
    card.appendChild(details);
    card.appendChild(price);
    card.appendChild(descriptionDropdown);
    card.appendChild(date);

    /* LISTING ACTIONS */

    const actions = document.createElement("div");
    actions.className = "listing-actions";

    /* DELETE BUTTON */

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-listing";
    deleteButton.textContent = "Delete Listing";
    deleteButton.addEventListener("click", () => {
      deleteListing(listing.id);
    });

    /* EDIT BUTTON */

    const editListingButton = document.createElement("button");
    editListingButton.type = "button";
    editListingButton.className = "edit-listing";
    editListingButton.textContent = "Edit Listing";
    editListingButton.addEventListener("click", () => {
      editListing(
        listing,
        card,
        price,
        description,
        descriptionDropdown,
        actions,
      );
    });
    actions.appendChild(deleteButton);
    actions.appendChild(editListingButton);
    card.appendChild(actions);
    profileListings.appendChild(card);
  });
}

/* EDIT LISTING */

function editListing(
  listing,
  card,
  price,
  description,
  descriptionDropdown,
  actions,
) {
  price.hidden = true;
  descriptionDropdown.hidden = true;
  actions.hidden = true;
  const form = document.createElement("form");
  form.className = "listing-edit-form";
  form.innerHTML = `
    <label>
      Asking Price (€)
      <input
        type="number"
        name="asking_price"
        min="0.01"
        max="10000000"
        step="0.01"
        required
      >
    </label>
    <label>
      Description
      <textarea
        name="description"
        rows="4"
        maxlength="2000"
      ></textarea>
    </label>
    <p class="listing-edit-message" role="status"></p>
    <div class="listing-actions">
      <button type="button" class="cancel-listing">
        Cancel
      </button>
      <button type="submit" class="edit-listing">
        Save Changes
      </button>
    </div>
  `;
  const priceInput = form.querySelector('[name="asking_price"]');
  const descriptionInput = form.querySelector('[name="description"]');
  const cancelButton = form.querySelector(".cancel-listing");
  const saveButton = form.querySelector('button[type="submit"]');
  const message = form.querySelector(".listing-edit-message");

  /* FILL FORM WITH CURRENT DATA */

  priceInput.value = listing.asking_price;
  descriptionInput.value = listing.description || "";
  card.appendChild(form);
  priceInput.focus();

  /* CLOSE EDIT MODE */

  function closeEdit() {
    form.remove();
    price.hidden = false;
    descriptionDropdown.hidden = false;
    actions.hidden = false;
  }

  /* CANCEL LISTING EDIT */

  cancelButton.addEventListener("click", closeEdit);

  /* SAVE LISTING CHANGES */

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const askingPrice = Number(priceInput.value);
    if (
      !Number.isFinite(askingPrice) ||
      askingPrice <= 0 ||
      askingPrice > 10000000
    ) {
      message.textContent = "Please enter a valid asking price.";
      return;
    }
    const updatedListing = {
      asking_price: askingPrice,
      description: descriptionInput.value.trim(),
    };
    saveButton.disabled = true;
    cancelButton.disabled = true;
    priceInput.disabled = true;
    descriptionInput.disabled = true;
    saveButton.textContent = "Saving...";
    message.textContent = "";
    try {
      const response = await apiFetch(`${API_BASE}/listings/${listing.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedListing),
      });
      if (response.status === 401) {
        window.location.replace("login.html");
        return;
      }
      if (!response.ok) {
        throw new Error("Unable to update listing.");
      }
      const updated = await response.json();

      /* UPDATE LOCAL LISTING DATA */

      Object.assign(listing, updated);

      /* UPDATE DISPLAYED INFORMATION */

      price.textContent = listing.asking_price.toLocaleString("en-IE", {
        style: "currency",
        currency: "EUR",
      });
      description.textContent =
        listing.description || "No description available.";
      closeEdit();
    } catch (error) {
      console.error("Update listing error:", error);
      message.textContent = error.message;
    } finally {
      saveButton.disabled = false;
      cancelButton.disabled = false;
      priceInput.disabled = false;
      descriptionInput.disabled = false;
      saveButton.textContent = "Save Changes";
    }
  });
}

/* DELETE LISTING */

async function deleteListing(listingId) {
  const confirmed = confirm("Are you sure you want to delete this listing?");
  if (!confirmed) {
    return;
  }
  try {
    const response = await apiFetch(`${API_BASE}/listings/${listingId}`, {
      method: "DELETE",
    });
    if (response.status === 401) {
      window.location.replace("login.html");
      return;
    }
    if (!response.ok) {
      throw new Error("Unable to delete listing.");
    }
    await loadListings();
  } catch (error) {
    console.error("Delete listing error:", error);
    alert(error.message);
  }
}

/* LOAD SAVED ESTIMATES */

async function loadEstimates() {
  const estimates = await getData("/estimates");
  profileEstimates.innerHTML = "";
  if (estimates.length === 0) {
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "You haven't saved any estimates yet.";
    profileEstimates.appendChild(message);
    return;
  }
  estimates.forEach((estimate) => {
    const card = document.createElement("article");
    card.className = "estimate-card";
    const title = document.createElement("h3");
    title.textContent = `${estimate.brand} ${estimate.model}`;
    const details = document.createElement("p");
    details.textContent =
      `${estimate.year} • ` +
      `${estimate.mileage.toLocaleString("en-US")} km • ` +
      `${estimate.fuel} • ${estimate.transmission} • ` +
      `${estimate.power} hp`;
    const price = document.createElement("p");
    price.className = "estimate-price";
    price.textContent = estimate.estimated_price.toLocaleString("en-IE", {
      style: "currency",
      currency: "EUR",
    });
    const date = document.createElement("p");
    date.className = "estimate-date";
    date.textContent = new Date(estimate.created_at).toLocaleDateString(
      "en-GB",
    );
    card.appendChild(title);
    card.appendChild(details);
    card.appendChild(price);
    card.appendChild(date);
    profileEstimates.appendChild(card);
  });
}

/* EDIT MODE */

function setEditMode(isEditing) {
  nameInput.disabled = !isEditing;
  emailInput.disabled = !isEditing;
  editButton.hidden = isEditing;
  editActions.hidden = !isEditing;
}

/* EDIT PROFILE */

editButton.addEventListener("click", () => {
  if (!nameInput.value || !emailInput.value) {
    showMessage("Account information is not available yet.", "error");
    return;
  }
  originalName = nameInput.value;
  originalEmail = emailInput.value;
  showMessage("");
  setEditMode(true);
  nameInput.focus();
});

/* CANCEL EDIT */

cancelButton.addEventListener("click", () => {
  nameInput.value = originalName;
  emailInput.value = originalEmail;
  showMessage("");
  setEditMode(false);
});

/* SAVE PROFILE */

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  showMessage("");
  if (name.length < 2) {
    showMessage("Name must contain at least 2 characters.", "error");
    return;
  }
  if (!emailInput.validity.valid || email === "") {
    showMessage("Please enter a valid email address.", "error");
    return;
  }
  saveButton.disabled = true;
  cancelButton.disabled = true;
  nameInput.disabled = true;
  emailInput.disabled = true;
  saveButton.textContent = "Saving...";
  try {
    const response = await apiFetch(`${API_BASE}/users/me`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: name,
        email: email,
      }),
    });
    if (response.status === 401) {
      window.location.replace("login.html");
      return;
    }
    if (response.status === 409) {
      throw new Error("Email is already in use.");
    }
    if (!response.ok) {
      throw new Error("Unable to update your profile.");
    }
    const user = await response.json();
    nameInput.value = user.name;
    emailInput.value = user.email;
    originalName = user.name;
    originalEmail = user.email;
    setEditMode(false);
    showMessage("Profile updated successfully.", "success");
  } catch (error) {
    console.error("Profile update error:", error);
    showMessage(error.message, "error");
    setEditMode(true);
  } finally {
    saveButton.disabled = false;
    cancelButton.disabled = false;
    saveButton.textContent = "Save Changes";
  }
});

/* INITIALIZE PROFILE */

async function loadProfileSection(loader, container, unavailableMessage) {
  try {
    await loader();
  } catch (error) {
    if (error.status === 401) return;

    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent =
      error.status === 404
        ? unavailableMessage
        : "Unable to load data. Please try again.";
    container.replaceChildren(message);
    if (error.status !== 404) console.error("Profile section error:", error);
  }
}

async function initializeProfile() {
  try {
    await loadAccount();
  } catch (error) {
    if (error.status !== 401) {
      console.error("Profile error:", error);
      showMessage("Unable to load your profile. Please try again.", "error");
    }
    return;
  }

  await Promise.all([
    loadProfileSection(
      loadEstimates,
      profileEstimates,
      "Saved estimates are temporarily unavailable.",
    ),
    loadProfileSection(
      loadListings,
      profileListings,
      "Listings are temporarily unavailable.",
    ),
  ]);
}

/* INITIAL STATE */

setEditMode(false);
initializeProfile();
