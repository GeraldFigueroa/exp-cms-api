const assert = require('assert');
const http = require('http');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave_prueba_verificacion_cms_2026_segura';

const {
    generarHashPassword,
    verificarPassword,
    generarToken,
    verificarTokenJwt,
    revocarToken
} = require('../utils/security');
const {
    sanitizarTextoPlano,
    sanitizarHtmlEnriquecido
} = require('../utils/sanitize');
const {
    generarSlug,
    normalizarEtiquetas,
    normalizarNombreCategoria
} = require('../utils/slug');
const {
    validarEmail,
    validarUsername,
    validarPassword,
    validarLongitudTexto,
    validarUrlImagen
} = require('../utils/validators');
const { validarRequisitosParaPublicar } = require('../services/post.service');
const postController = require('../controllers/post.controller');
const postService = require('../services/post.service');
const app = require('../index');

const realizarPeticionHttp = (puerto, { method = 'GET', path = '/', headers = {}, body = null }) => {
    return new Promise((resolve, reject) => {
        const datos = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
        const cabeceras = { ...headers };
        if (datos && !cabeceras['Content-Type']) {
            cabeceras['Content-Type'] = 'application/json';
        }
        if (datos) {
            cabeceras['Content-Length'] = Buffer.byteLength(datos);
        }

        const req = http.request(
            {
                hostname: '127.0.0.1',
                port: puerto,
                path,
                method,
                headers: cabeceras
            },
            (res) => {
                let raw = '';
                res.on('data', (chunk) => {
                    raw += chunk;
                });
                res.on('end', () => {
                    let json = null;
                    try {
                        json = JSON.parse(raw);
                    } catch {
                        json = null;
                    }
                    resolve({ statusCode: res.statusCode, headers: res.headers, json, raw });
                });
            }
        );

        req.on('error', reject);
        if (datos) req.write(datos);
        req.end();
    });
};

async function ejecutarVerificaciones() {
    console.log('1. Verificando hash seguro de contraseñas (scrypt)...');
    const hash = await generarHashPassword('ClaveSegura2026');
    assert.ok(hash.startsWith('scrypt$'), 'El hash debe incluir prefijo scrypt');
    assert.strictEqual(await verificarPassword('ClaveSegura2026', hash), true);
    assert.strictEqual(await verificarPassword('ClaveIncorrecta1', hash), false);

    console.log('2. Verificando generación, validación y revocación de JWT...');
    const token = generarToken({ _id: '507f1f77bcf86cd799439011', role: 'author', username: 'gerald' });
    const payload = verificarTokenJwt(token);
    assert.strictEqual(payload.sub, '507f1f77bcf86cd799439011');
    assert.strictEqual(payload.role, 'author');
    revocarToken(payload.jti, payload.exp);
    assert.throws(() => verificarTokenJwt(token), /revocado/i);

    console.log('3. Verificando sanitización contra XSS...');
    const htmlSucio = '<p onclick="alert(1)">Hola <strong>mundo</strong></p><script>steal()</script><a href="javascript:evil()">Link</a>';
    const htmlLimpio = sanitizarHtmlEnriquecido(htmlSucio);
    assert.ok(!htmlLimpio.includes('<script>'), 'No debe permitir etiquetas script');
    assert.ok(!htmlLimpio.includes('onclick'), 'No debe permitir atributos onclick');
    assert.ok(!htmlLimpio.includes('javascript:'), 'No debe permitir URLs javascript:');
    assert.ok(htmlLimpio.includes('<strong>mundo</strong>'), 'Debe conservar HTML seguro');
    assert.strictEqual(sanitizarTextoPlano('<b>Comentario</b> limpio'), 'Comentario limpio');

    console.log('4. Verificando normalización de slugs, categorías y etiquetas...');
    assert.strictEqual(generarSlug('¡Introducción a Sistemas Expertos 2026!'), 'introduccion-a-sistemas-expertos-2026');
    assert.deepStrictEqual(
        normalizarEtiquetas(['NodeJS', 'nodejs', 'Sistemas Expertos', '  sistemas-expertos ']),
        ['nodejs', 'sistemas-expertos']
    );
    assert.strictEqual(normalizarNombreCategoria('  inteligencia   artificial '), 'Inteligencia artificial');

    console.log('5. Verificando validadores de credenciales, imágenes y requisitos de publicación...');
    assert.strictEqual(validarEmail('  Usuario@UNAH.edu.hn '), 'usuario@unah.edu.hn');
    assert.strictEqual(validarUsername('Autor_UNAH-26'), 'autor_unah-26');
    assert.doesNotThrow(() => validarPassword('Segura2026'));
    assert.throws(() => validarPassword('Corta1'), /entre 8 y 128/i);
    assert.throws(() => validarPassword(`${'A'.repeat(128)}1`), /entre 8 y 128/i);
    assert.strictEqual(validarLongitudTexto('a'.repeat(500), { campo: 'bio', min: 1, max: 500 }).length, 500);
    assert.throws(() => validarLongitudTexto('a'.repeat(501), { campo: 'bio', max: 500 }), /no puede superar/i);
    assert.throws(() => validarUrlImagen('https://sitio.com/malicioso.svg', 'avatarUrl'), /SVG/i);
    assert.strictEqual(
        validarUrlImagen('https://cdn.sitio.com/portada.webp', 'coverUrl'),
        'https://cdn.sitio.com/portada.webp'
    );
    assert.throws(
        () => validarUrlImagen('https://cdn.sitio.com/portada.webp', 'coverUrl', { mimeType: 'image/svg+xml' }),
        /tipo de imagen no permitido/i
    );
    const limiteImagen = Number(process.env.MAX_IMAGE_SIZE_BYTES) || 2 * 1024 * 1024;
    assert.throws(
        () => validarUrlImagen('https://cdn.sitio.com/portada.webp', 'coverUrl', { sizeBytes: limiteImagen + 1 }),
        /excede el límite/i
    );
    const base64SobreLimite = 'A'.repeat(Math.ceil(((limiteImagen + 1) * 4) / 3));
    assert.throws(
        () => validarUrlImagen(`data:image/png;base64,${base64SobreLimite}`, 'coverUrl'),
        /supera el tamaño máximo/i
    );
    assert.throws(() => validarRequisitosParaPublicar('Corto', '<p>Muy breve</p>'), /al menos/i);
    assert.doesNotThrow(() =>
        validarRequisitosParaPublicar(
            'Título suficientemente descriptivo',
            '<p>Este contenido supera ampliamente el mínimo requerido para ser publicado en el CMS.</p>'
        )
    );

    console.log('6. Verificando respuesta exitosa al publicar un artículo...');
    const cambiarEstadoOriginal = postService.cambiarEstadoPublicacion;
    const publicacionPublicada = { _id: '507f1f77bcf86cd799439033', status: 'published' };
    postService.cambiarEstadoPublicacion = async () => publicacionPublicada;
    const respuestaPublicacion = {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
    try {
        await postController.cambiarEstadoPublicacion(
            { params: { id: publicacionPublicada._id }, user: { role: 'author' }, body: { publish: true } },
            respuestaPublicacion
        );
        assert.strictEqual(respuestaPublicacion.statusCode, 200);
        assert.strictEqual(respuestaPublicacion.body.message, 'Artículo publicado correctamente');
        assert.strictEqual(respuestaPublicacion.body.data, publicacionPublicada);
    } finally {
        postService.cambiarEstadoPublicacion = cambiarEstadoOriginal;
    }

    console.log('7. Verificando servidor HTTP Express, cabeceras de seguridad y códigos HTTP...');
    const servidor = app.listen(0);
    const { port } = servidor.address();

    try {
        const resHome = await realizarPeticionHttp(port, { method: 'GET', path: '/' });
        assert.strictEqual(resHome.statusCode, 200);
        assert.match(resHome.headers['content-type'], /text\/html/);
        assert.ok(resHome.raw.includes('Ideas que encuentran lectores'));

        const resStyles = await realizarPeticionHttp(port, { method: 'GET', path: '/styles.css' });
        assert.strictEqual(resStyles.statusCode, 200);
        assert.match(resStyles.headers['content-type'], /text\/css/);

        // Health check 200
        const resHealth = await realizarPeticionHttp(port, { method: 'GET', path: '/api/health' });
        assert.strictEqual(resHealth.statusCode, 200);
        assert.strictEqual(resHealth.json.success, true);
        assert.strictEqual(resHealth.headers['x-content-type-options'], 'nosniff');
        assert.strictEqual(resHealth.headers['x-powered-by'], undefined);

        // Ruta protegida sin token -> 401
        const resSinAuth = await realizarPeticionHttp(port, { method: 'GET', path: '/api/auth/me' });
        assert.strictEqual(resSinAuth.statusCode, 401);
        assert.strictEqual(resSinAuth.json.success, false);

        // Ruta de administrador sin token -> 401
        const resAdminSinAuth = await realizarPeticionHttp(port, { method: 'GET', path: '/api/admin/users' });
        assert.strictEqual(resAdminSinAuth.statusCode, 401);

        // Ruta de administrador con rol 'author' -> 403 Forbidden (RF-18)
        const User = require('../models/User');
        const originalFindById = User.findById;
        try {
            const autorMock = {
                _id: '507f1f77bcf86cd799439022',
                name: 'Autor Prueba',
                username: 'autor-prueba',
                role: 'author',
                status: 'active'
            };
            User.findById = async () => autorMock;
            const tokenAutor = generarToken(autorMock);

            const resAdminConAutor = await realizarPeticionHttp(port, {
                method: 'GET',
                path: '/api/admin/users',
                headers: { Authorization: `Bearer ${tokenAutor}` }
            });
            assert.strictEqual(resAdminConAutor.statusCode, 403);

            // Cuenta suspendida intentando acceder -> 403 Forbidden
            User.findById = async () => ({ ...autorMock, status: 'suspended' });
            const resSuspendido = await realizarPeticionHttp(port, {
                method: 'GET',
                path: '/api/auth/me',
                headers: { Authorization: `Bearer ${tokenAutor}` }
            });
            assert.strictEqual(resSuspendido.statusCode, 403);
        } finally {
            User.findById = originalFindById;
        }

        // JSON malformado -> 400 sin stack trace expuesto
        const resJsonInvalido = await realizarPeticionHttp(port, {
            method: 'POST',
            path: '/api/auth/login',
            body: '{ json_invalido: '
        });
        assert.strictEqual(resJsonInvalido.statusCode, 400);
        assert.strictEqual(resJsonInvalido.json.stack, undefined);

        // Ruta inexistente -> 404
        const res404 = await realizarPeticionHttp(port, { method: 'GET', path: '/api/ruta-que-no-existe' });
        assert.strictEqual(res404.statusCode, 404);
        assert.strictEqual(res404.json.status, 'error');
    } finally {
        await new Promise((resolve) => servidor.close(resolve));
    }

    console.log('\nTodas las pruebas de seguridad, reglas de negocio y capa HTTP pasaron correctamente.');
}

ejecutarVerificaciones().catch((error) => {
    console.error('Fallo en la verificación:', error);
    process.exit(1);
});
