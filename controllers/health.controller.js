const mongoose = require('mongoose');

const verificarEstadoSalud = (_req, res) => {
    const estadosMongo = {
        0: 'disconnected',
        1: 'connected',
        2: 'connecting',
        3: 'disconnecting'
    };

    const estadoDb = estadosMongo[mongoose.connection.readyState] || 'unknown';

    res.status(200).json({
        success: true,
        status: 'success',
        message: 'API CMS ejecutándose correctamente',
        data: {
            service: 'exp-cms-api',
            uptimeSeconds: Math.floor(process.uptime()),
            database: estadoDb,
            timestamp: new Date().toISOString()
        }
    });
};

module.exports = {
    verificarEstadoSalud
};
