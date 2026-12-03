# Matriz de pruebas

Las pruebas automatizadas se ejecutan con `npm test`. No requieren MongoDB y no escriben datos de prueba en una base.

| # | Caso automatizado | Resultado esperado |
|---|---|---|
| 1 | Hash scrypt correcto e incorrecto | Acepta la contraseña correcta y rechaza otra |
| 2 | Emisión, validación y revocación de JWT | Verifica el payload y rechaza el token revocado |
| 3 | Sanitización de contenido | Elimina scripts, eventos inline y protocolos peligrosos |
| 4 | Normalización de slugs, categorías y etiquetas | Produce valores normalizados y etiquetas únicas |
| 5 | Validadores de correo, usuario, contraseña e imagen | Acepta entradas válidas y rechaza SVG |
| 6 | Requisitos mínimos de publicación | Rechaza título/contenido demasiado cortos |
| 7 | Página de inicio y CSS servidos por Express | `GET /` y `GET /styles.css` responden 200 |
| 8 | Endpoint de salud y cabeceras | Responde 200, incluye cabeceras de seguridad y oculta `X-Powered-By` |
| 9 | Perfil y administración sin token | Responden 401 |
| 10 | Autor intenta acceder a administración | Responde 403 |
| 11 | Usuario suspendido intenta autenticarse | Responde 403 |
| 12 | JSON malformado y ruta inexistente | Responden 400 y 404 sin exponer stack trace |

La suite no sustituye pruebas de integración de CRUD contra MongoDB ni una revisión visual de cada pantalla.
