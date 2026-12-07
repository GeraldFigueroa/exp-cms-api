# EXP-CMS-API — Sistema de Gestión de Blogs y Publicaciones

![Versión](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Licencia](https://img.shields.io/badge/licencia-MIT-green.svg)
![Estado](https://img.shields.io/badge/estado-activo-brightgreen.svg)

Aplicación **Blog CMS Multiusuario** con API REST e interfaz web servida desde Express, desarrollada en **Node.js**, **Express** y **MongoDB (Mongoose)** con arquitectura en capas (`routes` -> `controllers` -> `services` -> `models`).

---

## 📋 Tabla de Contenidos

- [Características](#-características)
- [Arquitectura del Proyecto](#-arquitectura-del-proyecto)
- [Instalación y Ejecución](#-instalación-y-ejecución)
- [Interfaz web](#-interfaz-web)
- [Resumen de Endpoints](#-resumen-de-endpoints)
- [Seguridad y Calidad](#-seguridad-y-calidad)
- [Tecnologías Utilizadas](#-tecnologías-utilizadas)
- [Información Académica](#-información-académica)

---

## ✨ Características

- **Roles y Permisos (RBAC):** Visitante público, Lector (`reader`), Autor (`author`) y Administrador (`admin`), con comprobación estricta de rol y propiedad en servidor (RF-18).
- **Gestión Completa de Blogs y Artículos:** Creación de blogs con `slug` único y tema personalizable, borradores editables, validación de contenido mínimo al publicar, preservación inmutable de la fecha original `publishedAt` y borrado lógico (`archived`).
- **Exploración y Búsqueda Pública:** Paginación, ordenamiento cronológico y filtrado combinado por título, autor, categoría, blog y etiquetas normalizadas.
- **Interacción y Moderación:** Comentarios, reacciones idempotentes ("me gusta" sin duplicados), sistema de reportes y moderación tanto para autores propietarios como para administradores.
- **Ocultamiento Seguro en Cascada:** Desactivar cuentas o blogs oculta automáticamente su contenido público sin romper claves foráneas ni referencias históricas.
- **Respuestas Estandarizadas para UI (RF-19):** Indicadores explícitos de estado (`success`, `empty`, `error`) y metadatos de paginación.

---

## 🗂️ Arquitectura del Proyecto

```text
exp-cms-api/
├── config/
│   └── database.js                 # Conexión a MongoDB con Mongoose
├── controllers/                    # Manejo de peticiones/respuestas HTTP y códigos de estado
│   ├── admin.controller.js
│   ├── auth.controller.js
│   ├── blog.controller.js
│   ├── category.controller.js
│   ├── health.controller.js
│   ├── interaction.controller.js
│   ├── me.controller.js
│   └── post.controller.js
├── docs/
│   └── API_DOCUMENTATION.md        # Referencia detallada de endpoints, ejemplos y códigos HTTP
├── middlewares/                    # Autenticación JWT, roles, seguridad HTTP y errores
│   ├── auth.middleware.js
│   ├── error.middleware.js
│   └── security.middleware.js
├── models/                         # Esquemas e índices Mongoose
│   ├── Blog.js
│   ├── Category.js
│   ├── Comment.js
│   ├── Post.js
│   ├── Reaction.js
│   ├── Report.js
│   └── User.js
├── routes/                         # Definición de rutas Express por dominio
├── scripts/
│   └── seed.js                     # Datos de demostración idempotentes: autores, blogs y contenido
├── services/                       # Lógica y reglas críticas de negocio
├── frontend/                       # Interfaz estática servida desde el mismo origen
├── tests/
│   └── api.verify.js               # Suite automatizada de verificación funcional y de seguridad
├── utils/                          # Hashing scrypt, JWT, sanitización XSS, slugs y validadores
├── docker-compose.yml
├── Dockerfile
├── .env.example
└── index.js                        # Punto de entrada de la aplicación
```

---

## 🚀 Instalación y Ejecución

### Opción 1: Ejecución Local

1. Instalar dependencias:
   ```bash
   npm ci
   ```
2. Configurar variables de entorno copiando `.env.example` a `.env`:
   ```bash
   Copy-Item .env.example .env
   ```
   Configura `MONGO_URI` y reemplaza `JWT_SECRET` por un secreto privado de al menos 16 caracteres.
3. *(Opcional)* Cargar datos de demostración en la base indicada por `MONGO_URI`:
   ```bash
   npm run seed
   ```
   El seed es idempotente: conserva los datos existentes y agrega/verifica categorías, tres autores, tres blogs, artículos publicados y borradores, comentarios y una reacción. Úsalo solo en una base local o de desarrollo.
4. Ejecutar el servidor:
   ```bash
   # Desarrollo con recarga automática
   npm run dev

   # Producción
   npm start
   ```
5. Ejecutar pruebas de verificación:
   ```bash
   npm test
   npm run test:acceptance
   ```
   `npm test` no requiere MongoDB. `npm run test:acceptance` requiere MongoDB local en `127.0.0.1:27017`, crea una base temporal con prefijo `exp_cms_acceptance_` y la elimina al finalizar.

### Opción 2: Docker Compose

```bash
docker compose up --build -d
```

### Interfaz web

`npm start` sirve la interfaz y la API desde el mismo origen. Abre `http://localhost:3000` para explorar publicaciones, o visita `/login.html` y `/register.html` para autenticarte. El panel del autor, el editor, el perfil y la administración requieren iniciar sesión.

Después de ejecutar el seed, las cuentas de prueba son:

- Administrador: `admin@cms.unah.edu.hn` / `Admin2026secure`
- Autor: `autor@cms.unah.edu.hn` / `Autor2026secure`
- Autora: `ana@cms.unah.edu.hn` / `AutoraDos2026secure`
- Autor: `carlos@cms.unah.edu.hn` / `AutorTres2026secure`

Puedes cambiar las credenciales mediante las variables `SEED_*` documentadas en `.env.example` antes de ejecutar el seed. Si una cuenta ya existe, el seed no cambia su contraseña. Estas credenciales son solo para desarrollo; reemplázalas antes de usar datos compartidos y nunca las uses en producción.

---

## 🔗 Resumen de Endpoints

> Consulta la especificación completa con parámetros, permisos, ejemplos `Request`/`Response` y códigos `200`, `201`, `400`, `401`, `403`, `404`, `409`, `429` y `500` en **[docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)**.

| Método y Ruta | Acceso | Propósito |
| :--- | :--- | :--- |
| `POST /api/auth/register` | Público | Registrar nuevo usuario (`email` y `username` únicos). |
| `POST /api/auth/login` | Público | Iniciar sesión y obtener token JWT. |
| `POST /api/auth/logout` | Autenticado | Cerrar sesión y revocar token activo. |
| `GET /api/auth/me` | Autenticado | Consultar usuario actual y sus blogs. |
| `PUT /api/auth/me` | Autenticado | Actualizar perfil público o contraseña propia. |
| `GET /api/users/:username` | Público | Consultar perfil público de un autor y sus blogs activos. |
| `GET /api/categories` | Público | Listar categorías globales activas. |
| `GET /api/blogs` | Público | Explorar blogs públicos activos con paginación. |
| `GET /api/blogs/:slug` | Público | Consultar página pública del blog y sus artículos publicados. |
| `POST /api/blogs` | Autor | Crear blog propio con `slug` único. |
| `PUT /api/blogs/:id` | Propietario | Actualizar configuración del blog propio. |
| `DELETE /api/blogs/:id` | Propietario | Archivar blog propio lógicamente. |
| `GET /api/posts` | Público | Explorar y buscar publicaciones publicadas con filtros. |
| `GET /api/posts/:slug` | Público | Detalle público de artículo, métricas y comentarios visibles. |
| `POST /api/posts` | Autor | Crear borrador (o publicar si cumple contenido mínimo). |
| `PUT /api/posts/:id` | Propietario | Editar publicación propia sin perder `publishedAt`. |
| `PATCH /api/posts/:id/publish` | Propietario | Publicar o despublicar artículo propio. |
| `DELETE /api/posts/:id` | Propietario | Archivar lógicamente publicación propia. |
| `GET /api/posts/:id/comments` | Público | Listar comentarios visibles de un artículo. |
| `POST /api/posts/:id/comments` | Autenticado | Comentar en un artículo publicado. |
| `PATCH /api/comments/:id` | Autor / Admin | Moderar estado de un comentario (`visible`, `hidden`, `deleted`). |
| `POST /api/posts/:id/reactions` | Autenticado | Agregar o quitar reacción `"like"` sin duplicados. |
| `POST /api/reports` | Autenticado | Reportar publicación, comentario, blog o usuario. |
| `GET /api/me/dashboard` | Autor | Resumen de publicaciones, borradores, comentarios y métricas. |
| `GET /api/me/posts` | Autor | Listar publicaciones propias filtradas por estado. |
| `GET /api/me/posts/:id` | Autor | Consultar publicación propia por ID para edición. |
| `GET /api/me/comments` | Autor | Listar comentarios recibidos en artículos propios. |
| `GET /api/admin/metrics` | Administrador | Consultar métricas globales de la plataforma. |
| `GET /api/admin/users` | Administrador | Consultar y filtrar usuarios registrados. |
| `PATCH /api/admin/users/:id/status` | Administrador | Activar/suspender cuentas o gestionar roles. |
| `PATCH /api/admin/blogs/:id/status` | Administrador | Moderar estado de blogs sin romper referencias. |
| `PATCH /api/admin/posts/:id/status` | Administrador | Moderar estado de publicaciones. |
| `PATCH /api/admin/comments/:id/status` | Administrador | Moderar comentarios globalmente. |
| `CRUD /api/admin/categories` | Administrador | Crear, listar, editar y desactivar categorías globales. |
| `GET / PATCH /api/admin/reports` | Administrador | Revisar y resolver reportes de moderación. |

---

## 🔒 Seguridad y Calidad

- **Hashing Criptográfico:** Contraseñas derivadas con `crypto.scrypt` + sal aleatoria de 16 bytes y comparación en tiempo constante (`timingSafeEqual`).
- **Ocultamiento de Datos Internos:** Transformaciones automáticas en esquemas Mongoose eliminan `passwordHash` y `__v` de cualquier serialización JSON.
- **Sanitización XSS:** Limpieza de etiquetas ejecutables, atributos `on*` y esquemas `javascript:` en contenido enriquecido; texto plano estricto en títulos, perfiles y comentarios.
- **Validación de Imágenes y Textos:** Restricción de formatos (`JPG`, `PNG`, `WEBP`, `GIF`, `AVIF`, bloqueo de `SVG`) y tamaño máximo configurable (`2 MB`).
- **Manejo Seguro de Errores:** Respuestas controladas sin exponer stack traces ni secretos del entorno.

---

## 🛠️ Tecnologías Utilizadas

- **Lenguaje / Runtime:** Node.js
- **Framework:** Express 5
- **Base de Datos:** MongoDB
- **ORM / ODM:** Mongoose 9
- **Contenedores:** Docker Compose

---

## 🎓 Información Académica

Este proyecto fue desarrollado como parte de los requisitos de evaluación de la siguiente asignatura:

| Campo | Detalle |
| :--- | :--- |
| **Universidad** | Universidad Nacional Autónoma de Honduras (UNAH) |
| **Facultad** | Facultad de Ingeniería en Sistemas |
| **Asignatura** | IS-912 Sistemas Expertos |
| **Sección** | 1901 |
| **Docente** | Ing. Marco Tulio Medina |
| **Período Académico** | III PAC 2026 |
| **Integrantes del Equipo** | • `20171001169` - Gerald Figueroa<br>• `20191900628` - Hector Molina<br>• `20141006527` - Claudio Hernandez |
