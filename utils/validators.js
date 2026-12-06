const mongoose = require('mongoose');
const AppError = require('./appError');

const EXTENSIONES_IMAGEN_PERMITIDAS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
const MIMES_IMAGEN_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

const esObjectIdValido = (id) => {
    return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
};

const asegurarObjectId = (id, nombreCampo = 'ID') => {
    if (!id || !esObjectIdValido(id)) {
        throw new AppError(`${nombreCampo} inválido`, 400);
    }
};

const validarEmail = (email) => {
    if (!email || typeof email !== 'string') {
        throw new AppError('El correo electrónico es obligatorio', 400);
    }
    const normalizado = email.trim().toLowerCase();
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (normalizado.length > 120 || !regexEmail.test(normalizado)) {
        throw new AppError('El formato del correo electrónico no es válido', 400);
    }
    return normalizado;
};

const validarUsername = (username) => {
    if (!username || typeof username !== 'string') {
        throw new AppError('El nombre de usuario (username) es obligatorio', 400);
    }
    const normalizado = username.trim().toLowerCase();
    const regexUsername = /^[a-z0-9](?:[a-z0-9_-]{1,28}[a-z0-9])?$/;
    if (normalizado.length < 3 || normalizado.length > 30 || !regexUsername.test(normalizado)) {
        throw new AppError(
            'El username debe tener entre 3 y 30 caracteres y solo puede contener letras minúsculas, números, guiones y guiones bajos',
            400
        );
    }
    return normalizado;
};

const validarPassword = (password) => {
    if (!password || typeof password !== 'string') {
        throw new AppError('La contraseña es obligatoria', 400);
    }
    if (password.length < 8 || password.length > 128) {
        throw new AppError('La contraseña debe tener entre 8 y 128 caracteres', 400);
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        throw new AppError('La contraseña debe incluir al menos una letra y un número', 400);
    }
};

const validarLongitudTexto = (texto, { campo, min = 0, max = 5000, requerido = false }) => {
    if (texto === undefined || texto === null || String(texto).trim() === '') {
        if (requerido) {
            throw new AppError(`El campo '${campo}' es obligatorio`, 400);
        }
        return '';
    }

    const valor = String(texto).trim();
    if (valor.length < min) {
        throw new AppError(`El campo '${campo}' debe tener al menos ${min} caracteres`, 400);
    }
    if (valor.length > max) {
        throw new AppError(`El campo '${campo}' no puede superar los ${max} caracteres`, 400);
    }
    return valor;
};

/**
 * Valida URLs o imágenes codificadas en Data URI:
 * - Verifica protocolo seguro (http/https) o data:image/*;base64
 * - Verifica extensión o tipo MIME permitido (jpeg, png, webp, gif, avif; bloquea svg por XSS)
 * - Verifica tamaño máximo en bytes (por defecto 2 MB) para Data URIs o metadatos adjuntos
 */
const validarUrlImagen = (valor, campo = 'imagen', imageMeta = null) => {
    if (valor === undefined || valor === null || String(valor).trim() === '') {
        return '';
    }

    const cadena = String(valor).trim();
    const maxBytes = Number(process.env.MAX_IMAGE_SIZE_BYTES) || 2 * 1024 * 1024;

    if (imageMeta && typeof imageMeta === 'object') {
        if (imageMeta.mimeType && !MIMES_IMAGEN_PERMITIDOS.includes(String(imageMeta.mimeType).toLowerCase())) {
            throw new AppError(
                `Tipo de imagen no permitido en '${campo}'. Formatos aceptados: JPG, PNG, WEBP, GIF, AVIF`,
                400
            );
        }
        if (imageMeta.sizeBytes !== undefined && Number(imageMeta.sizeBytes) > maxBytes) {
            throw new AppError(
                `El tamaño de '${campo}' excede el límite permitido de ${Math.round(maxBytes / (1024 * 1024))} MB`,
                400
            );
        }
    }

    // Caso 1: Imagen en formato Data URI base64
    if (cadena.startsWith('data:')) {
        const match = cadena.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
        if (!match) {
            throw new AppError(`Formato Data URI inválido para '${campo}'`, 400);
        }

        const mimeType = match[1].toLowerCase();
        if (!MIMES_IMAGEN_PERMITIDOS.includes(mimeType)) {
            throw new AppError(
                `Tipo MIME '${mimeType}' no permitido en '${campo}'. Formatos aceptados: JPG, PNG, WEBP, GIF, AVIF`,
                400
            );
        }

        const base64Data = match[2].replace(/\s+/g, '');
        const padding = base64Data.endsWith('==') ? 2 : base64Data.endsWith('=') ? 1 : 0;
        const bytesCalculados = Math.floor((base64Data.length * 3) / 4) - padding;

        if (bytesCalculados > maxBytes) {
            throw new AppError(
                `La imagen en '${campo}' supera el tamaño máximo permitido (${Math.round(maxBytes / (1024 * 1024))} MB)`,
                400
            );
        }

        return `data:${mimeType};base64,${base64Data}`;
    }

    // Caso 2: URL externa http/https
    if (cadena.length > 2048) {
        throw new AppError(`La URL de '${campo}' no puede superar los 2048 caracteres`, 400);
    }

    let urlParseada;
    try {
        urlParseada = new URL(cadena);
    } catch {
        throw new AppError(`El campo '${campo}' debe ser una URL válida`, 400);
    }

    if (!['http:', 'https:'].includes(urlParseada.protocol)) {
        throw new AppError(`La URL de '${campo}' debe utilizar protocolo http o https`, 400);
    }

    const rutaLower = urlParseada.pathname.toLowerCase();
    if (rutaLower.endsWith('.svg')) {
        throw new AppError(`Por seguridad no se permiten imágenes SVG en '${campo}'`, 400);
    }

    // Si la ruta incluye extensión de archivo explícita, comprobar que sea de imagen válida
    const coincidenciaExt = rutaLower.match(/\.[a-z0-9]{2,5}$/);
    if (coincidenciaExt && !EXTENSIONES_IMAGEN_PERMITIDAS.includes(coincidenciaExt[0])) {
        throw new AppError(
            `Extensión '${coincidenciaExt[0]}' no válida para '${campo}'. Usa JPG, PNG, WEBP, GIF o AVIF`,
            400
        );
    }

    return cadena;
};

const normalizarPaginacion = (query = {}, maxLimit = 50, defaultLimit = 10) => {
    let page = parseInt(query.page, 10);
    let limit = parseInt(query.limit, 10);

    if (Number.isNaN(page) || page < 1) page = 1;
    if (Number.isNaN(limit) || limit < 1) limit = defaultLimit;
    if (limit > maxLimit) limit = maxLimit;

    const skip = (page - 1) * limit;
    return { page, limit, skip };
};

const construirRespuestaLista = ({ items, total, page, limit, message = 'Consulta realizada correctamente' }) => {
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const isEmpty = items.length === 0;

    return {
        success: true,
        status: isEmpty ? 'empty' : 'success',
        isEmpty,
        message: isEmpty ? 'No se encontraron registros para los criterios solicitados' : message,
        total,
        pagination: {
            total,
            page,
            limit,
            totalPages,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1
        },
        data: items
    };
};

const escaparRegex = (texto) => {
    return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

module.exports = {
    EXTENSIONES_IMAGEN_PERMITIDAS,
    MIMES_IMAGEN_PERMITIDOS,
    esObjectIdValido,
    asegurarObjectId,
    validarEmail,
    validarUsername,
    validarPassword,
    validarLongitudTexto,
    validarUrlImagen,
    normalizarPaginacion,
    construirRespuestaLista,
    escaparRegex
};
