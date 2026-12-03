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

## Evidencia de validación

- **#9 Autorización:** `npm test` y `npm run test:acceptance` comprueban accesos sin token, permisos de lector/autor/admin, propiedad de publicaciones y protección de la ruta privada en navegador.
- **#17 y #30 Administración:** la prueba de aceptación recorre usuarios, blogs, categorías, publicaciones, comentarios, reportes y métricas; comprueba además que desactivar usuarios, blogs y categorías no elimina las referencias. Se recorrieron las acciones del panel en navegador.
- **#18 Dashboard:** la prueba de aceptación valida los contadores de publicaciones, comentarios y reacciones; el panel se comprobó en navegador con datos del seed.
- **#19 Seguridad:** `npm test` verifica hashing scrypt, sanitización, validación de contraseñas y longitudes, formatos de imagen y límites de tamaño.
- **#23 y #32 Registro, login, perfil y logout:** se comprobaron registro, login inválido/válido, actualización de perfil, cierre de sesión y redirección de rutas privadas en navegador; la revocación del token se prueba por API.

La ejecución más reciente se documenta en `docs/MATRIZ_PRUEBAS.md`. La prueba de aceptación usa una base MongoDB temporal con prefijo `exp_cms_acceptance_` y la elimina al finalizar.
