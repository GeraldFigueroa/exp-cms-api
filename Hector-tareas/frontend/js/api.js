const API_BASE = "/api";

function getToken() {
  return localStorage.getItem("cms_token");
}

function setSession(token, user) {
  localStorage.setItem("cms_token", token);
  localStorage.setItem("cms_user", JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem("cms_token");
  localStorage.removeItem("cms_user");
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("cms_user"));
  } catch {
    return null;
  }
}

async function apiRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error("No se pudo conectar con la API. Comprueba que el servidor este activo.");
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    throw new Error("La API devolvio una respuesta no valida.");
  }

  if (!response.ok) throw new Error(payload.message || `Error HTTP ${response.status}`);
  return payload;
}

function requireAuth(role) {
  const user = getUser();
  if (!getToken() || !user) {
    window.location.href = "/login.html";
    return null;
  }
  if (role && user.role !== role) {
    window.location.href = "/dashboard.html";
    return null;
  }
  return user;
}
