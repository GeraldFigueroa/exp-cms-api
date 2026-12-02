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

## Requisitos funcionales cubiertos

RF-01 a RF-20 están cubiertos por registro, login, perfil, blog, publicaciones públicas y privadas, flujo editorial, búsqueda, comentarios, reacciones, administración y autorización.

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
