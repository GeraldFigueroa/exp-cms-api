const Post = require('../models/Post');
const Blog = require('../models/Blog');
const User = require('../models/User');
const Category = require('../models/Category');
const Comment = require('../models/Comment');
const Reaction = require('../models/Reaction');
const AppError = require('../utils/appError');
const {
    sanitizarTextoPlano,
    sanitizarHtmlEnriquecido,
    extraerResumenDeContenido
} = require('../utils/sanitize');
const {
    generarSlug,
    normalizarEtiquetas,
    obtenerSlugUnico
} = require('../utils/slug');
const {
    esObjectIdValido,
    asegurarObjectId,
    validarLongitudTexto,
    validarUrlImagen,
    normalizarPaginacion,
    escaparRegex
} = require('../utils/validators');

const MIN_TITULO_PUBLICACION = 5;
const MIN_CONTENIDO_PUBLICACION = 20;

const validarRequisitosParaPublicar = (titulo, contenidoHtml) => {
    const tituloLimpio = sanitizarTextoPlano(titulo);
    const contenidoPlano = sanitizarTextoPlano(contenidoHtml);

    if (tituloLimpio.length < MIN_TITULO_PUBLICACION) {
        throw new AppError(
            `Para publicar el artículo, el título debe tener al menos ${MIN_TITULO_PUBLICACION} caracteres`,
            400
        );
    }

    if (contenidoPlano.length < MIN_CONTENIDO_PUBLICACION) {
        throw new AppError(
            `Para publicar el artículo, el contenido debe tener al menos ${MIN_CONTENIDO_PUBLICACION} caracteres de texto legible`,
            400
        );
    }
};

const obtenerIdsEntidadesNoVisibles = async () => {
    const [usuariosNoActivos, blogsNoActivos] = await Promise.all([
        User.find({ status: { $ne: 'active' } }).select('_id'),
        Blog.find({ status: { $ne: 'active' } }).select('_id')
    ]);

    return {
        idsUsuariosNoActivos: usuariosNoActivos.map((u) => u._id),
        idsBlogsNoActivos: blogsNoActivos.map((b) => b._id)
    };
};

const adjuntarConteosInteraccion = async (listaPosts) => {
    if (!listaPosts || listaPosts.length === 0) return [];

    const idsPosts = listaPosts.map((p) => p._id);

    const [conteosReacciones, conteosComentarios] = await Promise.all([
        Reaction.aggregate([
            { $match: { postId: { $in: idsPosts } } },
            { $group: { _id: '$postId', total: { $sum: 1 } } }
        ]),
        Comment.aggregate([
            { $match: { postId: { $in: idsPosts }, status: 'visible' } },
            { $group: { _id: '$postId', total: { $sum: 1 } } }
        ])
    ]);

    const mapaReacciones = new Map(conteosReacciones.map((r) => [String(r._id), r.total]));
    const mapaComentarios = new Map(conteosComentarios.map((c) => [String(c._id), c.total]));

    return listaPosts.map((doc) => {
        const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
        const clave = String(obj._id);
        return {
            ...obj,
            metrics: {
                likesCount: mapaReacciones.get(clave) || 0,
                commentsCount: mapaComentarios.get(clave) || 0
            }
        };
    });
};

const resolverBlogParaAutor = async (autorId, blogIdSolicitado) => {
    if (blogIdSolicitado) {
        asegurarObjectId(blogIdSolicitado, 'blogId');
        const blog = await Blog.findById(blogIdSolicitado);
        if (!blog || blog.status === 'archived') {
            throw new AppError('El blog especificado no existe', 404);
        }
        if (String(blog.ownerId) !== String(autorId)) {
            throw new AppError('No puedes publicar en un blog que no te pertenece', 403);
        }
        if (blog.status === 'suspended') {
            throw new AppError('El blog se encuentra suspendido', 403);
        }
        return blog;
    }

    const blogPropio = await Blog.findOne({
        ownerId: autorId,
        status: { $in: ['active', 'inactive'] }
    }).sort({ createdAt: 1 });

    if (!blogPropio) {
        throw new AppError(
            'Debes crear y configurar un blog antes de registrar publicaciones (POST /api/blogs)',
            400
        );
    }

    return blogPropio;
};

const resolverCategoriaValida = async (categoryInput) => {
    if (categoryInput === undefined || categoryInput === null || categoryInput === '') {
        return null;
    }

    let categoria = null;
    if (esObjectIdValido(String(categoryInput))) {
        categoria = await Category.findOne({ _id: categoryInput, status: 'active' });
    } else {
        const slugCat = generarSlug(String(categoryInput));
        if (slugCat) {
            categoria = await Category.findOne({ slug: slugCat, status: 'active' });
        }
    }

    if (!categoria) {
        throw new AppError('La categoría seleccionada no existe o se encuentra inactiva', 400);
    }

    return categoria._id;
};

const obtenerPublicacionesPublicas = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 50, 10);
    const { idsUsuariosNoActivos, idsBlogsNoActivos } = await obtenerIdsEntidadesNoVisibles();

    // Reglas de negocio: solo publicaciones publicadas cuyo blog y autor estén activos
    const filtro = {
        status: 'published'
    };

    if (idsUsuariosNoActivos.length > 0) {
        filtro.authorId = { $nin: idsUsuariosNoActivos };
    }
    if (idsBlogsNoActivos.length > 0) {
        filtro.blogId = { $nin: idsBlogsNoActivos };
    }

    // RF-13: Búsqueda por título (parámetros soportados: q, search, title)
    const textoBusqueda = query.title || query.q || query.search;
    if (textoBusqueda && String(textoBusqueda).trim() !== '') {
        const regexTitulo = new RegExp(escaparRegex(String(textoBusqueda).trim()), 'i');
        if (query.title) {
            filtro.title = regexTitulo;
        } else {
            filtro.$or = [{ title: regexTitulo }, { excerpt: regexTitulo }];
        }
    }

    // Filtro por autor (username o ObjectId)
    if (query.author) {
        const valorAutor = String(query.author).trim();
        let autorDoc = null;
        if (esObjectIdValido(valorAutor)) {
            autorDoc = await User.findOne({ _id: valorAutor, status: 'active' }).select('_id');
        } else {
            autorDoc = await User.findOne({ username: valorAutor.toLowerCase(), status: 'active' }).select('_id');
        }

        if (!autorDoc) {
            return { items: [], total: 0, page, limit };
        }
        filtro.authorId = autorDoc._id;
    }

    // Filtro por blog (slug o ObjectId)
    if (query.blog) {
        const valorBlog = String(query.blog).trim();
        let blogDoc = null;
        if (esObjectIdValido(valorBlog)) {
            blogDoc = await Blog.findOne({ _id: valorBlog, status: 'active' }).select('_id ownerId');
        } else {
            blogDoc = await Blog.findOne({ slug: generarSlug(valorBlog), status: 'active' }).select('_id ownerId');
        }

        if (!blogDoc || idsUsuariosNoActivos.some((id) => String(id) === String(blogDoc.ownerId))) {
            return { items: [], total: 0, page, limit };
        }
        filtro.blogId = blogDoc._id;
    }

    // Filtro por categoría (slug o ObjectId)
    if (query.category) {
        const valorCat = String(query.category).trim();
        let catDoc = null;
        if (esObjectIdValido(valorCat)) {
            catDoc = await Category.findOne({ _id: valorCat, status: 'active' }).select('_id');
        } else {
            catDoc = await Category.findOne({ slug: generarSlug(valorCat), status: 'active' }).select('_id');
        }

        if (!catDoc) {
            return { items: [], total: 0, page, limit };
        }
        filtro.categoryId = catDoc._id;
    }

    // Filtro por etiqueta normalizada
    if (query.tag) {
        const tagNormalizada = generarSlug(String(query.tag));
        if (!tagNormalizada) {
            return { items: [], total: 0, page, limit };
        }
        filtro.tags = tagNormalizada;
    }

    const ordenFecha = query.sort === 'oldest' ? { publishedAt: 1 } : { publishedAt: -1 };

    const [publicaciones, total] = await Promise.all([
        Post.find(filtro)
            .select('blogId authorId title slug excerpt coverUrl categoryId tags status publishedAt updatedAt')
            .populate('authorId', 'name username avatarUrl bio')
            .populate('blogId', 'name slug logoUrl')
            .populate('categoryId', 'name slug')
            .sort(ordenFecha)
            .skip(skip)
            .limit(limit),
        Post.countDocuments(filtro)
    ]);

    const itemsConMetricas = await adjuntarConteosInteraccion(publicaciones);

    return {
        items: itemsConMetricas,
        total,
        page,
        limit
    };
};

const obtenerDetallePublicoPorSlug = async (slug, usuarioAutenticado = null) => {
    const slugNormalizado = generarSlug(String(slug || ''));
    if (!slugNormalizado) {
        throw new AppError('Slug de publicación inválido', 400);
    }

    const publicacion = await Post.findOne({
        slug: slugNormalizado,
        status: 'published'
    })
        .populate('authorId', 'name username avatarUrl bio status')
        .populate('blogId', 'name description slug logoUrl coverUrl theme status')
        .populate('categoryId', 'name slug description status');

    if (
        !publicacion ||
        !publicacion.authorId ||
        publicacion.authorId.status !== 'active' ||
        !publicacion.blogId ||
        publicacion.blogId.status !== 'active'
    ) {
        throw new AppError('Artículo no encontrado o no disponible públicamente', 404);
    }

    const usuariosNoActivos = await User.find({ status: { $ne: 'active' } }).select('_id');
    const idsUsuariosNoActivos = usuariosNoActivos.map((u) => u._id);

    const filtroComentarios = {
        postId: publicacion._id,
        status: 'visible',
        authorId: { $nin: idsUsuariosNoActivos }
    };

    const promesas = [
        Comment.find(filtroComentarios)
            .populate('authorId', 'name username avatarUrl')
            .sort({ createdAt: -1 })
            .limit(50),
        Comment.countDocuments(filtroComentarios),
        Reaction.countDocuments({ postId: publicacion._id, type: 'like' })
    ];

    if (usuarioAutenticado) {
        promesas.push(
            Reaction.exists({
                postId: publicacion._id,
                userId: usuarioAutenticado._id,
                type: 'like'
            })
        );
    }

    const [comentarios, totalComentarios, totalLikes, reaccionUsuario] = await Promise.all(promesas);

    const postObj = publicacion.toJSON();
    delete postObj.authorId.status;
    delete postObj.blogId.status;
    if (postObj.categoryId && postObj.categoryId.status !== 'active') {
        postObj.categoryId = null;
    } else if (postObj.categoryId) {
        delete postObj.categoryId.status;
    }

    return {
        ...postObj,
        metrics: {
            likesCount: totalLikes,
            commentsCount: totalComentarios
        },
        viewerState: {
            hasLiked: Boolean(reaccionUsuario)
        },
        comments: comentarios
    };
};

const obtenerMisPublicaciones = async (autorId, query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 50, 10);
    const filtro = { authorId: autorId };

    if (query.status) {
        const estadosPermitidos = ['draft', 'published', 'archived', 'hidden'];
        if (!estadosPermitidos.includes(query.status)) {
            throw new AppError(
                `Filtro de estado inválido. Valores permitidos: ${estadosPermitidos.join(', ')}`,
                400
            );
        }
        filtro.status = query.status;
    } else {
        // Por defecto mostrar todos menos archivados salvo que se pida explícitamente o includeArchived=true
        if (String(query.includeArchived).toLowerCase() !== 'true') {
            filtro.status = { $ne: 'archived' };
        }
    }

    if (query.blogId) {
        asegurarObjectId(query.blogId, 'blogId');
        filtro.blogId = query.blogId;
    }

    if (query.q) {
        const regex = new RegExp(escaparRegex(String(query.q).trim()), 'i');
        filtro.$or = [{ title: regex }, { excerpt: regex }];
    }

    const [publicaciones, total] = await Promise.all([
        Post.find(filtro)
            .populate('blogId', 'name slug status')
            .populate('categoryId', 'name slug status')
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(limit),
        Post.countDocuments(filtro)
    ]);

    const itemsConMetricas = await adjuntarConteosInteraccion(publicaciones);

    return {
        items: itemsConMetricas,
        total,
        page,
        limit
    };
};

const obtenerMiPublicacionPorId = async (postId, autorId) => {
    asegurarObjectId(postId, 'ID de publicación');

    const publicacion = await Post.findById(postId)
        .populate('blogId', 'name slug status')
        .populate('categoryId', 'name slug status');

    if (!publicacion) {
        throw new AppError('Publicación no encontrada', 404);
    }

    if (String(publicacion.authorId) !== String(autorId)) {
        throw new AppError('Solo puedes consultar en modo edición tus propias publicaciones', 403);
    }

    return publicacion;
};

const crearPublicacion = async (autor, datosPost = {}) => {
    const blog = await resolverBlogParaAutor(autor._id, datosPost.blogId);

    const titulo = validarLongitudTexto(sanitizarTextoPlano(datosPost.title), {
        campo: 'title',
        min: 2,
        max: 200,
        requerido: true
    });

    const contenidoSanitizado = datosPost.content !== undefined
        ? sanitizarHtmlEnriquecido(datosPost.content)
        : '';

    if (contenidoSanitizado.length > 150000) {
        throw new AppError('El contenido del artículo excede la longitud máxima permitida (150,000 caracteres)', 400);
    }

    const tieneSlugPersonalizado = datosPost.slug !== undefined && String(datosPost.slug).trim() !== '';
    const slug = await obtenerSlugUnico(
        Post,
        tieneSlugPersonalizado ? String(datosPost.slug) : titulo,
        {
            esPersonalizado: tieneSlugPersonalizado,
            nombreEntidad: 'artículo'
        }
    );

    const excerpt = datosPost.excerpt !== undefined && String(datosPost.excerpt).trim() !== ''
        ? validarLongitudTexto(sanitizarTextoPlano(datosPost.excerpt), {
            campo: 'excerpt',
            max: 500,
            requerido: false
        })
        : extraerResumenDeContenido(contenidoSanitizado);

    const coverUrl = validarUrlImagen(datosPost.coverUrl, 'coverUrl', datosPost.imageMeta);
    const categoryId = await resolverCategoriaValida(datosPost.categoryId ?? datosPost.category);
    const tags = normalizarEtiquetas(datosPost.tags);

    const publicarInmediatamente = datosPost.status === 'published' || datosPost.publish === true;

    let estadoInicial = 'draft';
    let fechaPublicacion = null;

    if (publicarInmediatamente) {
        if (blog.status !== 'active') {
            throw new AppError('No se puede publicar un artículo en un blog inactivo', 400);
        }
        validarRequisitosParaPublicar(titulo, contenidoSanitizado);
        estadoInicial = 'published';
        fechaPublicacion = new Date();
    }

    const nuevaPublicacion = await Post.create({
        blogId: blog._id,
        authorId: autor._id,
        title: titulo,
        slug,
        excerpt,
        content: contenidoSanitizado,
        coverUrl,
        categoryId,
        tags,
        status: estadoInicial,
        publishedAt: fechaPublicacion
    });

    return nuevaPublicacion;
};

const actualizarPublicacionPropia = async (postId, autor, datosPost = {}) => {
    asegurarObjectId(postId, 'ID de publicación');

    const publicacion = await Post.findById(postId);
    if (!publicacion) {
        throw new AppError('Publicación no encontrada', 404);
    }

    // Regla de negocio: un autor solo puede editar contenido propio
    if (String(publicacion.authorId) !== String(autor._id)) {
        throw new AppError('No tienes permiso para editar una publicación que no te pertenece', 403);
    }

    if (publicacion.status === 'hidden') {
        throw new AppError('Esta publicación ha sido ocultada por moderación y no puede editarse directamente', 403);
    }

    if (datosPost.blogId !== undefined && String(datosPost.blogId) !== String(publicacion.blogId)) {
        const nuevoBlog = await resolverBlogParaAutor(autor._id, datosPost.blogId);
        publicacion.blogId = nuevoBlog._id;
    }

    if (datosPost.title !== undefined) {
        publicacion.title = validarLongitudTexto(sanitizarTextoPlano(datosPost.title), {
            campo: 'title',
            min: 2,
            max: 200,
            requerido: true
        });
    }

    if (datosPost.content !== undefined) {
        const contenidoSanitizado = sanitizarHtmlEnriquecido(datosPost.content);
        if (contenidoSanitizado.length > 150000) {
            throw new AppError('El contenido del artículo excede los 150,000 caracteres', 400);
        }
        publicacion.content = contenidoSanitizado;

        // Actualizar extracto automático si no tenía uno personalizado y no se envió excerpt explícito
        if (datosPost.excerpt === undefined && !publicacion.excerpt) {
            publicacion.excerpt = extraerResumenDeContenido(contenidoSanitizado);
        }
    }

    if (datosPost.excerpt !== undefined) {
        publicacion.excerpt = validarLongitudTexto(sanitizarTextoPlano(datosPost.excerpt), {
            campo: 'excerpt',
            max: 500,
            requerido: false
        });
    }

    if (datosPost.slug !== undefined && String(datosPost.slug).trim() !== '') {
        const slugCandidato = generarSlug(String(datosPost.slug));
        if (slugCandidato !== publicacion.slug) {
            publicacion.slug = await obtenerSlugUnico(Post, slugCandidato, {
                excludeId: publicacion._id,
                esPersonalizado: true,
                nombreEntidad: 'artículo'
            });
        }
    }

    if (datosPost.coverUrl !== undefined) {
        publicacion.coverUrl = validarUrlImagen(datosPost.coverUrl, 'coverUrl', datosPost.imageMeta);
    }

    if (datosPost.categoryId !== undefined || datosPost.category !== undefined) {
        const catEntrada = datosPost.categoryId !== undefined ? datosPost.categoryId : datosPost.category;
        publicacion.categoryId = await resolverCategoriaValida(catEntrada);
    }

    if (datosPost.tags !== undefined) {
        publicacion.tags = normalizarEtiquetas(datosPost.tags);
    }

    // Permitir restaurar un artículo archivado a borrador durante la edición si el autor envía status='draft'
    if (datosPost.status === 'draft' && publicacion.status === 'archived') {
        publicacion.status = 'draft';
    }

    // Si la publicación ya está publicada, validar que tras editar siga cumpliendo título y contenido mínimos
    if (publicacion.status === 'published') {
        validarRequisitosParaPublicar(publicacion.title, publicacion.content);
    }

    // Regla de negocio crítica: editar el artículo NO debe borrar publishedAt original
    await publicacion.save();
    return publicacion;
};

const cambiarEstadoPublicacion = async (postId, autor, datosAccion = {}) => {
    asegurarObjectId(postId, 'ID de publicación');

    const publicacion = await Post.findById(postId);
    if (!publicacion) {
        throw new AppError('Publicación no encontrada', 404);
    }

    // Regla de negocio: un autor solo puede publicar/despublicar contenido propio
    if (String(publicacion.authorId) !== String(autor._id)) {
        throw new AppError('No tienes permiso para cambiar el estado de publicación de este artículo', 403);
    }

    if (publicacion.status === 'hidden') {
        throw new AppError('Esta publicación fue ocultada por moderación administrativa', 403);
    }

    let debePublicar;
    if (typeof datosAccion.publish === 'boolean') {
        debePublicar = datosAccion.publish;
    } else if (datosAccion.action === 'publish' || datosAccion.status === 'published') {
        debePublicar = true;
    } else if (datosAccion.action === 'unpublish' || datosAccion.status === 'draft') {
        debePublicar = false;
    } else {
        // Alternar si no se envió parámetro explícito
        debePublicar = publicacion.status !== 'published';
    }

    if (debePublicar) {
        const blog = await Blog.findById(publicacion.blogId);
        if (!blog || blog.status !== 'active') {
            throw new AppError('El blog asociado debe estar activo para publicar artículos', 400);
        }

        validarRequisitosParaPublicar(publicacion.title, publicacion.content);

        if (!publicacion.excerpt) {
            publicacion.excerpt = extraerResumenDeContenido(publicacion.content);
        }

        publicacion.status = 'published';
        // Regla de negocio: registrar fecha al publicar por primera vez; preservar la original en futuras ediciones
        if (!publicacion.publishedAt) {
            publicacion.publishedAt = new Date();
        }
    } else {
        publicacion.status = 'draft';
    }

    await publicacion.save();
    return publicacion;
};

const archivarPublicacionPropia = async (postId, autor) => {
    asegurarObjectId(postId, 'ID de publicación');

    const publicacion = await Post.findById(postId);
    if (!publicacion) {
        throw new AppError('Publicación no encontrada', 404);
    }

    // Regla de negocio: un autor solo puede archivar contenido propio
    if (String(publicacion.authorId) !== String(autor._id)) {
        throw new AppError('No tienes permiso para archivar una publicación que no te pertenece', 403);
    }

    // RF-11: Borrado lógico (archivado) preservando integridad referencial
    publicacion.status = 'archived';
    await publicacion.save();

    return publicacion;
};

module.exports = {
    MIN_TITULO_PUBLICACION,
    MIN_CONTENIDO_PUBLICACION,
    validarRequisitosParaPublicar,
    obtenerPublicacionesPublicas,
    obtenerDetallePublicoPorSlug,
    obtenerMisPublicaciones,
    obtenerMiPublicacionPorId,
    crearPublicacion,
    actualizarPublicacionPropia,
    cambiarEstadoPublicacion,
    archivarPublicacionPropia
};
