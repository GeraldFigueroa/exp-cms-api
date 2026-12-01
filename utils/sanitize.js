// Sanitización de entradas de usuario para prevenir inyección XSS y etiquetas peligrosas

const ETIQUETAS_PELIGROSAS = [
    'script',
    'iframe',
    'object',
    'embed',
    'applet',
    'meta',
    'link',
    'style',
    'form',
    'input',
    'button',
    'textarea',
    'select',
    'base',
    'svg',
    'math'
];

const sanitizarTextoPlano = (valor) => {
    if (valor === undefined || valor === null) {
        return '';
    }
    return String(valor)
        .replace(/<[^>]*>/g, '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim();
};

const sanitizarHtmlEnriquecido = (valor) => {
    if (valor === undefined || valor === null) {
        return '';
    }

    let limpio = String(valor)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

    // Eliminar bloques completos de etiquetas peligrosas (ej. <script>...</script>)
    for (const tag of ETIQUETAS_PELIGROSAS) {
        const regexBloque = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
        const regexSimple = new RegExp(`<\\/?${tag}\\b[^>]*\\/?>`, 'gi');
        limpio = limpio.replace(regexBloque, '').replace(regexSimple, '');
    }

    // Eliminar manejadores de eventos inline (onclick, onerror, onload, etc.)
    limpio = limpio.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    // Neutralizar protocolos peligrosos en atributos href, src, action, xlink:href
    limpio = limpio.replace(
        /\b(href|src|xlink:href|action|formaction)\s*=\s*(["']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"'\s>]*\2/gi,
        '$1="#"'
    );

    // Neutralizar expresiones CSS maliciosas en style=""
    limpio = limpio.replace(
        /\bstyle\s*=\s*(["'])[^"']*(?:expression\s*\(|javascript\s*:|url\s*\(\s*["']?\s*javascript:)[^"']*\1/gi,
        ''
    );

    return limpio.trim();
};

const extraerResumenDeContenido = (contenido, longitudMaxima = 220) => {
    const textoPlano = sanitizarTextoPlano(contenido).replace(/\s+/g, ' ').trim();
    if (textoPlano.length <= longitudMaxima) {
        return textoPlano;
    }
    return `${textoPlano.slice(0, longitudMaxima - 3).trim()}...`;
};

module.exports = {
    sanitizarTextoPlano,
    sanitizarHtmlEnriquecido,
    extraerResumenDeContenido
};
