const interactionService = require('../services/interaction.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');

const moderarComentario = async (req, res) => {
    try {
        const comentario = await interactionService.moderarComentario(
            req.params.id,
            req.user,
            req.body || {}
        );

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Estado del comentario actualizado correctamente',
            data: comentario
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al moderar el comentario');
    }
};

const eliminarComentario = async (req, res) => {
    try {
        const comentario = await interactionService.moderarComentario(req.params.id, req.user, {
            status: 'deleted'
        });

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Comentario eliminado correctamente',
            data: comentario
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al eliminar el comentario');
    }
};

const crearReporte = async (req, res) => {
    try {
        const reporte = await interactionService.crearReporte(req.user, req.body);

        res.status(201).json({
            success: true,
            status: 'success',
            message: 'Reporte enviado correctamente al equipo de moderación',
            data: reporte
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al registrar el reporte');
    }
};

module.exports = {
    moderarComentario,
    eliminarComentario,
    crearReporte
};
