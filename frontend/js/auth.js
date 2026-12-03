async function handleAuth(event, mode) {
  event.preventDefault();
  const form = event.currentTarget;
  const alert = document.getElementById("authAlert");
  const submit = document.getElementById("submitBtn");
  alert.className = "alert d-none";
  if (!form.reportValidity()) return;
  submit.disabled = true;

  const body = {
    email: form.email.value.trim(),
    password: form.password.value
  };
  if (mode === "register") {
    body.name = form.name.value.trim();
    body.username = form.username.value.trim();
  }

  try {
    const payload = await apiRequest(`/auth/${mode}`, {
      method: "POST",
      body: JSON.stringify(body)
    });
    const { token, user } = payload.data || {};
    if (!token || !user) throw new Error("La respuesta de autenticación no contiene una sesión válida.");
    setSession(token, user);
    window.location.href = "/dashboard.html";
  } catch (error) {
    alert.textContent = error.message;
    alert.className = "alert alert-danger";
  } finally {
    submit.disabled = false;
  }
}

async function logout() {
  let logoutError = "";
  try {
    if (getToken()) await apiRequest("/auth/logout", { method: "POST" });
  } catch (error) {
    logoutError = error.message;
  } finally {
    clearSession();
  }
  const suffix = logoutError ? `?logoutError=${encodeURIComponent(logoutError)}` : "";
  window.location.href = `/login.html${suffix}`;
}
