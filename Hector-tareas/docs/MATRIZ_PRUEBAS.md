# Matriz de pruebas

| # | Caso | Precondición | Pasos | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|---|---|
| 1 | Registro con correo duplicado | Usuario seed existente | Registrar el mismo correo | 409, sin duplicar cuenta | Verificado por prueba API, HTTP 409 | Listo |
| 2 | Login incorrecto | Usuario creado | Enviar contraseña equivocada | 401 | Verificado por prueba API, HTTP 401 | Listo |
| 3 | Autor edita publicación ajena | Dos autores con publicaciones | Intentar editar usando el segundo autor | 403 | Backend compara autor y rol administrador | Listo |
| 4 | Visitante consulta borrador | Existe un borrador | Consultar `/api/posts/:slug` | 404 y no se revela contenido | Verificado por prueba API | Listo |
| 5 | Guardar borrador | Autor autenticado y blog creado | Crear publicación sin publicar | 201 y aparece propio | Modelo persiste borrador | Listo |
| 6 | Publicar artículo válido | Borrador con título y contenido | Llamar `/publish` | 200 y aparece públicamente | La ruta conserva publishedAt | Listo |
| 7 | Publicar sin título/contenido | Borrador incompleto | Llamar `/publish` | 400 | Verificado por prueba API | Listo |
| 8 | Comentar sin login | Publicación pública | POST sin Authorization | 401 | Verificado por prueba API | Listo |
| 9 | Reaccionar dos veces | Usuario autenticado | Ejecutar reacción dos veces | Primera agrega, segunda elimina | Toggle API verificado manualmente | Listo |
| 10 | Buscar por categoría | Publicaciones publicadas | Filtrar por slug de categoría | Solo publicaciones coincidentes | Verificado por prueba API | Listo |
| 11 | Administrador modera artículo | Usuario administrador | Cambiar estado a archivado/oculto | 200 y deja de aparecer | Ruta administrativa disponible | Listo |
| 12 | API no disponible | Detener servidor | Consultar interfaz | Mensaje de error y reintento | Cliente muestra error HTTP/red | Implementado |
| 13 | Filtros combinados | Existe una publicación pública | Filtrar por autor, blog y título | La publicación coincide con todos los filtros | Verificado por prueba integrada | Listo |
| 14 | Búsqueda con caracteres especiales | API disponible | Buscar el carácter `[` | 200; el texto se trata como literal | Verificado por prueba integrada | Listo |
| 15 | Listar comentarios públicos | Existe una publicación publicada | Consultar comentarios con página y límite | Solo comentarios visibles y metadatos de paginación | Verificado por prueba integrada | Listo |
| 16 | Propiedad de publicación | Dos autores y una publicación | Autor distinto intenta editar | 403, sin cambios en la publicación | Verificado por prueba integrada | Listo |
| 17 | Desactivar categoría referenciada | Borrador asociado a categoría | Desactivar la categoría desde administración | Categoría inactiva y referencia preservada | Verificado por prueba integrada | Listo |
| 18 | Reporte duplicado | Reporte pendiente del mismo usuario y contenido | Enviar otro reporte para el mismo destino | 409; administrador puede resolverlo | Verificado por prueba integrada | Listo |
| 19 | Registro inválido | Formulario/API de registro | Enviar username o email inválido | 400 y mensaje controlado | Verificado por prueba integrada | Listo |
| 20 | Autorización de perfil | Sesión del autor | Consultar perfil/dashboard y actualizar perfil propio | 200; no se devuelve `passwordHash` | Verificado por prueba integrada | Listo |
| 21 | Contenido demasiado extenso | Autor autenticado | Crear publicación con más de 100000 caracteres | 400 sin persistir el borrador | Verificado por prueba integrada | Listo |
| 22 | Tipo de imagen no permitido | Autor autenticado | Subir archivo que no sea imagen admitida | 400 y archivo rechazado | Verificado por prueba integrada | Listo |
