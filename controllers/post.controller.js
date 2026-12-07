const postService = require('../services/post.service');
const interactionService = require('../services/interaction.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');
const { construirRespuestaLista } = require('../utils/validators');

const obtenerPublicacionesPublicas = async (req, res) => {
    try {
        const resultado = await postService.obtenerPublicacionesPublicas(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Publicaciones obtenidas correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al listar las publicaciones');
    }
};

const obtenerPublicacionPorSlug = async (req, res) => {
    try {
        const publicacion = await postService.obtenerDetallePublicoPorSlug(req.params.slug, req.user);

        res.status(200).json({
            success: true,
            status: 'success',
            data: publicacion
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener el detalle del artículo');
    }
};

const crearPublicacion = async (req, res) => {
    try {
        const nuevaPublicacion = await postService.crearPublicacion(req.user, req.body);
        const mensaje = nuevaPublicacion.status === 'published'
            ? 'Artículo creado y publicado correctamente'
            : 'Borrador guardado correctamente';

        res.status(201).json({
            success: true,
            status: 'success',
            message: mensaje,
            data: nuevaPublicacion
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al crear la publicación');
    }
};

const actualizarPublicacion = async (req, res) => {
    try {
        const publicacionActualizada = await postService.actualizarPublicacionPropia(
            req.params.id,
            req.user,
            req.body
        );

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Publicación actualizada correctamente',
            data: publicacionActualizada
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar la publicación');
    }
};

const cambiarEstadoPublicacion = async (req, res) => {
    try {
        const publicacion = await postService.cambiarEstadoPublicacion(
            req.params.id,
            req.user,
            req.body || {}
        );

        const mensaje = publicacion.status === 'published'
            ? 'Artículo publicado correctamente'
            : 'Artículo movido a borrador (despublicado) correctamente';

        res.status(200).json({
            success: true,
            status: 'success',

            message:mensaje,
        main
            data: publicacion
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al cambiar el estado de publicación');
    }
};

const archivarPublicacion = async (req, res) => {
    try {
        const publicacionArchivada = await postService.archivarPublicacionPropia(req.params.id, req.user);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Publicación archivada correctamente',
            data: publicacionArchivada
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al archivar la publicación');
    }
};

const listarComentariosDePublicacion = async (req, res) => {
    try {
        const resultado = await interactionService.listarComentariosPublicos(req.params.id, req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Comentarios obtenidos correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener los comentarios de la publicación');
    }
};

const comentarPublicacion = async (req, res) => {
    try {
        const nuevoComentario = await interactionService.crearComentario(req.params.id, req.user, req.body);

        res.status(201).json({
            success: true,
            status: 'success',
            message: 'Comentario publicado correctamente',
            data: nuevoComentario
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al registrar el comentario');
    }
};

const reaccionarPublicacion = async (req, res) => {
    try {
        const resultado = await interactionService.alternarReaccion(req.params.id, req.user, req.body || {});
        const mensaje = resultado.reacted
            ? 'Reacción agregada correctamente'
            : 'Reacción eliminada correctamente';

        res.status(200).json({
            success: true,
            status: 'success',
            message: mensaje,
            data: resultado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al procesar la reacción');
    }
};

module.exports = {
    obtenerPublicacionesPublicas,
    obtenerPublicacionPorSlug,
    crearPublicacion,
    actualizarPublicacion,
    cambiarEstadoPublicacion,
    archivarPublicacion,
    listarComentariosDePublicacion,
    comentarPublicacion,
    reaccionarPublicacion
};
