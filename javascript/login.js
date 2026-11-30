/* LOGIN PAGE */

const LOGIN_URL = "http://127.0.0.1:8000/api/users/login";

const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const showPassword = document.getElementById("show-password");
const loginMessage = document.getElementById("login-message");
const loginButton = loginForm.querySelector('button[type="submit"]');

/* SHOW / HIDE PASSWORD */

showPassword.addEventListener("change", () => {
  if (showPassword.checked) {
    passwordInput.type = "text";
  } else {
    passwordInput.type = "password";
  }
});

/* LOGIN FORM VALIDATION AND AUTHENTICATION */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  loginMessage.textContent = "";

  if (email === "" || password === "") {
    loginMessage.textContent = "Please fill in all fields.";
    return;
  }

  if (!emailInput.validity.valid) {
    loginMessage.textContent = "Please enter a valid email address.";
    return;
  }

  loginButton.disabled = true;
  loginButton.textContent = "Signing In...";

  try {
    const response = await fetch(LOGIN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email,
        password: password,
      }),
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error("Invalid email or password.");
      }

      throw new Error("Unable to log in. Please try again.");
    }

    const data = await response.json();

    /* Store JWT */

    sessionStorage.setItem("access_token", data.access_token);

    /* Redirect to homepage */

    window.location.href = "index.html";
  } catch (error) {
    console.error("Login error:", error);
    loginMessage.textContent = error.message;
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Sign In";
  }
});
