# Matriz de pruebas

## Suite automatizada disponible

`npm test` ejecuta `tests/api.verify.js`. No requiere MongoDB ni escribe en la base de datos. **Resultado de esta revisión: pasó**, incluidas las comprobaciones HTTP, de seguridad, límites de contraseña/texto/imagen y la regresión del flujo de publicación.

`npm run test:acceptance` ejecuta `tests/api.acceptance.js` contra una base temporal aislada. El runner comprueba autenticación, permisos, dashboard, operaciones de administración y referencias; elimina esa base al terminar.

También se ejecutó el seed dos veces contra una base MongoDB aislada: las cantidades permanecieron en 4 usuarios, 3 blogs, 6 publicaciones, 6 comentarios y 1 reacción, sin duplicados. Se hizo un smoke test de API sobre esa base aislada; se eliminaron las bases temporales al terminar.

Se probaron en navegador el registro, login válido e inválido, edición del perfil, logout y protección visual de rutas privadas. En una base aislada también se recorrieron las pestañas y acciones administrativas de usuarios, blogs, categorías, publicaciones y comentarios. Se verificaron estados vacíos, error de red con reintento exitoso, navegación por teclado en pestañas y ausencia de desbordamiento horizontal en viewport móvil de 390 px para inicio, registro, perfil, dashboard y administración.

| # | Verificación automatizada | Requisito / evidencia esperada |
|---|---|---|
| 1 | Hash scrypt: contraseña válida e inválida | El hash usa scrypt; acepta la clave correcta y rechaza otra. |
| 2 | Emisión, validación y revocación de JWT | El payload se valida y un token revocado se rechaza. |
| 3 | Sanitización de texto y HTML | Quita scripts, eventos inline y protocolos peligrosos, conserva HTML permitido. |
| 4 | Slugs, categorías y etiquetas | Normaliza acentos/espacios y elimina etiquetas duplicadas. |
| 5 | Validación de correo, username y contraseña | Normaliza credenciales y rechaza entradas inválidas. |
| 6 | Validación de imagen y requisitos de publicación | Rechaza SVG y contenido insuficiente; acepta valores válidos. |
| 7 | Inicio web y hoja de estilos | `GET /` y `GET /styles.css` responden `200` con tipo de contenido correcto. |
| 8 | Endpoint de salud y cabeceras | `GET /api/health` responde `200`, aplica cabeceras y no expone `X-Powered-By`. |
| 9 | Acceso privado sin token | Perfil y administración responden `401`. |
| 10 | Restricción de rol | Un autor que accede a administración recibe `403` (RF-18). |
| 11 | Cuenta suspendida | La cuenta suspendida recibe `403` al intentar usar una ruta protegida. |
| 12 | Errores HTTP | JSON malformado responde `400`, ruta inexistente `404`, sin stack trace. |

## Casos de aceptación requeridos

Los siguientes casos cubren los flujos del proyecto contra MongoDB. El estado queda pendiente hasta ejecutar cada caso en una base aislada y guardar evidencia (salida, captura o registro); la suite anterior por sí sola no los valida.

| # | Escenario y pasos resumidos | Resultado esperado | Estado / evidencia |
|---|---|---|---|
| 1 | Registrar usuario; repetir correo y username en registros distintos. | Primera alta correcta; duplicados rechazados sin crear cuentas extra (RF-01). | Pasó en smoke test API |
| 2 | Iniciar sesión, consultar y actualizar perfil, cerrar sesión e intentar reutilizar el token. | Token válido mientras la sesión está activa; perfil actualizado; token revocado rechazado (RF-02, RF-03). | Pasó en API y navegador |
| 3 | Crear un blog con slug; intentar duplicarlo y consultar su página pública. | Creación y conflicto de slug duplicado; página pública responde (RF-04, RF-20). | Pasó; no se recorrieron todos los campos visuales |
| 4 | Crear borrador, consultarlo como propietario y abrir la URL pública sin autenticación. | Propietario puede leerlo; visitante no puede ver el borrador (RF-07, RF-08, RF-18). | Pasó en smoke test API |
| 5 | Publicar contenido insuficiente, corregirlo, publicar, despublicar y volver a publicar. | Rechazo de contenido insuficiente y preservación de `publishedAt` (RF-09). | Pasó en smoke test API |
| 6 | Crear artículos de varios autores y buscar por texto, categoría, etiqueta y autor; recorrer páginas. | Resultados publicados, filtros correctos, paginación y orden cronológico (RF-12, RF-13). | Parcial: se verificaron búsqueda por texto y paginación |
| 7 | Abrir blog y artículo publicados; comprobar autor, fecha, portada, categoría, etiquetas y comentarios visibles. | Detalle completo; elementos ocultos/borradores no se exponen (RF-05, RF-14). | Parcial: se verificaron rutas públicas y listado; no cada campo |
| 8 | Comentar con usuario autenticado; ocultar y volver a mostrar el comentario como propietario/admin. | Comentario asociado al usuario/artículo; moderación cambia su visibilidad (RF-15). | Pasó en smoke test API |
| 9 | Agregar “me gusta” varias veces y quitarlo. | No hay reacciones duplicadas; la baja elimina la reacción (RF-16). | Pasó: agregar y quitar |
| 10 | Usar las rutas y el panel admin para gestionar usuarios, blogs, categorías, publicaciones y comentarios; consultar métricas y resolver reportes. | Operaciones autorizadas; datos relacionados permanecen íntegros al desactivar (RF-17). | Pasó en API y navegador; reportes verificados por API |
| 11 | Como visitante, lector, autor y administrador, intentar acciones permitidas y prohibidas; revisar propiedad y rutas privadas. | Cada operación aplica autenticación, rol y propiedad; no se modifican recursos ajenos (RF-18). | Pasó en `npm test`, `npm run test:acceptance` y navegador |
| 12 | Revisar pantallas en carga, resultado vacío, éxito y error de red; activar “Reintentar”; revisar tamaño móvil. | Estados legibles y reintento recupera cargas; navegación/interfaz responsive (RF-19). | Pasó en navegador; revisión móvil básica a 390 px |

Para repetir pruebas con datos, configura una base de desarrollo aislada en `MONGO_URI`, ejecuta `npm run seed` y no apuntes el seed a una base con datos reales. Los resultados parciales no certifican los puntos que aún no se probaron.
