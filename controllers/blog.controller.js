const blogService = require('../services/blog.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');
const { construirRespuestaLista } = require('../utils/validators');

const obtenerBlogsPublicos = async (req, res) => {
    try {
        const resultado = await blogService.obtenerBlogsPublicos(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Blogs públicos obtenidos correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener los blogs públicos');
    }
};

const obtenerBlogPorSlug = async (req, res) => {
    try {
        const resultado = await blogService.obtenerBlogPublicoPorSlug(req.params.slug, req.query);

        res.status(200).json({
            success: true,
            status: 'success',
            data: resultado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar el blog');
    }
};

const crearBlog = async (req, res) => {
    try {
        const nuevoBlog = await blogService.crearBlog(req.user, req.body);

        res.status(201).json({
            success: true,
            status: 'success',
            message: 'Blog creado correctamente',
            data: nuevoBlog
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al crear el blog');
    }
};

const actualizarBlog = async (req, res) => {
    try {
        const blogActualizado = await blogService.actualizarBlogPropio(req.params.id, req.user, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Blog actualizado correctamente',
            data: blogActualizado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar el blog');
    }
};

const archivarBlog = async (req, res) => {
    try {
        const blogArchivado = await blogService.archivarBlogPropio(req.params.id, req.user);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Blog archivado correctamente',
            data: blogArchivado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al archivar el blog');
    }
};

module.exports = {
    obtenerBlogsPublicos,
    obtenerBlogPorSlug,
    crearBlog,
    actualizarBlog,
    archivarBlog
};
