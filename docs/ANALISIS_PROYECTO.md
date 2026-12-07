# Documento de análisis

## Problema

Las publicaciones digitales requieren una plataforma que permita a varios autores crear y administrar contenido, mantener borradores privados y ofrecer a los visitantes una experiencia pública segura y dinámica.

## Objetivos

- Construir una aplicación full stack con HTML, CSS, Bootstrap, JavaScript, Node.js, Express, MongoDB y Mongoose.
- Gestionar registro, autenticación, roles y propiedad.
- Permitir crear blogs y publicar artículos.
- Mostrar contenido público con búsqueda y paginación.
- Moderar usuarios, blogs, publicaciones y comentarios.

## Alcance

Un autor dispone de un blog principal, puede crear borradores y publicaciones, modificarlas y archivarlas. Los visitantes pueden explorar artículos, buscar, abrir blogs y perfiles públicos. Los administradores gestionan el sistema.

## Actores

- Visitante: consulta contenido publicado.
- Autor: administra su perfil, blog y publicaciones.
- Administrador: gestiona usuarios, blogs, categorías y moderación.

## Requisitos funcionales y evidencia en el proyecto

La tabla identifica la implementación que corresponde a cada requisito. Que exista código no equivale a una prueba de aceptación aprobada; los escenarios que aún requieren ejecución están señalados en la matriz de pruebas.

| Requisito | Funcionalidad implementada | Evidencia principal |
|---|---|---|
| RF-01 Registro | Registro con correo y username únicos y contraseña validada. | `POST /api/auth/register`; `routes/auth.routes.js`, `services/auth.service.js` |
| RF-02 Login | Validación de credenciales y emisión de JWT. | `POST /api/auth/login`; `utils/security.js` |
| RF-03 Perfil | Consulta y actualización del perfil propio; perfil público del autor. | `/api/auth/me`; `PUT /api/auth/me`; `GET /api/users/:username` |
| RF-04 Crear blog | Creación y configuración del blog con slug único. | `POST /api/blogs`, `PUT /api/blogs/:id`; `services/blog.service.js` |
| RF-05 Página pública | Información del blog y sus publicaciones publicadas. | `GET /api/blogs/:slug`; `frontend/blog.html` |
| RF-06 Dashboard | Métricas y accesos rápidos del autor. | `GET /api/me/dashboard`; `frontend/dashboard.html` |
| RF-07 Crear artículo | Alta de publicaciones con contenido, portada, categoría y etiquetas. | `POST /api/posts`; `frontend/editor.html` |
| RF-08 Borrador | Guardado, consulta privada y edición de borradores. | `GET /api/me/posts/:id`, `PUT /api/posts/:id`; `frontend/editor.html` |
| RF-09 Publicar | Publicación validada con fecha `publishedAt` preservada. | `PATCH /api/posts/:id/publish`; `services/post.service.js` |
| RF-10 Editar | Edición de publicaciones propias. | `PUT /api/posts/:id`; middleware y servicio de publicaciones |
| RF-11 Archivar | Archivo lógico con contenido fuera de las consultas públicas. | `DELETE /api/posts/:id`; `frontend/posts.html` |
| RF-12 Explorar | Listado público paginado y ordenado por fecha. | `GET /api/posts`; `frontend/index.html` |
| RF-13 Buscar | Filtros de título, categoría, etiqueta y autor. | `GET /api/posts`; formulario de búsqueda en `frontend/index.html` |
| RF-14 Detalle | Artículo con autor, fecha, portada, categoría, etiquetas, comentarios y métricas. | `GET /api/posts/:slug`; `frontend/article.html` |
| RF-15 Comentarios | Alta autenticada y moderación por propietario/admin. | `/api/posts/:id/comments`; `PATCH /api/comments/:id` |
| RF-16 Reacciones | Alta/baja de “me gusta” sin duplicados. | `POST /api/posts/:id/reactions`; modelo `Reaction` |
| RF-17 Administración | Gestión de usuarios, blogs, categorías, publicaciones, comentarios, reportes y métricas. | Rutas `/api/admin/*`; `frontend/admin.html` |
| RF-18 Autorización | Verificación de autenticación, rol y propiedad en el servidor. | `middlewares/auth.middleware.js`; pruebas de rol en `tests/api.verify.js` |
| RF-19 Estados de interfaz | Indicadores de carga, vacío, éxito y error; errores de carga con acción de reintento. | `frontend/js/ui.js`; páginas de la interfaz |
| RF-20 URL amigable | Slugs estables y únicos para blogs y artículos. | `services/blog.service.js`, `services/post.service.js`; `docs/API_DOCUMENTATION.md` |

El inventario de rutas se detalla en [API_DOCUMENTATION.md](API_DOCUMENTATION.md); la prueba automatizada actual cubre utilidades, seguridad y verificaciones HTTP básicas, pero no todos los flujos de persistencia descritos en la matriz.

## Reglas de negocio

- Correo y username únicos.
- Slug de blog único y slug de artículo estable y único.
- Solo el propietario puede editar contenido propio, salvo administrador.
- Borradores y archivados no aparecen públicamente.
- Publicar requiere título y contenido.
- `publishedAt` no se sobrescribe al editar.
- Las etiquetas se normalizan.
- Una reacción por usuario y publicación.
- Los comentarios quedan asociados a usuario y publicación.
- Desactivar usuario o blog oculta el contenido público según el estado.
- Toda operación crítica se valida en el backend.
