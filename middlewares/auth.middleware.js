const User = require('../models/User');
const { verificarTokenJwt } = require('../utils/security');

const extraerBearerToken = (req) => {
    const authHeader = req.header('Authorization') || req.header('authorization');
    if (!authHeader || typeof authHeader !== 'string') {
        return null;
    }

    const partes = authHeader.trim().split(/\s+/);
    if (partes.length !== 2 || partes[0].toLowerCase() !== 'bearer') {
        return null;
    }

    return partes[1];
};

const verificarAutenticacion = async (req, res, next) => {
    try {
        const token = extraerBearerToken(req);

        if (!token) {
            return res.status(401).json({
                success: false,
                status: 'error',
                message: 'Autenticación requerida. Proporciona un token Bearer válido'
            });
        }

        const payload = verificarTokenJwt(token);
        const usuario = await User.findById(payload.sub);

        if (!usuario) {
            return res.status(401).json({
                success: false,
                status: 'error',
                message: 'El usuario asociado al token ya no existe'
            });
        }

        if (usuario.status !== 'active') {
            return res.status(403).json({
                success: false,
                status: 'error',
                message: 'Tu cuenta se encuentra desactivada o suspendida'
            });
        }

        req.user = usuario;
        req.tokenPayload = payload;
        next();
    } catch (error) {
        const codigo = error.statusCode || 401;
        return res.status(codigo).json({
            success: false,
            status: 'error',
            message: error.isOperational ? error.message : 'Token inválido o expirado'
        });
    }
};

const autenticacionOpcional = async (req, _res, next) => {
    try {
        const token = extraerBearerToken(req);
        if (!token) {
            req.user = null;
            return next();
        }

        const payload = verificarTokenJwt(token);
        const usuario = await User.findById(payload.sub);

        if (usuario && usuario.status === 'active') {
            req.user = usuario;
            req.tokenPayload = payload;
        } else {
            req.user = null;
        }
        next();
    } catch {
        req.user = null;
        next();
    }
};

const verificarRol = (...rolesPermitidos) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                status: 'error',
                message: 'Autenticación requerida'
            });
        }

        if (!rolesPermitidos.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                status: 'error',
                message: 'No cuentas con los permisos necesarios para realizar esta operación'
            });
        }

        next();
    };
};

module.exports = {
    verificarAutenticacion,
    autenticacionOpcional,
    verificarRol
};
