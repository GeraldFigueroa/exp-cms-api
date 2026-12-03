const assert = require('assert');
const mongoose = require('mongoose');

const nombreBasePrueba = `exp_cms_acceptance_${process.pid}_${Date.now()}`;
process.env.MONGO_URI = `mongodb://127.0.0.1:27017/${nombreBasePrueba}`;
process.env.JWT_SECRET = 'acceptance_test_jwt_secret_2026_only';
process.env.NODE_ENV = 'test';
process.env.REQUIRE_API_KEY = 'false';

const app = require('../index');
const User = require('../models/User');
const Post = require('../models/Post');
const Blog = require('../models/Blog');
const Comment = require('../models/Comment');
const Category = require('../models/Category');
const Report = require('../models/Report');
const Reaction = require('../models/Reaction');
const { generarHashPassword } = require('../utils/security');

let server;
let conexionAbierta = false;
let baseUrl;

async function solicitar(path, { method = 'GET', token, body } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
        },
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const raw = await response.text();
    let json;
    try {
        json = JSON.parse(raw);
    } catch {
        json = null;
    }
    return { status: response.status, json, raw };
}

function esperarEstado(resultado, estado, etiqueta) {
    assert.strictEqual(resultado.status, estado, `${etiqueta}: ${resultado.raw}`);
    return resultado.json;
}

async function registrar({ name, username, email, password, role }) {
    const resultado = await solicitar('/api/auth/register', {
        method: 'POST',
        body: { name, username, email, password, role }
    });
    esperarEstado(resultado, 201, `registro ${username}`);
    return resultado.json.data;
}

async function iniciarSesion(email, password) {
    const resultado = await solicitar('/api/auth/login', {
        method: 'POST',
        body: { email, password }
    });
    esperarEstado(resultado, 200, `login ${email}`);
    return resultado.json.data;
}

async function crearBlog(token, name, slug) {
    const resultado = await solicitar('/api/blogs', {
        method: 'POST',
        token,
        body: {
            name,
            slug,
            description: `Blog de aceptación ${name}.`,
            logoUrl: 'https://example.test/logo.png',
            coverUrl: 'https://example.test/cover.jpg'
        }
    });
    esperarEstado(resultado, 201, `crear blog ${slug}`);
    return resultado.json.data;
}

async function crearPublicacion(token, blogId, categoryId, title, slug, status = 'draft') {
    const resultado = await solicitar('/api/posts', {
        method: 'POST',
        token,
        body: {
            blogId,
            categoryId,
            title,
            slug,
            excerpt: `Resumen de ${title}.`,
            content: `<p>Contenido suficientemente extenso para las pruebas de aceptación del CMS ${title}.</p>`,
            coverUrl: 'https://example.test/post-cover.webp',
            tags: ['aceptacion', 'CMS']
        }
    });
    esperarEstado(resultado, 201, `crear artículo ${slug}`);
    const post = resultado.json.data;
    if (status === 'published') {
        const publish = await solicitar(`/api/posts/${post._id}/publish`, {
            method: 'PATCH',
            token,
            body: { publish: true }
        });
        esperarEstado(publish, 200, `publicar artículo ${slug}`);
        return publish.json.data;
    }
    return post;
}

async function ejecutarAceptacion() {
    await mongoose.connect(process.env.MONGO_URI);
    conexionAbierta = true;
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const claveAdmin = 'AdminAcceptance2026';
    const adminCreado = await User.create({
        name: 'Admin Acceptance',
        username: 'admin-acceptance',
        email: 'admin-acceptance@example.test',
        passwordHash: await generarHashPassword(claveAdmin),
        role: 'admin',
        status: 'active'
    });
    const admin = await iniciarSesion(adminCreado.email, claveAdmin);

    const sufijo = Date.now().toString();
    const claveAutor = 'AuthorAcceptance2026';
    const claveOtroAutor = 'OtherAuthorAcceptance2026';
    const claveLector = 'ReaderAcceptance2026';
    const autor = await registrar({
        name: 'Author Acceptance',
        username: `author-${sufijo}`,
        email: `author-${sufijo}@example.test`,
        password: claveAutor
    });
    const otroAutor = await registrar({
        name: 'Second Author',
        username: `second-${sufijo}`,
        email: `second-${sufijo}@example.test`,
        password: claveOtroAutor
    });
    const lector = await registrar({
        name: 'Reader Acceptance',
        username: `reader-${sufijo}`,
        email: `reader-${sufijo}@example.test`,
        password: claveLector,
        role: 'reader'
    });
    const tokenAutor = autor.token;
    const tokenOtroAutor = otroAutor.token;
    const tokenLector = lector.token;
    const autorId = autor.user._id;
    const lectorId = lector.user._id;

    const primera = await solicitar('/api/auth/register', {
        method: 'POST',
        body: {
            name: 'Duplicate Email',
            username: `duplicate-${sufijo}`,
            email: autor.user.email,
            password: claveAutor
        }
    });
    esperarEstado(primera, 409, 'correo duplicado');
    const segundo = await solicitar('/api/auth/register', {
        method: 'POST',
        body: {
            name: 'Duplicate Username',
            username: autor.user.username,
            email: `duplicate-${sufijo}@example.test`,
            password: claveAutor
        }
    });
    esperarEstado(segundo, 409, 'username duplicado');
    console.log('PASS registro y unicidad de correo/username');

    esperarEstado(await solicitar('/api/auth/me'), 401, 'perfil sin token');
    esperarEstado(await solicitar('/api/admin/users', { token: tokenAutor }), 403, 'autor contra admin');
    esperarEstado(await solicitar('/api/admin/users', { token: tokenLector }), 403, 'lector contra admin');
    esperarEstado(await solicitar('/api/me/dashboard', { token: tokenLector }), 403, 'lector contra dashboard');
    const listadoAdmin = await solicitar('/api/admin/users', { token: admin.token });
    esperarEstado(listadoAdmin, 200, 'admin lista usuarios');
    assert.ok(listadoAdmin.json.data.every((user) => !Object.hasOwn(user, 'passwordHash')));
    const autogestion = await solicitar(`/api/admin/users/${admin.user._id}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { role: 'author' }
    });
    esperarEstado(autogestion, 400, 'admin no puede degradar su propia cuenta');
    console.log('PASS autenticación, permisos por rol y protección del administrador');

    const blog = await crearBlog(tokenAutor, 'Acceptance Author Blog', `author-blog-${sufijo}`);
    const blogOtroAutor = await crearBlog(tokenOtroAutor, 'Second Author Blog', `second-blog-${sufijo}`);
    const categoriaResultado = await solicitar('/api/admin/categories', {
        method: 'POST',
        token: admin.token,
        body: { name: `Acceptance Category ${sufijo}`, description: 'Categoría para pruebas integrales.' }
    });
    esperarEstado(categoriaResultado, 201, 'crear categoría');
    const categoria = categoriaResultado.json.data;
    const articuloPublicado = await crearPublicacion(
        tokenAutor, blog._id, categoria._id, 'Artículo público de aceptación',
        `public-post-${sufijo}`, 'published'
    );
    const borrador = await crearPublicacion(
        tokenAutor, blog._id, categoria._id, 'Borrador de aceptación',
        `draft-post-${sufijo}`
    );
    const articuloAjeno = await crearPublicacion(
        tokenOtroAutor, blogOtroAutor._id, categoria._id, 'Artículo de otro autor',
        `other-post-${sufijo}`, 'published'
    );

    const dashboard = await solicitar('/api/me/dashboard', { token: tokenAutor });
    esperarEstado(dashboard, 200, 'dashboard de autor');
    assert.strictEqual(dashboard.json.data.summary.posts.published, 1);
    assert.strictEqual(dashboard.json.data.summary.posts.draft, 1);
    assert.strictEqual(dashboard.json.data.summary.blogsCount, 1);
    assert.ok(dashboard.json.data.quickActions.length > 0);
    console.log('PASS dashboard de autor con conteos y accesos rápidos');

    esperarEstado(await solicitar(`/api/me/posts/${articuloAjeno._id}`, { token: tokenAutor }), 403, 'lectura de artículo ajeno');
    esperarEstado(await solicitar(`/api/posts/${articuloAjeno._id}`, {
        method: 'PUT',
        token: tokenAutor,
        body: { title: 'Edición no permitida' }
    }), 403, 'edición de artículo ajeno');
    esperarEstado(await solicitar('/api/blogs', {
        method: 'POST',
        token: tokenLector,
        body: { name: 'Reader Blog', slug: `reader-blog-${sufijo}` }
    }), 403, 'lector no crea blogs');
    console.log('PASS propiedad de artículos y acciones no autorizadas');

    const comentar = await solicitar(`/api/posts/${articuloPublicado._id}/comments`, {
        method: 'POST',
        token: tokenLector,
        body: { body: 'Comentario para el dashboard y moderación.' }
    });
    esperarEstado(comentar, 201, 'lector comenta');
    const comentarioId = comentar.json.data._id;
    const reaccion = await solicitar(`/api/posts/${articuloPublicado._id}/reactions`, {
        method: 'POST',
        token: tokenLector,
        body: { type: 'like' }
    });
    esperarEstado(reaccion, 200, 'lector reacciona');
    const dashboardActualizado = await solicitar('/api/me/dashboard', { token: tokenAutor });
    assert.strictEqual(dashboardActualizado.json.data.summary.comments.total, 1);
    assert.strictEqual(dashboardActualizado.json.data.summary.reactions.totalLikes, 1);
    console.log('PASS métricas de comentarios y reacciones del dashboard');

    const categoriaRenombrada = await solicitar(`/api/admin/categories/${categoria._id}`, {
        method: 'PUT',
        token: admin.token,
        body: { name: `Renamed Category ${sufijo}` }
    });
    esperarEstado(categoriaRenombrada, 200, 'editar categoría');
    const categoriaDesactivada = await solicitar(`/api/admin/categories/${categoria._id}`, {
        method: 'DELETE',
        token: admin.token
    });
    esperarEstado(categoriaDesactivada, 200, 'desactivar categoría');
    assert.strictEqual(categoriaDesactivada.json.data.referencedPostsCount, 3);
    const postConCategoria = await Post.findById(articuloPublicado._id);
    assert.strictEqual(String(postConCategoria.categoryId), String(categoria._id));
    esperarEstado(await solicitar(`/api/categories/${categoria.slug}`), 404, 'categoría desactivada no pública');
    console.log('PASS CRUD lógico de categorías y referencias conservadas');

    const estadoComentario = await solicitar(`/api/admin/comments/${comentarioId}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'hidden' }
    });
    esperarEstado(estadoComentario, 200, 'moderación administrativa de comentario');
    const comentariosPublicos = await solicitar(`/api/posts/${articuloPublicado._id}/comments`);
    assert.ok(!comentariosPublicos.json.data.some((comment) => comment._id === comentarioId));
    esperarEstado(await solicitar(`/api/admin/comments/${comentarioId}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'visible' }
    }), 200, 'restaurar comentario visible');

    esperarEstado(await solicitar(`/api/admin/posts/${articuloPublicado._id}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'hidden' }
    }), 200, 'moderar publicación');
    esperarEstado(await solicitar(`/api/posts/${articuloPublicado.slug}`), 404, 'publicación oculta no pública');
    esperarEstado(await solicitar(`/api/admin/posts/${articuloPublicado._id}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'published' }
    }), 200, 'restaurar publicación');
    console.log('PASS moderación administrativa de publicaciones y comentarios');

    const reporte = await solicitar('/api/reports', {
        method: 'POST',
        token: tokenLector,
        body: { targetType: 'post', targetId: articuloPublicado._id, reason: 'Reporte para probar moderación.' }
    });
    esperarEstado(reporte, 201, 'crear reporte');
    const reporteId = reporte.json.data._id;
    const reporteResuelto = await solicitar(`/api/admin/reports/${reporteId}`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'resolved', resolutionNote: 'Revisado en prueba de aceptación.' }
    });
    esperarEstado(reporteResuelto, 200, 'resolver reporte');
    assert.strictEqual(String(reporteResuelto.json.data.resolvedBy), String(admin.user._id));
    console.log('PASS reporte y resolución administrativa');

    await esperarEstado(await solicitar(`/api/admin/users/${autorId}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'inactive' }
    }), 200, 'desactivar autor');
    esperarEstado(await solicitar(`/api/users/${autor.user.username}`), 404, 'perfil del autor inactivo');
    esperarEstado(await solicitar(`/api/posts/${articuloPublicado.slug}`), 404, 'artículo del autor inactivo');
    const postTrasDesactivarAutor = await Post.findById(articuloPublicado._id);
    const blogTrasDesactivarAutor = await Blog.findById(blog._id);
    assert.strictEqual(String(postTrasDesactivarAutor.authorId), String(autorId));
    assert.strictEqual(String(postTrasDesactivarAutor.blogId), String(blog._id));
    assert.strictEqual(String(blogTrasDesactivarAutor.ownerId), String(autorId));
    await esperarEstado(await solicitar(`/api/admin/users/${autorId}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'active' }
    }), 200, 'reactivar autor');
    console.log('PASS desactivación de usuario sin borrar referencias');

    await esperarEstado(await solicitar(`/api/admin/blogs/${blog._id}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'inactive' }
    }), 200, 'desactivar blog');
    esperarEstado(await solicitar(`/api/blogs/${blog.slug}`), 404, 'blog inactivo no público');
    const postTrasDesactivarBlog = await Post.findById(articuloPublicado._id);
    assert.strictEqual(String(postTrasDesactivarBlog.blogId), String(blog._id));
    await esperarEstado(await solicitar(`/api/admin/blogs/${blog._id}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'active' }
    }), 200, 'reactivar blog');
    console.log('PASS desactivación de blog sin romper referencias');

    const userActualizado = await solicitar(`/api/admin/users/${lectorId}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { role: 'author' }
    });
    esperarEstado(userActualizado, 200, 'cambiar rol');
    assert.strictEqual(userActualizado.json.data.role, 'author');
    const blogsAdmin = await solicitar('/api/admin/blogs', { token: admin.token });
    const postsAdmin = await solicitar('/api/admin/posts', { token: admin.token });
    const commentsAdmin = await solicitar('/api/admin/comments', { token: admin.token });
    const reportsAdmin = await solicitar('/api/admin/reports', { token: admin.token });
    const metricasAdmin = await solicitar('/api/admin/metrics', { token: admin.token });
    esperarEstado(blogsAdmin, 200, 'listar blogs admin');
    esperarEstado(postsAdmin, 200, 'listar posts admin');
    esperarEstado(commentsAdmin, 200, 'listar comentarios admin');
    esperarEstado(reportsAdmin, 200, 'listar reportes admin');
    esperarEstado(metricasAdmin, 200, 'métricas admin');
    assert.ok(metricasAdmin.json.data.users.byStatus.total >= 4);
    console.log('PASS gestión administrativa, roles y métricas globales');

    const postArchivado = await solicitar(`/api/posts/${borrador._id}`, {
        method: 'DELETE',
        token: tokenAutor
    });
    esperarEstado(postArchivado, 200, 'archivar borrador propio');
    esperarEstado(await solicitar(`/api/posts/${borrador.slug}`), 404, 'artículo archivado no público');
    const final = await solicitar('/api/health');
    esperarEstado(final, 200, 'salud del servicio');
    console.log('PASS archivo lógico y cierre de escenarios de aceptación');

    const tokenRevocado = autor.token;
    esperarEstado(await solicitar('/api/auth/me', { token: tokenRevocado }), 200, 'sesión activa');
    esperarEstado(await solicitar('/api/auth/logout', { method: 'POST', token: tokenRevocado }), 200, 'cerrar sesión');
    esperarEstado(await solicitar('/api/auth/me', { token: tokenRevocado }), 401, 'token revocado');
    console.log('PASS sesión, perfil, logout y revocación');
    console.log('Pruebas de aceptación de API completadas correctamente en MongoDB aislado.');
}

ejecutarAceptacion()
    .catch((error) => {
        console.error('Falló la prueba de aceptación:', error.stack || error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        if (conexionAbierta) {
            await mongoose.connection.dropDatabase();
            await mongoose.disconnect();
        }
    });
