const STATUS_LABELS = {
  draft: "Borrador",
  published: "Publicado",
  archived: "Archivado",
  hidden: "Oculto",
  visible: "Visible",
  active: "Activo",
  inactive: "Inactivo",
  pending: "Pendiente",
  resolved: "Resuelto",
  dismissed: "Descartado",
  admin: "Admin",
  author: "Autor",
  reader: "Lector"
};

const APP_LINKS = [
  { href: "/dashboard.html", label: "Panel" },
  { href: "/posts.html", label: "Publicaciones" },
  { href: "/blog-config.html", label: "Mi blog" },
  { href: "/profile.html", label: "Perfil" }
];

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : String(value);
  return div.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function statusBadge(status) {
  const key = String(status || "").toLowerCase();
  return `<span class="status status-${escapeHtml(key)}">${escapeHtml(STATUS_LABELS[key] || status || "—")}</span>`;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}

function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

function coverMarkup(url, label, className = "post-cover") {
  const fallback = `<span class="cover-fallback" aria-hidden="true">${escapeHtml(label || "General")}</span>`;
  const image = url ? `<img src="${escapeHtml(url)}" alt="" loading="lazy" onerror="this.remove()">` : "";
  return `<div class="${className}">${fallback}${image}</div>`;
}

function showAlert(element, message, type = "danger") {
  const target = typeof element === "string" ? document.getElementById(element) : element;
  if (!target) return;
  target.textContent = message;
  target.className = `alert alert-${type}`;
  target.setAttribute("role", type === "danger" ? "alert" : "status");
  target.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showRetryAlert(element, message, retry) {
  const target = typeof element === "string" ? document.getElementById(element) : element;
  if (!target) return;
  showAlert(target, message);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-ghost btn-sm ms-2";
  button.textContent = "Reintentar";
  button.addEventListener("click", retry, { once: true });
  target.append(" ", button);
}

function hideAlert(element) {
  const target = typeof element === "string" ? document.getElementById(element) : element;
  if (target) target.className = "alert d-none";
}

function notify(message, type = "success") {
  let region = document.getElementById("toastRegion");
  if (!region) {
    region = document.createElement("div");
    region.id = "toastRegion";
    region.className = "toast-region";
    region.setAttribute("aria-live", "polite");
    document.body.appendChild(region);
  }
  const toast = document.createElement("div");
  toast.className = `app-toast app-toast-${type}`;
  toast.textContent = message;
  region.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function skeletonCards(count = 3) {
  return Array.from({ length: count }, () => `
    <div class="col-md-6 col-lg-4">
      <div class="card h-100 overflow-hidden" aria-hidden="true">
        <div class="skeleton skeleton-cover"></div>
        <div class="p-4">
          <div class="skeleton skeleton-line w-25"></div>
          <div class="skeleton skeleton-line skeleton-title"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line w-75"></div>
        </div>
      </div>
    </div>`).join("");
}

function renderNav() {
  const host = document.getElementById("appNav");
  if (!host) return;
  const mode = host.dataset.nav || "public";
  const user = typeof getUser === "function" ? getUser() : null;
  const loggedIn = typeof getToken === "function" && getToken() && user;
  const path = location.pathname === "/" ? "/index.html" : location.pathname;

  const link = (href, label) =>
    `<a class="nav-link-item${path === href ? " is-active" : ""}" href="${href}"${path === href ? ' aria-current="page"' : ""}>${label}</a>`;

  let links = "";
  let actions = "";

  if (mode === "app") {
    links = APP_LINKS.map((item) => link(item.href, item.label)).join("");
    if (user?.role === "admin") links += link("/admin.html", "Administración");
    actions = `
      <a class="btn btn-primary btn-sm" href="/editor.html">Nueva publicación</a>
      <button class="btn btn-ghost btn-sm" type="button" data-logout>Cerrar sesión</button>`;
  } else {
    links = link("/index.html", "Explorar");
    actions = loggedIn
      ? `<a class="btn btn-primary btn-sm" href="/dashboard.html">Mi panel</a>`
      : `<a class="btn btn-ghost btn-sm" href="/login.html">Ingresar</a>
         <a class="btn btn-primary btn-sm" href="/register.html">Crear cuenta</a>`;
  }

  const userChip = mode === "app" && user
    ? `<span class="user-chip" title="${escapeHtml(user.email || "")}"><span class="avatar avatar-sm" aria-hidden="true">${escapeHtml(initials(user.name))}</span><span class="d-none d-xl-inline">${escapeHtml(user.name)}</span></span>`
    : "";

  host.innerHTML = `
    <nav class="site-nav" aria-label="Principal">
      <div class="container site-nav-inner">
        <a class="brand" href="${mode === "app" ? "/dashboard.html" : "/"}">
          <span class="brand-mark" aria-hidden="true">C</span>
          <span>CMS Blogs</span>
        </a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="navMenu">
          <span class="visually-hidden">Abrir menú</span>
          <span class="nav-toggle-bar" aria-hidden="true"></span>
        </button>
        <div class="nav-menu" id="navMenu">
          <div class="nav-links">${links}</div>
          <div class="nav-actions">${userChip}${actions}</div>
        </div>
      </div>
    </nav>`;

  const toggle = host.querySelector(".nav-toggle");
  const menu = host.querySelector(".nav-menu");
  toggle.addEventListener("click", () => {
    const open = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  host.querySelectorAll("[data-logout]").forEach((button) => button.addEventListener("click", () => logout()));
}

function bindPasswordToggles() {
  document.querySelectorAll("[data-toggle-password]").forEach((button) => {
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;
    button.addEventListener("click", () => {
      const visible = input.type === "text";
      input.type = visible ? "password" : "text";
      button.textContent = visible ? "Mostrar" : "Ocultar";
      button.setAttribute("aria-pressed", String(!visible));
    });
  });
}

function bindCharCounters() {
  document.querySelectorAll("[data-count-for]").forEach((counter) => {
    const input = document.getElementById(counter.dataset.countFor);
    if (!input) return;
    const update = () => { counter.textContent = `${input.value.length}/${input.maxLength}`; };
    input.addEventListener("input", update);
    update();
    counter.refresh = update;
  });
}

function refreshCharCounters() {
  document.querySelectorAll("[data-count-for]").forEach((counter) => counter.refresh && counter.refresh());
}

document.addEventListener("DOMContentLoaded", () => {
  renderNav();
  bindPasswordToggles();
  bindCharCounters();
});
