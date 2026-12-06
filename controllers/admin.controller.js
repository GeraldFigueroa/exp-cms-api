const adminService = require('../services/admin.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');
const { construirRespuestaLista } = require('../utils/validators');

const obtenerMetricasGenerales = async (_req, res) => {
    try {
        const metricas = await adminService.obtenerMetricasGenerales();

        res.status(200).json({
            success: true,
            status: 'success',
            data: metricas
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener las métricas generales');
    }
};

const listarUsuarios = async (req, res) => {
    try {
        const resultado = await adminService.listarUsuarios(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Usuarios consultados correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar los usuarios');
    }
};

const actualizarUsuario = async (req, res) => {
    try {
        const usuarioActualizado = await adminService.gestionarUsuario(req.params.id, req.user, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Usuario actualizado correctamente',
            data: usuarioActualizado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar el usuario');
    }
};

const listarBlogs = async (req, res) => {
    try {
        const resultado = await adminService.listarBlogsAdmin(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Blogs consultados correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar los blogs');
    }
};

const actualizarEstadoBlog = async (req, res) => {
    try {
        const blogActualizado = await adminService.moderarEstadoBlog(req.params.id, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Estado del blog actualizado correctamente',
            data: blogActualizado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar el estado del blog');
    }
};

const listarPublicaciones = async (req, res) => {
    try {
        const resultado = await adminService.listarPublicacionesAdmin(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Publicaciones consultadas correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar las publicaciones');
    }
};

const moderarPublicacion = async (req, res) => {
    try {
        const publicacionActualizada = await adminService.moderarEstadoPublicacion(req.params.id, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Estado de la publicación actualizado correctamente',
            data: publicacionActualizada
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al moderar la publicación');
    }
};

const listarComentarios = async (req, res) => {
    try {
        const resultado = await adminService.listarComentariosAdmin(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Comentarios consultados correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar los comentarios');
    }
};

const moderarComentario = async (req, res) => {
    try {
        const comentarioActualizado = await adminService.moderarComentarioAdmin(req.params.id, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Comentario moderado correctamente',
            data: comentarioActualizado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al moderar el comentario');
    }
};

const listarReportes = async (req, res) => {
    try {
        const resultado = await adminService.listarReportesAdmin(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Reportes consultados correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar los reportes');
    }
};

const resolverReporte = async (req, res) => {
    try {
        const reporteActualizado = await adminService.actualizarReporteAdmin(
            req.params.id,
            req.user._id,
            req.body
        );

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Reporte actualizado correctamente',
            data: reporteActualizado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar el reporte');
    }
};

module.exports = {
    obtenerMetricasGenerales,
    listarUsuarios,
    actualizarUsuario,
    listarBlogs,
    actualizarEstadoBlog,
    listarPublicaciones,
    moderarPublicacion,
    listarComentarios,
    moderarComentario,
    listarReportes,
    resolverReporte
};
