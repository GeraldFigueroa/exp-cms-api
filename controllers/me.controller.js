const postService = require('../services/post.service');
const blogService = require('../services/blog.service');
const interactionService = require('../services/interaction.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');
const { construirRespuestaLista } = require('../utils/validators');

const obtenerMisPublicaciones = async (req, res) => {
    try {
        const resultado = await postService.obtenerMisPublicaciones(req.user._id, req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Tus publicaciones se obtuvieron correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener tus publicaciones');
    }
};

const obtenerMiPublicacionPorId = async (req, res) => {
    try {
        const publicacion = await postService.obtenerMiPublicacionPorId(req.params.id, req.user._id);

        res.status(200).json({
            success: true,
            status: 'success',
            data: publicacion
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener la publicación');
    }
};

const obtenerMisBlogs = async (req, res) => {
    try {
        const blogs = await blogService.obtenerMisBlogs(req.user._id);
        const isEmpty = blogs.length === 0;

        res.status(200).json({
            success: true,
            status: isEmpty ? 'empty' : 'success',
            isEmpty,
            total: blogs.length,
            data: blogs
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener tus blogs');
    }
};

const obtenerDashboard = async (req, res) => {
    try {
        const dashboard = await interactionService.obtenerDashboardAutor(req.user._id);

        res.status(200).json({
            success: true,
            status: 'success',
            data: dashboard
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al cargar el dashboard del autor');
    }
};

const obtenerComentariosRecibidos = async (req, res) => {
    try {
        const resultado = await interactionService.listarComentariosDeMisArticulos(req.user._id, req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Comentarios recibidos obtenidos correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar los comentarios de tus artículos');
    }
};

module.exports = {
    obtenerMisPublicaciones,
    obtenerMiPublicacionPorId,
    obtenerMisBlogs,
    obtenerDashboard,
    obtenerComentariosRecibidos
};
