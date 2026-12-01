const User = require('../models/User');
const Blog = require('../models/Blog');
const Post = require('../models/Post');
const Category = require('../models/Category');
const Comment = require('../models/Comment');
const Reaction = require('../models/Reaction');
const Report = require('../models/Report');
const AppError = require('../utils/appError');
const { sanitizarTextoPlano } = require('../utils/sanitize');
const { validarRequisitosParaPublicar } = require('./post.service');
const {
    asegurarObjectId,
    validarLongitudTexto,
    normalizarPaginacion,
    escaparRegex
} = require('../utils/validators');

const mapearConteoPorCampo = (arregloAgrupado, clavesEsperadas) => {
    const resultado = { total: 0 };
    for (const clave of clavesEsperadas) {
        resultado[clave] = 0;
    }
    for (const item of arregloAgrupado) {
        if (item._id !== null && item._id !== undefined) {
            resultado[item._id] = item.total;
        }
        resultado.total += item.total;
    }
    return resultado;
};

const obtenerMetricasGenerales = async () => {
    const [
        usuariosPorEstado,
        usuariosPorRol,
        blogsPorEstado,
        postsPorEstado,
        categoriasPorEstado,
        comentariosPorEstado,
        totalReacciones,
        reportesPorEstado
    ] = await Promise.all([
        User.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
        User.aggregate([{ $group: { _id: '$role', total: { $sum: 1 } } }]),
        Blog.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
        Post.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
        Category.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
        Comment.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
        Reaction.countDocuments(),
        Report.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }])
    ]);

    return {
        users: {
            byStatus: mapearConteoPorCampo(usuariosPorEstado, ['active', 'inactive', 'suspended']),
            byRole: mapearConteoPorCampo(usuariosPorRol, ['reader', 'author', 'admin'])
        },
        blogs: mapearConteoPorCampo(blogsPorEstado, ['active', 'inactive', 'archived', 'suspended']),
        posts: mapearConteoPorCampo(postsPorEstado, ['published', 'draft', 'archived', 'hidden']),
        categories: mapearConteoPorCampo(categoriasPorEstado, ['active', 'inactive']),
        comments: mapearConteoPorCampo(comentariosPorEstado, ['visible', 'hidden', 'pending', 'deleted']),
        reactions: {
            total: totalReacciones
        },
        reports: mapearConteoPorCampo(reportesPorEstado, ['pending', 'reviewed', 'resolved', 'dismissed'])
    };
};

const listarUsuarios = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 100, 20);
    const filtro = {};

    if (query.role && ['reader', 'author', 'admin'].includes(query.role)) {
        filtro.role = query.role;
    }

    if (query.status && ['active', 'inactive', 'suspended'].includes(query.status)) {
        filtro.status = query.status;
    }

    if (query.q) {
        const regex = new RegExp(escaparRegex(String(query.q).trim()), 'i');
        filtro.$or = [{ name: regex }, { username: regex }, { email: regex }];
    }

    const [items, total] = await Promise.all([
        User.find(filtro).sort({ createdAt: -1 }).skip(skip).limit(limit),
        User.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const gestionarUsuario = async (targetUserId, adminActual, datos = {}) => {
    asegurarObjectId(targetUserId, 'ID de usuario');

    const usuario = await User.findById(targetUserId);
    if (!usuario) {
        throw new AppError('Usuario no encontrado', 404);
    }

    const esMismaCuenta = String(usuario._id) === String(adminActual._id);

    if (datos.status !== undefined) {
        const estadosValidos = ['active', 'inactive', 'suspended'];
        if (!estadosValidos.includes(datos.status)) {
            throw new AppError(`Estado de usuario inválido. Usa: ${estadosValidos.join(', ')}`, 400);
        }
        if (esMismaCuenta && datos.status !== 'active') {
            throw new AppError('No puedes desactivar o suspender tu propia cuenta de administrador', 400);
        }
        usuario.status = datos.status;
    }

    if (datos.role !== undefined) {
        const rolesValidos = ['reader', 'author', 'admin'];
        if (!rolesValidos.includes(datos.role)) {
            throw new AppError(`Rol inválido. Usa: ${rolesValidos.join(', ')}`, 400);
        }
        if (esMismaCuenta && datos.role !== 'admin') {
            throw new AppError('No puedes retirar el rol de administrador de tu propia cuenta', 400);
        }
        usuario.role = datos.role;
    }

    await usuario.save();
    return usuario;
};

const listarBlogsAdmin = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 100, 20);
    const filtro = {};

    if (query.status && ['active', 'inactive', 'archived', 'suspended'].includes(query.status)) {
        filtro.status = query.status;
    }

    if (query.q) {
        const regex = new RegExp(escaparRegex(String(query.q).trim()), 'i');
        filtro.$or = [{ name: regex }, { slug: regex }];
    }

    const [items, total] = await Promise.all([
        Blog.find(filtro)
            .populate('ownerId', 'name username email status')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Blog.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const moderarEstadoBlog = async (blogId, datos = {}) => {
    asegurarObjectId(blogId, 'ID de blog');

    const estadosValidos = ['active', 'inactive', 'archived', 'suspended'];
    if (!datos.status || !estadosValidos.includes(datos.status)) {
        throw new AppError(`Debes indicar un estado válido: ${estadosValidos.join(', ')}`, 400);
    }

    const blog = await Blog.findById(blogId);
    if (!blog) {
        throw new AppError('Blog no encontrado', 404);
    }

    // Desactivar el blog oculta su contenido público automáticamente sin romper referencias en posts
    blog.status = datos.status;
    await blog.save();
    return blog;
};

const listarPublicacionesAdmin = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 100, 20);
    const filtro = {};

    if (query.status && ['draft', 'published', 'archived', 'hidden'].includes(query.status)) {
        filtro.status = query.status;
    }

    if (query.q) {
        const regex = new RegExp(escaparRegex(String(query.q).trim()), 'i');
        filtro.$or = [{ title: regex }, { slug: regex }];
    }

    const [items, total] = await Promise.all([
        Post.find(filtro)
            .select('blogId authorId title slug excerpt categoryId tags status publishedAt updatedAt createdAt')
            .populate('authorId', 'name username email status')
            .populate('blogId', 'name slug status')
            .populate('categoryId', 'name slug status')
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(limit),
        Post.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const moderarEstadoPublicacion = async (postId, datos = {}) => {
    asegurarObjectId(postId, 'ID de publicación');

    const estadosValidos = ['draft', 'published', 'archived', 'hidden'];
    if (!datos.status || !estadosValidos.includes(datos.status)) {
        throw new AppError(`Debes proporcionar un estado válido: ${estadosValidos.join(', ')}`, 400);
    }

    const publicacion = await Post.findById(postId);
    if (!publicacion) {
        throw new AppError('Publicación no encontrada', 404);
    }

    if (datos.status === 'published') {
        validarRequisitosParaPublicar(publicacion.title, publicacion.content);
        if (!publicacion.publishedAt) {
            publicacion.publishedAt = new Date();
        }
    }

    publicacion.status = datos.status;
    await publicacion.save();
    return publicacion;
};

const listarComentariosAdmin = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 100, 20);
    const filtro = {};

    if (query.status && ['visible', 'hidden', 'pending', 'deleted'].includes(query.status)) {
        filtro.status = query.status;
    }

    if (query.postId) {
        asegurarObjectId(query.postId, 'postId');
        filtro.postId = query.postId;
    }

    const [items, total] = await Promise.all([
        Comment.find(filtro)
            .populate('authorId', 'name username email status')
            .populate('postId', 'title slug status')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Comment.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const moderarComentarioAdmin = async (commentId, datos = {}) => {
    asegurarObjectId(commentId, 'ID de comentario');

    const estadosValidos = ['visible', 'hidden', 'pending', 'deleted'];
    if (!datos.status || !estadosValidos.includes(datos.status)) {
        throw new AppError(`Estado inválido. Valores permitidos: ${estadosValidos.join(', ')}`, 400);
    }

    const comentario = await Comment.findById(commentId);
    if (!comentario) {
        throw new AppError('Comentario no encontrado', 404);
    }

    comentario.status = datos.status;
    await comentario.save();
    return comentario;
};

const listarReportesAdmin = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 100, 20);
    const filtro = {};

    if (query.status && ['pending', 'reviewed', 'resolved', 'dismissed'].includes(query.status)) {
        filtro.status = query.status;
    }

    if (query.targetType && ['post', 'comment', 'blog', 'user'].includes(query.targetType)) {
        filtro.targetType = query.targetType;
    }

    const [items, total] = await Promise.all([
        Report.find(filtro)
            .populate('reportedBy', 'name username email')
            .populate('resolvedBy', 'name username')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Report.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const actualizarReporteAdmin = async (reportId, adminId, datos = {}) => {
    asegurarObjectId(reportId, 'ID de reporte');

    const estadosValidos = ['pending', 'reviewed', 'resolved', 'dismissed'];
    if (!datos.status || !estadosValidos.includes(datos.status)) {
        throw new AppError(`Estado de reporte inválido. Usa: ${estadosValidos.join(', ')}`, 400);
    }

    const reporte = await Report.findById(reportId);
    if (!reporte) {
        throw new AppError('Reporte no encontrado', 404);
    }

    reporte.status = datos.status;
    if (datos.resolutionNote !== undefined) {
        reporte.resolutionNote = validarLongitudTexto(sanitizarTextoPlano(datos.resolutionNote), {
            campo: 'resolutionNote',
            max: 1000,
            requerido: false
        });
    }

    if (['resolved', 'dismissed'].includes(datos.status)) {
        reporte.resolvedBy = adminId;
    }

    await reporte.save();
    return reporte;
};

module.exports = {
    obtenerMetricasGenerales,
    listarUsuarios,
    gestionarUsuario,
    listarBlogsAdmin,
    moderarEstadoBlog,
    listarPublicacionesAdmin,
    moderarEstadoPublicacion,
    listarComentariosAdmin,
    moderarComentarioAdmin,
    listarReportesAdmin,
    actualizarReporteAdmin
};
