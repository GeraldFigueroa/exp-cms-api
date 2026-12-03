# Referencia de la API

La especificación canónica de la API activa se mantiene en [API_DOCUMENTATION.md](./API_DOCUMENTATION.md), que corresponde a la implementación ejecutada por `npm start`.

Los roles disponibles son `reader`, `author` y `admin`; los estados de publicación son `draft`, `published`, `archived` y `hidden`. Las rutas de perfil propio usan `/api/auth/me`, las de edición del autor usan `/api/me/*`, y las rutas administrativas requieren el rol `admin`.
