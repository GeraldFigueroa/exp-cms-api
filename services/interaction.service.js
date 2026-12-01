const Comment = require('../models/Comment');
const Reaction = require('../models/Reaction');
const Report = require('../models/Report');
const Post = require('../models/Post');
const Blog = require('../models/Blog');
const User = require('../models/User');
const AppError = require('../utils/appError');
const { sanitizarTextoPlano } = require('../utils/sanitize');
const {
    asegurarObjectId,
    validarLongitudTexto,
    normalizarPaginacion
} = require('../utils/validators');

const obtenerPostPublicoValido = async (postId) => {
    asegurarObjectId(postId, 'ID de publicación');

    const post = await Post.findById(postId)
        .populate('authorId', 'status')
        .populate('blogId', 'status');

    if (
        !post ||
        post.status !== 'published' ||
        !post.authorId ||
        post.authorId.status !== 'active' ||
        !post.blogId ||
        post.blogId.status !== 'active'
    ) {
        throw new AppError('La publicación no existe o no admite interacciones públicas', 404);
    }

    return post;
};

const listarComentariosPublicos = async (postId, query = {}) => {
    const post = await obtenerPostPublicoValido(postId);
    const { page, limit, skip } = normalizarPaginacion(query, 50, 20);

    const usuariosNoActivos = await User.find({ status: { $ne: 'active' } }).select('_id');
    const idsUsuariosNoActivos = usuariosNoActivos.map((u) => u._id);

    const filtro = {
        postId: post._id,
        status: 'visible',
        authorId: { $nin: idsUsuariosNoActivos }
    };

    const [items, total] = await Promise.all([
        Comment.find(filtro)
            .populate('authorId', 'name username avatarUrl')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Comment.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const crearComentario = async (postId, usuario, datosComentario = {}) => {
    const post = await obtenerPostPublicoValido(postId);

    const cuerpoLimpio = validarLongitudTexto(sanitizarTextoPlano(datosComentario.body), {
        campo: 'body',
        min: 1,
        max: 2000,
        requerido: true
    });

    const comentario = await Comment.create({
        postId: post._id,
        authorId: usuario._id,
        body: cuerpoLimpio,
        status: 'visible'
    });

    await comentario.populate('authorId', 'name username avatarUrl');
    return comentario;
};

const listarComentariosDeMisArticulos = async (autorId, query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 50, 15);

    const misPosts = await Post.find({ authorId: autorId }).select('_id title slug');
    const idsMisPosts = misPosts.map((p) => p._id);

    if (idsMisPosts.length === 0) {
        return { items: [], total: 0, page, limit };
    }

    const filtro = {
        postId: { $in: idsMisPosts },
        status: { $ne: 'deleted' }
    };

    if (query.postId) {
        asegurarObjectId(query.postId, 'postId');
        const pertenece = idsMisPosts.some((id) => String(id) === String(query.postId));
        if (!pertenece) {
            throw new AppError('El artículo filtrado no pertenece a tu cuenta', 403);
        }
        filtro.postId = query.postId;
    }

    if (query.status && ['visible', 'hidden', 'pending', 'deleted'].includes(query.status)) {
        filtro.status = query.status;
    }

    const [items, total] = await Promise.all([
        Comment.find(filtro)
            .populate('authorId', 'name username avatarUrl status')
            .populate('postId', 'title slug status')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Comment.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const moderarComentario = async (comentarioId, usuario, datosModeracion = {}) => {
    asegurarObjectId(comentarioId, 'ID de comentario');

    const comentario = await Comment.findById(comentarioId);
    if (!comentario) {
        throw new AppError('Comentario no encontrado', 404);
    }

    const post = await Post.findById(comentario.postId).select('authorId title slug');
    if (!post) {
        throw new AppError('La publicación asociada al comentario no fue encontrada', 404);
    }

    const esAdmin = usuario.role === 'admin';
    const esAutorDelPost = String(post.authorId) === String(usuario._id);
    const esAutorDelComentario = String(comentario.authorId) === String(usuario._id);

    if (!esAdmin && !esAutorDelPost && !esAutorDelComentario) {
        throw new AppError('No tienes permisos para moderar este comentario', 403);
    }

    const nuevoEstado = datosModeracion.status || 'deleted';
    const estadosValidos = ['visible', 'hidden', 'pending', 'deleted'];

    if (!estadosValidos.includes(nuevoEstado)) {
        throw new AppError(`Estado de comentario inválido. Usa: ${estadosValidos.join(', ')}`, 400);
    }

    // Si solo es el autor del comentario (y no dueño del post ni admin), únicamente puede eliminar el suyo
    if (esAutorDelComentario && !esAutorDelPost && !esAdmin && nuevoEstado !== 'deleted') {
        throw new AppError('Solo el autor del artículo o un administrador pueden cambiar la visibilidad del comentario', 403);
    }

    comentario.status = nuevoEstado;
    await comentario.save();
    return comentario;
};

const alternarReaccion = async (postId, usuario, datosReaccion = {}) => {
    const post = await obtenerPostPublicoValido(postId);

    const tipo = datosReaccion.type || 'like';
    if (!['like'].includes(tipo)) {
        throw new AppError("Tipo de reacción no soportado. Actualmente se admite 'like'", 400);
    }

    // RF-16 y Regla de negocio: agregar o quitar 'me gusta' sin duplicar la reacción
    const existente = await Reaction.findOne({
        postId: post._id,
        userId: usuario._id,
        type: tipo
    });

    let reacted = false;
    let action = 'removed';

    if (existente) {
        await Reaction.deleteOne({ _id: existente._id });
        reacted = false;
        action = 'removed';
    } else {
        try {
            await Reaction.create({
                postId: post._id,
                userId: usuario._id,
                type: tipo
            });
            reacted = true;
            action = 'added';
        } catch (error) {
            if (error.code === 11000) {
                reacted = true;
                action = 'already_present';
            } else {
                throw error;
            }
        }
    }

    const totalReactions = await Reaction.countDocuments({
        postId: post._id,
        type: tipo
    });

    return {
        postId: post._id,
        type: tipo,
        reacted,
        action,
        totalReactions
    };
};

const crearReporte = async (usuario, datosReporte = {}) => {
    const tiposPermitidos = ['post', 'comment', 'blog', 'user'];
    const targetType = datosReporte.targetType;
    const targetId = datosReporte.targetId;

    if (!targetType || !tiposPermitidos.includes(targetType)) {
        throw new AppError(`targetType debe ser uno de: ${tiposPermitidos.join(', ')}`, 400);
    }

    asegurarObjectId(targetId, 'targetId');

    const motivo = validarLongitudTexto(sanitizarTextoPlano(datosReporte.reason), {
        campo: 'reason',
        min: 5,
        max: 1000,
        requerido: true
    });

    const modelosPorTipo = {
        post: Post,
        comment: Comment,
        blog: Blog,
        user: User
    };

    const existeObjetivo = await modelosPorTipo[targetType].exists({ _id: targetId });
    if (!existeObjetivo) {
        throw new AppError(`El ${targetType} que intentas reportar no existe`, 404);
    }

    const reportePendienteDuplicado = await Report.exists({
        targetType,
        targetId,
        reportedBy: usuario._id,
        status: 'pending'
    });

    if (reportePendienteDuplicado) {
        throw new AppError('Ya tienes un reporte pendiente de revisión sobre este elemento', 409);
    }

    const nuevoReporte = await Report.create({
        targetType,
        targetId,
        reportedBy: usuario._id,
        reason: motivo,
        status: 'pending'
    });

    return nuevoReporte;
};

const obtenerDashboardAutor = async (autorId) => {
    const [blogs, conteoPorEstadoPosts, ultimosPosts, ultimosBorradores] = await Promise.all([
        Blog.find({ ownerId: autorId, status: { $ne: 'archived' } })
            .select('name slug status logoUrl createdAt')
            .sort({ createdAt: -1 }),
        Post.aggregate([
            { $match: { authorId: autorId } },
            { $group: { _id: '$status', total: { $sum: 1 } } }
        ]),
        Post.find({ authorId: autorId, status: 'published' })
            .select('title slug publishedAt updatedAt')
            .sort({ publishedAt: -1 })
            .limit(5),
        Post.find({ authorId: autorId, status: 'draft' })
            .select('title slug updatedAt')
            .sort({ updatedAt: -1 })
            .limit(5)
    ]);

    const todosMisPosts = await Post.find({ authorId: autorId }).select('_id');
    const idsMisPosts = todosMisPosts.map((p) => p._id);

    let resumenComentarios = { total: 0, visible: 0, hidden: 0, pending: 0 };
    let totalLikesRecibidos = 0;
    let comentariosRecientes = [];

    if (idsMisPosts.length > 0) {
        const [agrupadoComentarios, conteoLikes, listaComentariosRecientes] = await Promise.all([
            Comment.aggregate([
                { $match: { postId: { $in: idsMisPosts }, status: { $ne: 'deleted' } } },
                { $group: { _id: '$status', total: { $sum: 1 } } }
            ]),
            Reaction.countDocuments({ postId: { $in: idsMisPosts }, type: 'like' }),
            Comment.find({ postId: { $in: idsMisPosts }, status: { $ne: 'deleted' } })
                .populate('authorId', 'name username avatarUrl')
                .populate('postId', 'title slug')
                .sort({ createdAt: -1 })
                .limit(5)
        ]);

        for (const item of agrupadoComentarios) {
            resumenComentarios[item._id] = item.total;
            resumenComentarios.total += item.total;
        }
        totalLikesRecibidos = conteoLikes;
        comentariosRecientes = listaComentariosRecientes;
    }

    const resumenPosts = {
        total: 0,
        published: 0,
        draft: 0,
        archived: 0,
        hidden: 0
    };

    for (const item of conteoPorEstadoPosts) {
        resumenPosts[item._id] = item.total;
        resumenPosts.total += item.total;
    }

    return {
        summary: {
            blogsCount: blogs.length,
            posts: resumenPosts,
            comments: resumenComentarios,
            reactions: {
                totalLikes: totalLikesRecibidos
            }
        },
        blogs,
        recentPublishedPosts: ultimosPosts,
        recentDrafts: ultimosBorradores,
        recentComments: comentariosRecientes,
        quickActions: [
            { key: 'create_post', method: 'POST', endpoint: '/api/posts', label: 'Crear nuevo borrador' },
            { key: 'create_blog', method: 'POST', endpoint: '/api/blogs', label: 'Configurar nuevo blog' },
            { key: 'my_posts', method: 'GET', endpoint: '/api/me/posts', label: 'Gestionar mis publicaciones' },
            { key: 'moderate_comments', method: 'GET', endpoint: '/api/me/comments', label: 'Moderar comentarios' }
        ]
    };
};

module.exports = {
    listarComentariosPublicos,
    crearComentario,
    listarComentariosDeMisArticulos,
    moderarComentario,
    alternarReaccion,
    crearReporte,
    obtenerDashboardAutor
};
