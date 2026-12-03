# Actividades asignadas a Héctor

| # | Actividad | Evidencia en el proyecto |
|---|---|---|
| 3 | Diagrama de arquitectura | `docs/ARQUITECTURA_MODELO.md` |
| 4 | Modelo de datos, relaciones y justificación | `docs/ARQUITECTURA_MODELO.md` y `models/` |
| 7 | Errores HTTP y validación | `middlewares/error.middleware.js`, `utils/appError.js`, `utils/validators.js` |
| 8 | Registro, login, hashing, JWT y usuario actual | `controllers/auth.controller.js`, `services/auth.service.js`, `utils/security.js`, `models/User.js` |
| 9 | Autenticación, roles y propiedad | `middlewares/auth.middleware.js`, `routes/`, `services/` |
| 17 | Administración, moderación y métricas | `routes/admin.routes.js`, `services/admin.service.js`, `frontend/admin.html` |
| 18 | Perfil y métricas del dashboard | `routes/me.routes.js`, `services/interaction.service.js`, `frontend/profile.html`, `frontend/dashboard.html` |
| 19 | Sanitización, longitudes, imágenes y errores seguros | `utils/sanitize.js`, `utils/validators.js`, `services/`, `middlewares/error.middleware.js` |
| 23 | Formularios de registro e inicio de sesión | `frontend/register.html`, `frontend/login.html`, `frontend/js/auth.js` |
| 30 | Panel administrativo | `frontend/admin.html` |
| 32 | Perfil y cierre de sesión | `frontend/profile.html`, `frontend/js/auth.js` |
| 37 | Manual breve | `docs/MANUAL_USUARIO.md` |
| 38 | Instalación y ejecución | `README.md` de esta entrega y `.env.example` |

La implementación canónica es la de la raíz del proyecto: `npm start`, `npm test` y `npm run seed` usan `index.js`, `tests/api.verify.js` y `scripts/seed.js`, respectivamente. La interfaz se sirve desde `frontend/` por la misma aplicación Express.
