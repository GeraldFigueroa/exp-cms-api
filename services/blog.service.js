const Blog = require('../models/Blog');
const User = require('../models/User');
const Post = require('../models/Post');
const AppError = require('../utils/appError');
const { sanitizarTextoPlano } = require('../utils/sanitize');
const { generarSlug } = require('../utils/slug');
const {
    asegurarObjectId,
    validarLongitudTexto,
    validarUrlImagen,
    normalizarPaginacion,
    escaparRegex
} = require('../utils/validators');

const normalizarTemaBlog = (theme) => {
    const temaPorDefecto = {
        primaryColor: '#2563eb',
        fontFamily: 'Inter, sans-serif',
        layout: 'standard'
    };

    if (!theme) return temaPorDefecto;

    if (typeof theme === 'string') {
        const limpio = sanitizarTextoPlano(theme).slice(0, 60);
        return { ...temaPorDefecto, preset: limpio || 'default' };
    }

    if (typeof theme === 'object' && !Array.isArray(theme)) {
        return {
            primaryColor: sanitizarTextoPlano(theme.primaryColor || temaPorDefecto.primaryColor).slice(0, 30),
            fontFamily: sanitizarTextoPlano(theme.fontFamily || temaPorDefecto.fontFamily).slice(0, 80),
            layout: sanitizarTextoPlano(theme.layout || temaPorDefecto.layout).slice(0, 40)
        };
    }

    return temaPorDefecto;
};

const obtenerBlogsPublicos = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 50, 10);

    // Ocultar blogs cuyos propietarios han sido desactivados o suspendidos
    const usuariosInactivos = await User.find({ status: { $ne: 'active' } }).select('_id');
    const idsUsuariosInactivos = usuariosInactivos.map((u) => u._id);

    const filtro = {
        status: 'active',
        ownerId: { $nin: idsUsuariosInactivos }
    };

    if (query.q) {
        const regex = new RegExp(escaparRegex(String(query.q).trim()), 'i');
        filtro.$or = [{ name: regex }, { description: regex }, { slug: regex }];
    }

    const [items, total] = await Promise.all([
        Blog.find(filtro)
            .populate('ownerId', 'name username avatarUrl bio')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Blog.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const obtenerBlogPublicoPorSlug = async (slug, query = {}) => {
    const slugNormalizado = generarSlug(String(slug || ''));
    if (!slugNormalizado) {
        throw new AppError('Slug de blog inválido', 400);
    }

    const blog = await Blog.findOne({
        slug: slugNormalizado,
        status: 'active'
    }).populate('ownerId', 'name username avatarUrl bio status createdAt');

    // Política de visibilidad: si el blog no está activo o su propietario fue desactivado, ocultar
    if (!blog || !blog.ownerId || blog.ownerId.status !== 'active') {
        throw new AppError('Blog no encontrado o no disponible públicamente', 404);
    }

    const { page, limit, skip } = normalizarPaginacion(query, 50, 10);

    // RF-05: Mostrar información del blog y SOLO sus publicaciones publicadas
    const filtroPosts = {
        blogId: blog._id,
        authorId: blog.ownerId._id,
        status: 'published'
    };

    const [publicaciones, totalPublicaciones] = await Promise.all([
        Post.find(filtroPosts)
            .select('title slug excerpt coverUrl categoryId tags publishedAt updatedAt')
            .populate('categoryId', 'name slug')
            .sort({ publishedAt: -1 })
            .skip(skip)
            .limit(limit),
        Post.countDocuments(filtroPosts)
    ]);

    const blogObj = blog.toJSON();
    delete blogObj.ownerId.status;

    return {
        blog: blogObj,
        posts: publicaciones,
        postsPagination: {
            total: totalPublicaciones,
            page,
            limit,
            totalPages: totalPublicaciones === 0 ? 0 : Math.ceil(totalPublicaciones / limit),
            hasNextPage: page * limit < totalPublicaciones,
            hasPrevPage: page > 1
        }
    };
};

const obtenerMisBlogs = async (usuarioId) => {
    const blogs = await Blog.find({
        ownerId: usuarioId,
        status: { $ne: 'archived' }
    }).sort({ createdAt: -1 });

    return blogs;
};

const crearBlog = async (usuario, datosBlog = {}) => {
    const nombre = validarLongitudTexto(sanitizarTextoPlano(datosBlog.name), {
        campo: 'name',
        min: 3,
        max: 120,
        requerido: true
    });

    const descripcion = validarLongitudTexto(sanitizarTextoPlano(datosBlog.description), {
        campo: 'description',
        max: 1000,
        requerido: false
    });

    const textoSlug = datosBlog.slug !== undefined && String(datosBlog.slug).trim() !== ''
        ? String(datosBlog.slug)
        : nombre;

    const slugNormalizado = generarSlug(textoSlug);
    if (!slugNormalizado || slugNormalizado.length < 3 || slugNormalizado.length > 100) {
        throw new AppError('El slug del blog debe tener entre 3 y 100 caracteres alfanuméricos válidos', 400);
    }

    // Regla de negocio: el slug del blog debe ser único
    const slugEnUso = await Blog.exists({ slug: slugNormalizado });
    if (slugEnUso) {
        throw new AppError(`El slug '${slugNormalizado}' ya está siendo utilizado por otro blog`, 409);
    }

    const logoRaw = datosBlog.logoUrl !== undefined ? datosBlog.logoUrl : datosBlog.image;
    const logoUrl = validarUrlImagen(logoRaw, 'logoUrl', datosBlog.imageMeta);
    const coverUrl = validarUrlImagen(datosBlog.coverUrl, 'coverUrl', datosBlog.coverMeta);
    const theme = normalizarTemaBlog(datosBlog.theme);

    const nuevoBlog = await Blog.create({
        ownerId: usuario._id,
        name: nombre,
        description: descripcion,
        slug: slugNormalizado,
        logoUrl,
        coverUrl,
        theme,
        status: 'active'
    });

    return nuevoBlog;
};

const actualizarBlogPropio = async (blogId, usuario, datosBlog = {}) => {
    asegurarObjectId(blogId, 'ID de blog');

    const blog = await Blog.findById(blogId);
    if (!blog || blog.status === 'archived') {
        throw new AppError('Blog no encontrado', 404);
    }

    // RF-18 y Seguridad: comprobar propiedad antes de modificar blogs
    if (String(blog.ownerId) !== String(usuario._id)) {
        throw new AppError('No tienes permiso para modificar un blog que no te pertenece', 403);
    }

    if (blog.status === 'suspended') {
        throw new AppError('Este blog se encuentra suspendido por administración y no puede modificarse', 403);
    }

    if (datosBlog.name !== undefined) {
        blog.name = validarLongitudTexto(sanitizarTextoPlano(datosBlog.name), {
            campo: 'name',
            min: 3,
            max: 120,
            requerido: true
        });
    }

    if (datosBlog.description !== undefined) {
        blog.description = validarLongitudTexto(sanitizarTextoPlano(datosBlog.description), {
            campo: 'description',
            max: 1000,
            requerido: false
        });
    }

    if (datosBlog.slug !== undefined) {
        const nuevoSlug = generarSlug(String(datosBlog.slug));
        if (!nuevoSlug || nuevoSlug.length < 3 || nuevoSlug.length > 100) {
            throw new AppError('El slug del blog debe tener entre 3 y 100 caracteres válidos', 400);
        }
        if (nuevoSlug !== blog.slug) {
            const duplicado = await Blog.exists({ slug: nuevoSlug, _id: { $ne: blog._id } });
            if (duplicado) {
                throw new AppError(`El slug '${nuevoSlug}' ya está en uso por otro blog`, 409);
            }
            blog.slug = nuevoSlug;
        }
    }

    if (datosBlog.logoUrl !== undefined || datosBlog.image !== undefined) {
        const logoRaw = datosBlog.logoUrl !== undefined ? datosBlog.logoUrl : datosBlog.image;
        blog.logoUrl = validarUrlImagen(logoRaw, 'logoUrl', datosBlog.imageMeta);
    }

    if (datosBlog.coverUrl !== undefined) {
        blog.coverUrl = validarUrlImagen(datosBlog.coverUrl, 'coverUrl', datosBlog.coverMeta);
    }

    if (datosBlog.theme !== undefined) {
        blog.theme = normalizarTemaBlog(datosBlog.theme);
    }

    if (datosBlog.status !== undefined) {
        if (!['active', 'inactive'].includes(datosBlog.status)) {
            throw new AppError('El estado configurable por el propietario debe ser active o inactive', 400);
        }
        blog.status = datosBlog.status;
    }

    await blog.save();
    return blog;
};

const archivarBlogPropio = async (blogId, usuario) => {
    asegurarObjectId(blogId, 'ID de blog');

    const blog = await Blog.findById(blogId);
    if (!blog || blog.status === 'archived') {
        throw new AppError('Blog no encontrado', 404);
    }

    if (String(blog.ownerId) !== String(usuario._id)) {
        throw new AppError('No tienes permiso para archivar un blog que no te pertenece', 403);
    }

    blog.status = 'archived';
    await blog.save();
    return blog;
};

module.exports = {
    obtenerBlogsPublicos,
    obtenerBlogPublicoPorSlug,
    obtenerMisBlogs,
    crearBlog,
    actualizarBlogPropio,
    archivarBlogPropio
};
