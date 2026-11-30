/* REGISTER PAGE */

const REGISTER_URL = "http://127.0.0.1:8000/api/users/register";

const registerForm = document.getElementById("register-form");
const nameInput = document.getElementById("full-name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirm-password");
const showPassword = document.getElementById("show-password");
const registerMessage = document.getElementById("register-message");

const registerButton = registerForm.querySelector('button[type="submit"]');

/* REGISTER MESSAGES */

function showMessage(message, type) {
  registerMessage.textContent = message;

  registerMessage.classList.remove("success", "error");

  if (type) {
    registerMessage.classList.add(type);
  }
}

/* SHOW / HIDE PASSWORDS */

showPassword.addEventListener("change", () => {
  if (showPassword.checked) {
    passwordInput.type = "text";
    confirmPasswordInput.type = "text";
  } else {
    passwordInput.type = "password";
    confirmPasswordInput.type = "password";
  }
});

/* REGISTER FORM */

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const fullName = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  showMessage("");

  /* FORM VALIDATION */

  if (
    fullName === "" ||
    email === "" ||
    password === "" ||
    confirmPassword === ""
  ) {
    showMessage("Please fill in all fields.", "error");
    return;
  }

  if (fullName.length < 2) {
    showMessage("Name must contain at least 2 characters.", "error");
    return;
  }

  if (!emailInput.validity.valid) {
    showMessage("Please enter a valid email address.", "error");
    return;
  }

  if (password.length < 8 || password.length > 128) {
    showMessage("Password must contain between 8 and 128 characters.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Passwords do not match.", "error");
    return;
  }

  /* REGISTER USER */

  registerButton.disabled = true;
  registerButton.textContent = "Creating Account...";

  try {
    const response = await fetch(REGISTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: fullName,
        email: email,
        password: password,
      }),
    });

    if (response.status === 409) {
      throw new Error("Email is already in use.");
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));

      throw new Error(
        typeof error.detail === "string"
          ? error.detail
          : "Unable to create account. Please try again.",
      );
    }

    showMessage("Account created successfully!", "success");

    /* REDIRECT TO LOGIN */

    setTimeout(() => {
      window.location.href = "login.html";
    }, 1500);
  } catch (error) {
    console.error("Registration error:", error);

    showMessage(error.message, "error");

    registerButton.disabled = false;
    registerButton.textContent = "Create Account";
  }
});
