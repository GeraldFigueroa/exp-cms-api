// Cabeceras defensivas HTTP, API Key opcional y protección básica contra fuerza bruta

const registrosIntentosAuth = new Map();

const cabecerasSeguridad = (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
};

const verificarApiKeyOpcional = (req, res, next) => {
    if (String(process.env.REQUIRE_API_KEY).toLowerCase() !== 'true') {
        return next();
    }

    const apiKey = req.header('x-api-key');

    if (!apiKey) {
        return res.status(401).json({
            success: false,
            status: 'error',
            message: 'API key no proporcionada'
        });
    }

    if (apiKey !== process.env.API_KEY) {
        return res.status(401).json({
            success: false,
            status: 'error',
            message: 'API key inválida'
        });
    }

    next();
};

const limitadorIntentosAuth = (maxIntentos = 30, ventanaMs = 15 * 60 * 1000) => {
    return (req, res, next) => {
        const ip = req.ip || req.socket?.remoteAddress || 'unknown';
        const ahora = Date.now();
        const registro = registrosIntentosAuth.get(ip);

        if (!registro || ahora > registro.expiraEn) {
            registrosIntentosAuth.set(ip, { conteo: 1, expiraEn: ahora + ventanaMs });
            return next();
        }

        registro.conteo += 1;
        if (registro.conteo > maxIntentos) {
            return res.status(429).json({
                success: false,
                status: 'error',
                message: 'Demasiados intentos de autenticación. Intenta nuevamente más tarde'
            });
        }

        next();
    };
};

module.exports = {
    cabecerasSeguridad,
    verificarApiKeyOpcional,
    limitadorIntentosAuth
};
