/* API REQUESTS */

async function apiFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);

  if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    const response = await fetch("/api/csrf", {
      credentials: "same-origin",
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Unable to obtain security token. Please try again.");
    }

    const data = await response.json();
    if (typeof data.csrf_token !== "string" || !data.csrf_token) {
      throw new Error("Invalid security token. Please try again.");
    }

    headers.set("X-CSRF-Token", data.csrf_token);
  }

  return fetch(url, {
    ...options,
    method,
    headers,
    credentials: "same-origin",
  });
}
