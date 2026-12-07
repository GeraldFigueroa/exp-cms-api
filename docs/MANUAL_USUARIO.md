# Manual breve

## Visitante

1. Abrir `http://localhost:3000`.
2. Buscar publicaciones por título, autor, categoría o etiqueta.
3. Abrir una publicación desde su tarjeta.
4. Leer comentarios; inicia sesión para comentar, reaccionar o reportar contenido.

## Autor

1. Registrarse o iniciar sesión.
2. Configurar un blog desde **Configurar blog** antes de crear publicaciones.
3. Crear una publicación desde **Crear publicación**.
4. Guardar como borrador o publicar.
5. Revisar, editar o archivar publicaciones desde **Mis publicaciones**.
6. Actualizar el perfil desde **Perfil**.

## Administrador

1. Iniciar sesión con una cuenta con rol `admin`.
2. Abrir **Administración**.
3. Consultar métricas, usuarios, blogs y categorías.
4. Crear, editar y activar o desactivar categorías; desactivar conserva sus referencias en artículos.
5. Cambiar estados de usuarios, blogs, publicaciones o comentarios y revisar reportes de contenido.

## Datos de prueba

Ejecuta `npm run seed` en una base local/de prueba para crear las cuentas:

- Administrador: `admin@cms.unah.edu.hn` / `Admin2026secure`
- Autor: `autor@cms.unah.edu.hn` / `Autor2026secure`
- Autora: `ana@cms.unah.edu.hn` / `AutoraDos2026secure`
- Autor: `carlos@cms.unah.edu.hn` / `AutorTres2026secure`

Se pueden configurar con las variables `SEED_*` documentadas en `.env.example`. Si las cuentas ya existen, el seed no cambia sus contraseñas. No uses las credenciales de demostración en producción.
