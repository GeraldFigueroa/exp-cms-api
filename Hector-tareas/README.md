# CMS Blogs Multiusuario — Entrega de Héctor

Carpeta autónoma con el backend, API pública, frontend y documentación integrados. Los módulos duplicados entre las entregas del equipo se consolidaron; se conservaron los comportamientos compatibles y se adaptaron las funciones adicionales de reportes. Los originales fuera de esta carpeta no se modificaron.

## Requisitos

- Node.js 18 o posterior.
- MongoDB local o una URI de MongoDB de desarrollo.
- Conexión a Internet para cargar Bootstrap desde CDN.

## Instalación y ejecución

Desde PowerShell, dentro de `Hector-tareas`:

```powershell
Copy-Item .env.example .env
```

Edita `.env`: configura `MONGODB_URI` y reemplaza `JWT_SECRET` por un valor aleatorio y privado. Después:

```powershell
npm install
npm start
```

Abre `http://localhost:3000`. Para ejecutar la suite integrada, deja el servidor corriendo y ejecuta en otra terminal:

```powershell
npm test
```

Las pruebas usan MongoDB y datos de prueba existentes. Para una base de datos de desarrollo vacía, `npm run seed` crea los usuarios, blogs, categorías y publicaciones iniciales. **El seed elimina primero los datos actuales de esa base del CMS**; confirma que `MONGODB_URI` apunte a una base local/de prueba antes de usarlo.

## Cuentas de prueba

Después de ejecutar el seed:

- Administrador: `admin@cms.local` / `Prueba123!`
- Autor: `hector@cms.local` / `Prueba123!`

No uses estas credenciales en producción.

## Actividades asignadas a Héctor

La evidencia por número se encuentra en [`docs/TAREAS_HECTOR.md`](docs/TAREAS_HECTOR.md). Incluye los diagramas y justificaciones de arquitectura/modelo, validaciones y manejo de errores, autenticación, permisos por rol/propiedad, administración, perfil, seguridad, formularios accesibles, panel administrativo, cierre de sesión y manual.

## Estructura

- `backend/src/models`: modelos e índices Mongoose.
- `backend/src/middleware`: autenticación, autorización y errores HTTP.
- `backend/src/routes`: endpoints de autenticación, perfil, administración, blogs, publicaciones, interacciones, reportes y carga de imágenes.
- `frontend`: páginas públicas, autor, administración y cliente API.
- `docs`: arquitectura y modelo, API, manual, matriz de pruebas, Postman y entregables del equipo.

## Seguridad y Git

- `.env` y `node_modules` están excluidos por `.gitignore`; no los agregues al commit.
- Las contraseñas se guardan con bcrypt; los endpoints requieren JWT cuando corresponde.
- Las imágenes admitidas son JPG, PNG y WEBP, con límite de 2 MB.
- La desactivación de categorías conserva las referencias desde publicaciones.
- Errores internos no devuelven trazas al cliente.

La carpeta está lista para agregarse a un repositorio con `git add Hector-tareas`; no se creó ningún commit.
