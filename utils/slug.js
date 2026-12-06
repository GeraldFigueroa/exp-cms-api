const AppError = require('./appError');
const { sanitizarTextoPlano } = require('./sanitize');

const generarSlug = (texto) => {
    if (!texto || typeof texto !== 'string') {
        return '';
    }

    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/[\s_]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '');
};

const normalizarNombreCategoria = (nombre) => {
    const limpio = sanitizarTextoPlano(nombre).replace(/\s+/g, ' ');
    if (!limpio) return '';
    return limpio.charAt(0).toUpperCase() + limpio.slice(1);
};

const normalizarEtiquetas = (tags) => {
    if (!tags) return [];

    const listaBase = Array.isArray(tags)
        ? tags
        : typeof tags === 'string'
            ? tags.split(',')
            : [];

    const normalizadas = [];
    const vistas = new Set();

    for (const item of listaBase) {
        const etiqueta = generarSlug(String(item));
        if (!etiqueta) continue;

        if (etiqueta.length > 40) {
            throw new AppError('Cada etiqueta debe tener como máximo 40 caracteres', 400);
        }

        if (!vistas.has(etiqueta)) {
            vistas.add(etiqueta);
            normalizadas.push(etiqueta);
        }
    }

    if (normalizadas.length > 15) {
        throw new AppError('Se permite un máximo de 15 etiquetas por publicación', 400);
    }

    return normalizadas;
};

/**
 * Estrategia de Slugs:
 * - Si el usuario proporciona un slug explícito (`esPersonalizado = true`), se normaliza y se verifica
 *   que sea único; si ya existe, lanza 409 Conflict.
 * - Si se autogenera a partir del título (`esPersonalizado = false`), en caso de colisión agrega un
 *   sufijo incremental (`-2`, `-3`, ...) garantizando URLs amigables únicas sin bloquear borradores.
 */
const obtenerSlugUnico = async (Modelo, textoBase, { excludeId = null, esPersonalizado = false, nombreEntidad = 'recurso' } = {}) => {
    const base = generarSlug(textoBase);
    if (!base || base.length < 2) {
        throw new AppError(`El slug generado o proporcionado para ${nombreEntidad} no es válido (mínimo 2 caracteres alfanuméricos)`, 400);
    }
    if (base.length > 140) {
        throw new AppError(`El slug de ${nombreEntidad} no puede exceder 140 caracteres`, 400);
    }

    const filtroBase = (candidato) => {
        const query = { slug: candidato };
        if (excludeId) {
            query._id = { $ne: excludeId };
        }
        return query;
    };

    const existePrimero = await Modelo.exists(filtroBase(base));
    if (!existePrimero) {
        return base;
    }

    if (esPersonalizado) {
        throw new AppError(`El slug '${base}' ya está en uso por otro ${nombreEntidad}`, 409);
    }

    let contador = 2;
    while (contador <= 500) {
        const candidato = `${base}-${contador}`;
        const existe = await Modelo.exists(filtroBase(candidato));
        if (!existe) {
            return candidato;
        }
        contador += 1;
    }

    return `${base}-${Date.now()}`;
};

module.exports = {
    generarSlug,
    normalizarNombreCategoria,
    normalizarEtiquetas,
    obtenerSlugUnico
};
