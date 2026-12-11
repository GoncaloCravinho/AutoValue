/* RESPONSIVE NAVBAR */

const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.getElementById("navlinks");
if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", isOpen);
    menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  });
}

/* AUTHENTICATION NAVBAR */

const authNavLink =
  document.getElementById("auth-nav-link") ||
  document.querySelector('.navlinks a[href="login.html"]');
function renderAuthNav(isLoggedIn) {
  if (!authNavLink) return;
  if (isLoggedIn) {
    /* Logged in: show Profile */

    authNavLink.innerHTML = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="26"
       height="26"
       viewBox="0 0 24 24"
       fill="none"
       stroke="currentColor"
       stroke-width="1.5"
       stroke-linecap="round"
       stroke-linejoin="round"
       aria-hidden="true">
    <circle cx="12" cy="12" r="10"/>
    <circle cx="12" cy="10" r="3"/>
    <path d="M5 19a7 7 0 0 1 14 0"/>
  </svg>
`;
    authNavLink.setAttribute("aria-label", "Profile");
    authNavLink.title = "Profile";
    authNavLink.href = "profile.html";
  } else {
    /* Logged out: show Login */

    authNavLink.textContent = "Login";
    authNavLink.setAttribute("aria-label", "Login");
    authNavLink.title = "Login";
    authNavLink.href = "login.html";
  }

  /* Highlight the current page */

  const currentPage = window.location.pathname.split("/").pop();
  const isCurrentPage = isLoggedIn
    ? currentPage === "profile.html"
    : currentPage === "login.html";
  authNavLink.classList.toggle("active", isCurrentPage);
  if (isCurrentPage) {
    authNavLink.setAttribute("aria-current", "page");
  } else {
    authNavLink.removeAttribute("aria-current");
  }
}

async function updateAuthNav() {
  if (!authNavLink) return;

  try {
    const response = await apiFetch("/api/users/me");
    renderAuthNav(response.ok);
  } catch (error) {
    console.error("Authentication check error:", error);
    renderAuthNav(false);
  }
}

updateAuthNav();
window.addEventListener("pageshow", (event) => {
  if (event.persisted) updateAuthNav();
});
