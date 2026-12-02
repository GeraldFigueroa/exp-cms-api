# Documentación API

Todas las rutas protegidas usan:

`Authorization: Bearer <token>`

## Autenticación

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| POST | `/api/auth/register` | Público | 201, token y datos |
| POST | `/api/auth/login` | Público | 200, token y datos |
| GET | `/api/auth/me` | Autenticado | 200, usuario actual |

## Perfil y dashboard

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/me/profile` | Autenticado |
| PUT | `/api/me/profile` | Propietario |
| GET | `/api/me/dashboard` | Autenticado |
| GET | `/api/me/comments` | Autor |

## Blogs y publicaciones

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/blogs` | Público |
| GET | `/api/blogs/:slug` | Público |
| POST | `/api/blogs` | Autor |
| PUT | `/api/blogs/:id` | Propietario/admin |
| GET | `/api/posts` | Público; filtros `search`, `q`, `title`, `author`, `blog`, `category`, `tag`, `sort`, `page` y `limit` |
| GET | `/api/posts/:slug` | Público |
| GET | `/api/me/posts` | Autor |
| POST | `/api/posts` | Autor |
| PUT | `/api/posts/:id` | Propietario/admin |
| PATCH | `/api/posts/:id/publish` | Propietario/admin |
| DELETE | `/api/posts/:id` | Propietario/admin |

## Comunidad

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/posts/:id/comments` | Público; paginado |
| POST | `/api/posts/:id/comments` | Autenticado |
| PATCH | `/api/comments/:id/status` | Autor/admin |
| POST | `/api/posts/:id/reactions` | Autenticado |
| POST | `/api/reports` | Autenticado |
| GET | `/api/categories` | Público |

## Administración

Las rutas comienzan con `/api/admin` y exigen rol `administrador`.

- `/users`
- `/users/:id/status`
- `/blogs`
- `/blogs/:id/status`
- `/categories`
- `/categories/:id`
- `/posts/:id/status`
- `/comments/:id/status`
- `GET /reports`
- `PATCH /reports/:id`
- `/metrics`

`DELETE /api/admin/categories/:id` desactiva la categoría y conserva las referencias existentes.
`POST /api/reports` acepta `targetType` (`post`, `comment`, `blog`, `user`), `targetId` y un motivo de 5 a 1000 caracteres. Un usuario no puede mantener dos reportes pendientes para el mismo destino. El administrador puede filtrar reportes con `status` y `targetType`.

## Códigos HTTP

- `200`: operación correcta.
- `201`: recurso creado.
- `400`: datos inválidos.
- `401`: autenticación ausente o credenciales incorrectas.
- `403`: sin permiso.
- `404`: recurso inexistente.
- `409`: duplicado.
- `500`: error interno sin exponer detalles.
