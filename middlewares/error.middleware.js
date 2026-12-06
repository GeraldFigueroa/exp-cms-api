// Manejo centralizado de errores sin exponer stack traces ni detalles internos de infraestructura

const traducirErrorBaseDatos = (error) => {
    if (!error) {
        return { statusCode: 500, message: 'Error interno del servidor' };
    }

    if (error.isOperational && error.statusCode) {
        return {
            statusCode: error.statusCode,
            message: error.message,
            details: error.details || undefined
        };
    }

    // Clave duplicada en MongoDB (E11000)
    if (error.code === 11000) {
        const campos = Object.keys(error.keyPattern || error.keyValue || {});
        const campo = campos[0] || 'registro';
        const nombresAmigables = {
            email: 'correo electrónico',
            username: 'nombre de usuario',
            slug: 'slug',
            name: 'nombre',
            postId: 'reacción para esta publicación'
        };
        const etiqueta = nombresAmigables[campo] || campo;

        return {
            statusCode: 409,
            message: `Ya existe un registro con ese ${etiqueta}`
        };
    }

    // Error de validación de Mongoose
    if (error.name === 'ValidationError') {
        const mensajes = Object.values(error.errors || {}).map((item) => item.message);
        return {
            statusCode: 400,
            message: 'Datos de entrada inválidos',
            details: mensajes
        };
    }

    // ObjectId inválido en Mongoose
    if (error.name === 'CastError') {
        return {
            statusCode: 400,
            message: `Identificador inválido en el campo '${error.path}'`
        };
    }

    // JSON malformado enviado por el cliente
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
        return {
            statusCode: 400,
            message: 'El cuerpo de la petición no contiene un JSON válido'
        };
    }

    if (error.type === 'entity.too.large') {
        return {
            statusCode: 400,
            message: 'El tamaño de la petición supera el límite máximo permitido'
        };
    }

    return null;
};

const manejarErrorControlador = (res, error, mensajePorDefecto = 'Ocurrió un error al procesar la solicitud') => {
    const mapeado = traducirErrorBaseDatos(error);

    if (mapeado) {
        const respuesta = {
            success: false,
            status: 'error',
            message: mapeado.message
        };
        if (mapeado.details) {
            respuesta.details = mapeado.details;
        }
        return res.status(mapeado.statusCode).json(respuesta);
    }

    console.error(`[API Error] ${mensajePorDefecto}:`, error.message);

    return res.status(500).json({
        success: false,
        status: 'error',
        message: mensajePorDefecto
    });
};

const rutaNoEncontrada = (req, res) => {
    return res.status(404).json({
        success: false,
        status: 'error',
        message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
    });
};

const manejadorGlobalErrores = (err, _req, res, _next) => {
    return manejarErrorControlador(res, err, 'Error interno del servidor');
};

module.exports = {
    manejarErrorControlador,
    rutaNoEncontrada,
    manejadorGlobalErrores
};
