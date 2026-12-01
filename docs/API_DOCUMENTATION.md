# Documentación Completa de la API (`exp-cms-api`)

## 1. Convenciones Generales

- **Base URL:** `http://localhost:3000/api`
- **Formato de intercambio:** `application/json; charset=utf-8`
- **Autenticación:** Esquema `Bearer Token` (JWT HS256) enviado en la cabecera HTTP:
  ```http
  Authorization: Bearer <token_jwt>
  ```
- **API Key opcional:** Si `REQUIRE_API_KEY=true` en `.env`, se debe incluir además `x-api-key: <API_KEY>`. Por defecto está deshabilitada (`false`) para permitir acceso directo a los endpoints públicos.

### Formato Estándar de Respuesta (RF-19: Estados de Interfaz)

Todas las respuestas de la API siguen una estructura uniforme que facilita en el cliente la representación de estados de **éxito (`success`)**, **vacío (`empty`)** y **error (`error`)**:

#### Éxito individual (`200` / `201`)
```json
{
  "success": true,
  "status": "success",
  "message": "Operación completada correctamente",
  "data": {}
}
```

#### Listados paginados (`200` con datos o estado vacío)
```json
{
  "success": true,
  "status": "success",
  "isEmpty": false,
  "message": "Publicaciones obtenidas correctamente",
  "total": 14,
  "pagination": {
    "total": 14,
    "page": 1,
    "limit": 10,
    "totalPages": 2,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "data": []
}
```
> Cuando `data` no contiene resultados, `status` devuelve `"empty"` e `isEmpty` devuelve `true`.

#### Error (`400`, `401`, `403`, `404`, `409`, `429`, `500`)
```json
{
  "success": false,
  "status": "error",
  "message": "Descripción clara del problema sin exponer detalles internos"
}
```

### Códigos de Estado HTTP Utilizados

| Código | Significado | Cuándo se devuelve |
| :---: | :--- | :--- |
| `200` | **OK** | Consultas, ediciones, cambios de estado, reacciones o archivados exitosos. |
| `201` | **Created** | Creación exitosa de usuario, blog, publicación, comentario, categoría o reporte. |
| `400` | **Bad Request** | Campos faltantes, formatos inválidos, imagen/texto fuera de límites o publicación sin contenido mínimo. |
| `401` | **Unauthorized** | Token ausente, expirado, revocado o credenciales de inicio de sesión inválidas. |
| `403` | **Forbidden** | Rol insuficiente, intento de modificar recursos ajenos o cuenta/blog suspendido. |
| `404` | **Not Found** | Recurso inexistente o contenido no público (borrador, archivado, autor/blog desactivado). |
| `409` | **Conflict** | Correo, `username`, `slug` o categoría duplicada, o reporte pendiente duplicado. |
| `429` | **Too Many Requests** | Límite de intentos de autenticación alcanzado desde una misma IP. |
| `500` | **Internal Server Error** | Error inesperado en el servidor (sin exponer trazas internas ni secretos). |

---

## 2. Políticas y Reglas de Negocio Documentadas

1. **Estrategia de Slugs (RF-20):**
   - **Blogs:** El `slug` es globalmente único (`[a-z0-9-]`, sin acentos). Si no se envía, se calcula a partir de `name`. Si ya existe, responde `409 Conflict`.
   - **Artículos (`posts`):** El `slug` es globalmente único para resolver `GET /api/posts/:slug` de manera directa y estable. Si el autor envía un `slug` personalizado que ya existe, responde `409 Conflict`. Si omite `slug`, se autogenera desde `title` y, en caso de colisión, añade sufijos incrementales (`mi-articulo-2`, `mi-articulo-3`).
2. **Política de Visibilidad al Desactivar Cuentas o Blogs:**
   - Al cambiar un usuario o blog a `inactive` o `suspended`, **no se eliminan documentos ni referencias** (`ownerId`, `authorId`, `blogId`, `postId`).
   - Todas las consultas públicas (`GET /api/posts`, `GET /api/posts/:slug`, `GET /api/blogs`, `GET /api/blogs/:slug`, `GET /api/users/:username`, comentarios públicos) ocultan automáticamente cualquier contenido asociado a cuentas o blogs no activos. Si la cuenta o blog se reactiva, el contenido vuelve a estar disponible intacto.
3. **Publicación y Preservación de Fecha (`publishedAt`):**
   - Para pasar un artículo a `published` se exige título de al menos **5 caracteres** y contenido legible (sin contar etiquetas HTML) de al menos **20 caracteres**.
   - Al publicar por primera vez se asigna `publishedAt`. Editar o despublicar/republicar posteriormente **jamás sobrescribe ni borra** el `publishedAt` original.
4. **Normalización y Sanitización:**
   - Las etiquetas (`tags`) se normalizan a formato slug en minúsculas y se deduplican automáticamente.
   - Los nombres y slugs de categorías se normalizan y validan de forma insensible a mayúsculas/minúsculas.
   - El HTML enriquecido de `posts.content` se limpia eliminando `<script>`, `<iframe>`, `<object>`, `<svg>`, manejadores `on*` y esquemas `javascript:` / `data:text/html`.
   - Las imágenes (`avatarUrl`, `logoUrl`, `coverUrl`) aceptan únicamente protocolos `http`/`https` o `data:image/(jpeg|png|webp|gif|avif);base64` con tamaño máximo de **2 MB** (se rechaza `.svg` por seguridad XSS).

---

## 3. Catálogo Detallado de Endpoints

### 3.1 Salud del Servicio

#### `GET /api/health`
- **Acceso:** Público
- **Propósito:** Comprobar disponibilidad de la API y estado de conexión a MongoDB.
- **Respuesta `200`:**
```json
{
  "success": true,
  "status": "success",
  "message": "API CMS ejecutándose correctamente",
  "data": {
    "service": "exp-cms-api",
    "uptimeSeconds": 128,
    "database": "connected",
    "timestamp": "2026-11-30T22:00:00.000Z"
  }
}
```

---

### 3.2 Autenticación y Perfiles (`/api/auth` y `/api/users`)

#### `POST /api/auth/register`
- **Acceso:** Público (RF-01)
- **Body JSON:**
  | Campo | Tipo | Obligatorio | Reglas |
  | :--- | :--- | :---: | :--- |
  | `name` | `string` | Sí | 2 a 100 caracteres. |
  | `username` | `string` | Sí | Único, 3 a 30 caracteres (`a-z`, `0-9`, `-`, `_`). |
  | `email` | `string` | Sí | Único, formato de correo válido. |
  | `password` | `string` | Sí | 8 a 128 caracteres, al menos 1 letra y 1 número. |
  | `role` | `string` | No | `'author'` (por defecto) o `'reader'`. Nunca permite `'admin'`. |
  | `bio` | `string` | No | Máximo 500 caracteres. |
  | `avatarUrl` | `string` | No | URL `http/https` o Data URI de imagen <= 2 MB. |
- **Ejemplo Request:**
```json
{
  "name": "Gerald Figueroa",
  "username": "gerald-figueroa",
  "email": "gerald@unah.hn",
  "password": "Password2026",
  "bio": "Desarrollador backend y entusiasta de IA."
}
```
- **Respuesta `201`:**
```json
{
  "success": true,
  "status": "success",
  "message": "Usuario registrado correctamente",
  "data": {
    "user": {
      "_id": "674b8f0c2d9a1e0012ab3401",
      "name": "Gerald Figueroa",
      "username": "gerald-figueroa",
      "email": "gerald@unah.hn",
      "role": "author",
      "bio": "Desarrollador backend y entusiasta de IA.",
      "avatarUrl": "",
      "status": "active",
      "createdAt": "2026-11-30T22:00:00.000Z",
      "updatedAt": "2026-11-30T22:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
- **Errores posibles:** `400` (validación), `409` (correo o username duplicado), `429` (límite de intentos).

---

#### `POST /api/auth/login`
- **Acceso:** Público (RF-02)
- **Body JSON:**
```json
{
  "email": "gerald@unah.hn",
  "password": "Password2026"
}
```
*(También acepta `username` o `identifier` en lugar de `email`).*
- **Respuestas:**
  - `200`: Devuelve `{ user, token }` (sin `passwordHash`).
  - `400`: Campos faltantes.
  - `401`: Credenciales inválidas.
  - `403`: Cuenta desactivada o suspendida.

---

#### `POST /api/auth/logout`
- **Acceso:** Autenticado
- **Propósito:** Revocar inmediatamente el JWT activo hasta su expiración natural.
- **Respuesta `200`:**
```json
{
  "success": true,
  "status": "success",
  "message": "Sesión cerrada correctamente",
  "data": { "loggedOut": true }
}
```

---

#### `GET /api/auth/me`
- **Acceso:** Autenticado
- **Propósito:** Consultar datos del usuario autenticado actual y sus blogs asociados.
- **Respuestas:** `200` (datos del usuario + arreglo `blogs`), `401` (no autenticado), `403` (cuenta inactiva).

---

#### `PUT /api/auth/me`
- **Acceso:** Autenticado (RF-03)
- **Propósito:** Actualizar datos básicos del perfil o contraseña propia.
- **Body JSON (todos opcionales):**
```json
{
  "name": "Gerald A. Figueroa",
  "bio": "Ingeniero en Sistemas - UNAH",
  "avatarUrl": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde.jpg",
  "currentPassword": "Password2026",
  "newPassword": "NuevaPassword2027"
}
```
- **Respuestas:** `200` (perfil actualizado), `400`, `401` (`currentPassword` incorrecta), `409` (`username` o `email` en uso).

---

#### `GET /api/users/:username`
- **Acceso:** Público (3.1, RF-03)
- **Parámetros de ruta:** `username` (ej. `gerald-figueroa`)
- **Propósito:** Consultar el perfil público de un autor activo, sus blogs activos y estadísticas públicas.
- **Respuestas:** `200`, `404` (si no existe o la cuenta está inactiva).

---

### 3.3 Categorías Globales Públicas (`/api/categories`)

#### `GET /api/categories`
- **Acceso:** Público
- **Propósito:** Listar todas las categorías globales con `status: 'active'`.
- **Respuesta `200`:** Lista ordenada alfabéticamente.

#### `GET /api/categories/:slug`
- **Acceso:** Público
- **Parámetros de ruta:** `slug` (ej. `sistemas-expertos`)
- **Respuestas:** `200`, `404`.

---

### 3.4 Blogs (`/api/blogs`)

#### `GET /api/blogs`
- **Acceso:** Público
- **Query params:** `page` (default `1`), `limit` (default `10`, máx `50`), `q` (búsqueda por nombre, descripción o slug).
- **Respuesta `200`:** Lista paginada de blogs activos con propietario activo.

---

#### `GET /api/blogs/:slug`
- **Acceso:** Público (RF-05)
- **Parámetros de ruta:** `slug` del blog.
- **Query params:** `page`, `limit` (para paginar las publicaciones publicadas del blog).
- **Propósito:** Mostrar la página pública del blog y **únicamente sus publicaciones en estado `published`**.
- **Respuesta `200`:**
```json
{
  "success": true,
  "status": "success",
  "data": {
    "blog": {
      "_id": "674b90012d9a1e0012ab3410",
      "ownerId": {
        "_id": "674b8f0c2d9a1e0012ab3401",
        "name": "Gerald Figueroa",
        "username": "gerald-figueroa",
        "bio": "Desarrollador backend y entusiasta de IA.",
        "avatarUrl": ""
      },
      "name": "Ingeniería del Conocimiento",
      "description": "Artículos sobre sistemas expertos y arquitectura web.",
      "slug": "ingenieria-del-conocimiento",
      "logoUrl": "https://cdn.ejemplo.com/logo.png",
      "coverUrl": "https://cdn.ejemplo.com/cover.jpg",
      "theme": {
        "primaryColor": "#2563eb",
        "fontFamily": "Inter, sans-serif",
        "layout": "standard"
      },
      "status": "active"
    },
    "posts": [],
    "postsPagination": {
      "total": 0,
      "page": 1,
      "limit": 10,
      "totalPages": 0,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```
- **Errores:** `404` si el blog no existe, está inactivo/suspendido o su dueño está desactivado.

---

#### `POST /api/blogs`
- **Acceso:** Autor (`author`, `admin`) — RF-04
- **Body JSON:**
```json
{
  "name": "Ingeniería del Conocimiento",
  "description": "Artículos sobre sistemas expertos y arquitectura web.",
  "slug": "ingenieria-del-conocimiento",
  "logoUrl": "https://cdn.ejemplo.com/logo.png",
  "coverUrl": "https://cdn.ejemplo.com/cover.jpg",
  "theme": {
    "primaryColor": "#0f766e",
    "fontFamily": "Merriweather, serif",
    "layout": "magazine"
  }
}
```
*(También acepta `image` como alias de `logoUrl`).*
- **Respuestas:** `201` (creado), `400` (datos inválidos), `401`, `403` (rol insuficiente), `409` (`slug` ya registrado).

---

#### `PUT /api/blogs/:id`
- **Acceso:** Propietario del blog (`author`, `admin`)
- **Parámetros de ruta:** `id` (`ObjectId` del blog).
- **Body JSON:** Campos a actualizar (`name`, `description`, `slug`, `logoUrl`, `coverUrl`, `theme`, `status: 'active' | 'inactive'`).
- **Respuestas:** `200`, `400`, `401`, `403` (si el blog pertenece a otro usuario), `404`, `409` (`slug` duplicado).

---

#### `DELETE /api/blogs/:id`
- **Acceso:** Propietario del blog
- **Propósito:** Archivar lógicamente el blog (`status: 'archived'`) sin eliminar publicaciones asociadas.
- **Respuestas:** `200`, `403`, `404`.

---

### 3.5 Espacio Personal del Autor (`/api/me`)

> Todos los endpoints `/api/me/*` requieren autenticación y rol `author` o `admin`.

#### `GET /api/me/dashboard`
- **Propósito (RF-06 y 3.2):** Devuelve métricas del autor (conteo de blogs, publicaciones por estado, comentarios recibidos por estado, total de "me gusta"), últimos publicados, últimos borradores, últimos comentarios y accesos rápidos (`quickActions`).
- **Respuesta `200`:** Objeto `summary`, `blogs`, `recentPublishedPosts`, `recentDrafts`, `recentComments`, `quickActions`.

#### `GET /api/me/blogs`
- **Propósito:** Listar todos los blogs propios del autor autenticado.

#### `GET /api/me/posts`
- **Propósito (3.2):** Listar las publicaciones propias del autor filtrables por estado.
- **Query params:**
  - `status`: `draft` | `published` | `archived` | `hidden`
  - `includeArchived`: `true` | `false`
  - `blogId`: filtrar por blog propio
  - `q`: búsqueda por título/extracto
  - `page`, `limit`
- **Respuesta `200`:** Lista paginada con métricas de comentarios y likes por artículo.

#### `GET /api/me/posts/:id`
- **Propósito (RF-08):** Obtener una publicación propia por ID (incluyendo borradores) para cargarla en el editor.
- **Respuestas:** `200`, `403` (si pertenece a otro autor), `404`.

#### `GET /api/me/comments`
- **Propósito (3.2):** Consultar comentarios realizados en los artículos propios del autor para moderarlos.
- **Query params:** `status` (`visible`, `hidden`, `pending`, `deleted`), `postId`, `page`, `limit`.

---

### 3.6 Publicaciones, Comentarios y Reacciones (`/api/posts` y `/api/comments`)

#### `GET /api/posts`
- **Acceso:** Público (RF-12, RF-13)
- **Query params soportados:**
  | Parámetro | Ejemplo | Descripción |
  | :--- | :--- | :--- |
  | `page` | `1` | Número de página (default `1`). |
  | `limit` | `10` | Cantidad por página (default `10`, máx `50`). |
  | `sort` | `newest` | Orden por `publishedAt`: `newest` (descendente) o `oldest` (ascendente). |
  | `q` / `title` | `expertos` | Búsqueda por título (o título y extracto con `q`). |
  | `author` | `gerald-figueroa` | Filtra por `username` o `_id` del autor. |
  | `category` | `desarrollo-web` | Filtra por `slug` o `_id` de categoría activa. |
  | `tag` | `nodejs` | Filtra por etiqueta normalizada. |
  | `blog` | `ingenieria-del-conocimiento` | Filtra por `slug` o `_id` del blog. |
- **Respuesta `200`:** Lista paginada únicamente con artículos `published` de blogs y autores activos.

---

#### `GET /api/posts/:slug`
- **Acceso:** Público (autenticación opcional para calcular `viewerState.hasLiked`) — RF-14
- **Propósito:** Obtener el detalle completo del artículo, autor, blog, fecha `publishedAt`, portada, categoría, etiquetas, conteo de reacciones, si el visitante autenticado ya reaccionó y listado de comentarios visibles.
- **Respuestas:** `200`, `404` (si es borrador, archivado, oculto o su autor/blog fue desactivado).

---

#### `POST /api/posts`
- **Acceso:** Autor (`author`, `admin`) — RF-07, RF-08
- **Propósito:** Crear un artículo (por defecto se guarda como borrador `draft`).
- **Body JSON:**
```json
{
  "blogId": "674b90012d9a1e0012ab3410",
  "title": "Motores de Inferencia en Sistemas Basados en Reglas",
  "content": "<p>Un motor de inferencia evalúa reglas lógicas sobre una base de hechos...</p>",
  "excerpt": "Cómo funcionan el encadenamiento hacia adelante y hacia atrás.",
  "coverUrl": "https://cdn.ejemplo.com/portada-inferencia.webp",
  "categoryId": "674b8f992d9a1e0012ab3408",
  "tags": ["Sistemas Expertos", "IA", "ia"]
}
```
*(Nota: `blogId` es opcional si el autor ya creó un blog propio; `tags` se normalizará a `["sistemas-expertos", "ia"]`).*
- **Respuestas:** `201` (borrador creado), `400`, `401`, `403`, `409` (si envió un `slug` manual duplicado).

---

#### `PUT /api/posts/:id`
- **Acceso:** Propietario de la publicación — RF-08, RF-10
- **Propósito:** Editar una publicación propia. Si el artículo ya estaba publicado, valida que conserve título y contenido mínimos y **mantiene intacta su fecha original `publishedAt`**.
- **Respuestas:** `200`, `400`, `401`, `403` (si intenta editar el artículo de otro autor), `404`, `409`.

---

#### `PATCH /api/posts/:id/publish`
- **Acceso:** Propietario de la publicación — RF-09
- **Body JSON (opcional):**
```json
{
  "publish": true
}
```
*(Si `publish: true` publica; si `publish: false` pasa a `draft`; si se omite el body alterna el estado).*
- **Reglas validadas:** Título >= 5 caracteres, contenido legible >= 20 caracteres y blog activo. Registra `publishedAt` si aún era `null`.
- **Respuestas:** `200`, `400` (contenido insuficiente para publicar), `401`, `403`, `404`.

---

#### `DELETE /api/posts/:id`
- **Acceso:** Propietario de la publicación — RF-11
- **Propósito:** Archivar (borrado lógico `status: 'archived'`) una publicación propia sin romper comentarios ni reacciones.
- **Respuestas:** `200`, `401`, `403`, `404`.

---

#### `GET /api/posts/:id/comments`
- **Acceso:** Público
- **Propósito:** Listar comentarios visibles paginados de una publicación publicada (`page`, `limit`).

---

#### `POST /api/posts/:id/comments`
- **Acceso:** Autenticado (`reader`, `author`, `admin`) — RF-15
- **Body JSON:**
```json
{
  "body": "Excelente explicación sobre el encadenamiento hacia adelante."
}
```
- **Respuestas:** `201` (comentario creado), `400` (vacío o > 2000 caracteres), `401`, `404` (artículo no publicado).

---

#### `PATCH /api/comments/:id` y `DELETE /api/comments/:id`
- **Acceso:** Autor del artículo dueño del post, Administrador o Autor del comentario (solo para eliminar el propio) — RF-15
- **Body JSON en `PATCH`:**
```json
{
  "status": "hidden"
}
```
*(Valores aceptados: `visible`, `hidden`, `pending`, `deleted`).*
- **Respuestas:** `200`, `400`, `401`, `403`, `404`.

---

#### `POST /api/posts/:id/reactions`
- **Acceso:** Autenticado — RF-16
- **Body JSON (opcional):** `{ "type": "like" }`
- **Propósito:** Agregar o quitar reacción `"like"` de forma idempotente (toggle) sin permitir duplicados.
- **Respuesta `200`:**
```json
{
  "success": true,
  "status": "success",
  "message": "Reacción agregada correctamente",
  "data": {
    "postId": "674b91222d9a1e0012ab3450",
    "type": "like",
    "reacted": true,
    "action": "added",
    "totalReactions": 5
  }
}
```

---

### 3.7 Reportes de Contenido (`/api/reports`)

#### `POST /api/reports`
- **Acceso:** Autenticado
- **Body JSON:**
```json
{
  "targetType": "post",
  "targetId": "674b91222d9a1e0012ab3450",
  "reason": "Contenido spam o engañoso en la publicación."
}
```
- **Respuestas:** `201`, `400`, `401`, `404` (elemento objetivo no existe), `409` (reporte pendiente duplicado del mismo usuario).

---

### 3.8 Panel de Administración (`/api/admin`)

> **Todos los endpoints bajo `/api/admin/*` exigen autenticación JWT y rol `admin`** (`401` si no está autenticado, `403` si el rol no es `admin`).

#### `GET /api/admin/metrics`
- **Propósito (3.3):** Métricas globales de usuarios (por estado y rol), blogs, publicaciones, categorías, comentarios, reacciones y reportes.

#### `GET /api/admin/users`
- **Query params:** `page`, `limit`, `role` (`reader`, `author`, `admin`), `status` (`active`, `inactive`, `suspended`), `q` (nombre, username o email).
- **Respuesta `200`:** Lista paginada de usuarios (nunca incluye `passwordHash`).

#### `PATCH /api/admin/users/:id/status`
- **Propósito (3.3 y RF-17):** Activar, desactivar o suspender cuentas y/o actualizar su rol sin romper referencias. Impide que un administrador desactive o degrade su propia cuenta.
- **Body JSON:**
```json
{
  "status": "suspended",
  "role": "author"
}
```

#### `GET /api/admin/blogs` y `PATCH /api/admin/blogs/:id/status`
- **Propósito:** Consultar todos los blogs y cambiar su `status` (`active`, `inactive`, `archived`, `suspended`).

#### `GET /api/admin/posts` y `PATCH /api/admin/posts/:id/status`
- **Propósito:** Consultar todas las publicaciones y moderar su estado (`published`, `draft`, `archived`, `hidden`).
- **Body JSON en `PATCH`:**
```json
{
  "status": "hidden"
}
```

#### `GET /api/admin/comments` y `PATCH /api/admin/comments/:id/status`
- **Propósito:** Consultar y moderar comentarios globalmente (`visible`, `hidden`, `pending`, `deleted`).

#### `CRUD /api/admin/categories`
- **`GET /api/admin/categories`** — Listar categorías globales (`status`, `q`, `page`, `limit`).
- **`POST /api/admin/categories`** — Crear categoría (`201`; `409` si ya existe):
  ```json
  {
    "name": "Arquitectura de Software",
    "description": "Patrones de diseño, microservicios y sistemas distribuidos."
  }
  ```
- **`PUT /api/admin/categories/:id`** — Actualizar nombre, slug, descripción o `status` (`active` / `inactive`).
- **`DELETE /api/admin/categories/:id`** — Desactivar categoría lógicamente (`status: 'inactive'`) informando `referencedPostsCount`.

#### `GET /api/admin/reports` y `PATCH /api/admin/reports/:id`
- **Propósito:** Consultar reportes (`status`, `targetType`) y registrar resolución:
```json
{
  "status": "resolved",
  "resolutionNote": "Se ocultó la publicación infractora tras revisión."
}
```
