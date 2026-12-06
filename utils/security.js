const crypto = require('crypto');
const AppError = require('./appError');

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };

// Lista en memoria de tokens cerrados explícitamente (logout) hasta su expiración
const tokensRevocados = new Map();

const limpiarTokensExpirados = () => {
    const ahoraSegundos = Math.floor(Date.now() / 1000);
    for (const [jti, exp] of tokensRevocados.entries()) {
        if (exp <= ahoraSegundos) {
            tokensRevocados.delete(jti);
        }
    }
};

const generarHashPassword = (password) => {
    return new Promise((resolve, reject) => {
        const salt = crypto.randomBytes(16).toString('hex');
        crypto.scrypt(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS, (err, derivedKey) => {
            if (err) {
                return reject(err);
            }
            resolve(`scrypt$${salt}$${derivedKey.toString('hex')}`);
        });
    });
};

const verificarPassword = (password, passwordHash) => {
    return new Promise((resolve, reject) => {
        if (!password || !passwordHash || typeof passwordHash !== 'string') {
            return resolve(false);
        }

        const partes = passwordHash.split('$');
        if (partes.length !== 3 || partes[0] !== 'scrypt') {
            return resolve(false);
        }

        const [, salt, hashHex] = partes;
        const hashBuffer = Buffer.from(hashHex, 'hex');

        crypto.scrypt(password, salt, hashBuffer.length, SCRYPT_OPTIONS, (err, derivedKey) => {
            if (err) {
                return reject(err);
            }
            if (derivedKey.length !== hashBuffer.length) {
                return resolve(false);
            }
            resolve(crypto.timingSafeEqual(derivedKey, hashBuffer));
        });
    });
};

const obtenerSecretoJwt = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.trim().length < 16) {
        throw new AppError('Configuración de seguridad incompleta en el servidor', 500);
    }
    return secret;
};

const codificarBase64Url = (input) => {
    const str = typeof input === 'string' ? input : JSON.stringify(input);
    return Buffer.from(str, 'utf8').toString('base64url');
};

const decodificarBase64UrlJson = (segmento) => {
    const json = Buffer.from(segmento, 'base64url').toString('utf8');
    return JSON.parse(json);
};

const generarToken = (usuario) => {
    const secret = obtenerSecretoJwt();
    const ahora = Math.floor(Date.now() / 1000);
    const duracionSegundos = Number(process.env.JWT_EXPIRES_IN) || 86400;

    const header = {
        alg: 'HS256',
        typ: 'JWT'
    };

    const payload = {
        sub: String(usuario._id),
        role: usuario.role,
        username: usuario.username,
        jti: crypto.randomUUID(),
        iat: ahora,
        exp: ahora + duracionSegundos
    };

    const segmentoHeader = codificarBase64Url(header);
    const segmentoPayload = codificarBase64Url(payload);
    const contenidoFirmado = `${segmentoHeader}.${segmentoPayload}`;

    const firma = crypto
        .createHmac('sha256', secret)
        .update(contenidoFirmado)
        .digest('base64url');

    return `${contenidoFirmado}.${firma}`;
};

const verificarTokenJwt = (token) => {
    if (!token || typeof token !== 'string') {
        throw new AppError('Token de autenticación no proporcionado', 401);
    }

    const partes = token.split('.');
    if (partes.length !== 3) {
        throw new AppError('Formato de token inválido', 401);
    }

    const [segmentoHeader, segmentoPayload, firmaRecibida] = partes;
    const secret = obtenerSecretoJwt();

    let header;
    let payload;
    try {
        header = decodificarBase64UrlJson(segmentoHeader);
        payload = decodificarBase64UrlJson(segmentoPayload);
    } catch {
        throw new AppError('Token de autenticación malformado', 401);
    }

    if (!header || header.alg !== 'HS256') {
        throw new AppError('Algoritmo de token no soportado', 401);
    }

    const contenidoFirmado = `${segmentoHeader}.${segmentoPayload}`;
    const firmaEsperada = crypto
        .createHmac('sha256', secret)
        .update(contenidoFirmado)
        .digest('base64url');

    const bufferRecibido = Buffer.from(firmaRecibida, 'utf8');
    const bufferEsperado = Buffer.from(firmaEsperada, 'utf8');

    if (
        bufferRecibido.length !== bufferEsperado.length ||
        !crypto.timingSafeEqual(bufferRecibido, bufferEsperado)
    ) {
        throw new AppError('Firma de token inválida', 401);
    }

    const ahora = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= ahora) {
        throw new AppError('La sesión ha expirado. Inicia sesión nuevamente', 401);
    }

    limpiarTokensExpirados();
    if (payload.jti && tokensRevocados.has(payload.jti)) {
        throw new AppError('El token ha sido revocado', 401);
    }

    return payload;
};

const revocarToken = (jti, exp) => {
    if (!jti) return;
    limpiarTokensExpirados();
    const expiracion = exp || Math.floor(Date.now() / 1000) + 86400;
    tokensRevocados.set(jti, expiracion);
};

module.exports = {
    generarHashPassword,
    verificarPassword,
    generarToken,
    verificarTokenJwt,
    revocarToken
};
