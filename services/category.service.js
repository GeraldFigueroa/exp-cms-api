const Category = require('../models/Category');
const Post = require('../models/Post');
const AppError = require('../utils/appError');
const { sanitizarTextoPlano } = require('../utils/sanitize');
const { generarSlug, normalizarNombreCategoria } = require('../utils/slug');
const {
    asegurarObjectId,
    validarLongitudTexto,
    normalizarPaginacion,
    escaparRegex
} = require('../utils/validators');

const obtenerCategoriasPublicas = async () => {
    const categorias = await Category.find({ status: 'active' }).sort({ name: 1 });
    return categorias;
};

const obtenerCategoriaPorSlug = async (slug) => {
    const slugNormalizado = generarSlug(String(slug || ''));
    if (!slugNormalizado) {
        throw new AppError('Slug de categoría inválido', 400);
    }

    const categoria = await Category.findOne({
        slug: slugNormalizado,
        status: 'active'
    });

    if (!categoria) {
        throw new AppError('Categoría no encontrada', 404);
    }

    return categoria;
};

const obtenerCategoriasAdmin = async (query = {}) => {
    const { page, limit, skip } = normalizarPaginacion(query, 100, 20);
    const filtro = {};

    if (query.status && ['active', 'inactive'].includes(query.status)) {
        filtro.status = query.status;
    }

    if (query.q) {
        const regex = new RegExp(escaparRegex(String(query.q).trim()), 'i');
        filtro.$or = [{ name: regex }, { slug: regex }];
    }

    const [items, total] = await Promise.all([
        Category.find(filtro).sort({ name: 1 }).skip(skip).limit(limit),
        Category.countDocuments(filtro)
    ]);

    return { items, total, page, limit };
};

const crearCategoria = async (datosCategoria = {}) => {
    const nombreNormalizado = normalizarNombreCategoria(
        validarLongitudTexto(datosCategoria.name, {
            campo: 'name',
            min: 2,
            max: 80,
            requerido: true
        })
    );

    const slugBase = datosCategoria.slug ? String(datosCategoria.slug) : nombreNormalizado;
    const slugNormalizado = generarSlug(slugBase);

    if (!slugNormalizado || slugNormalizado.length < 2) {
        throw new AppError('El nombre o slug de la categoría no genera un identificador válido', 400);
    }

    // Regla de negocio: categorías normalizadas para evitar duplicados inconsistentes
    const duplicada = await Category.findOne({
        $or: [
            { slug: slugNormalizado },
            { name: { $regex: new RegExp(`^${escaparRegex(nombreNormalizado)}$`, 'i') } }
        ]
    });

    if (duplicada) {
        throw new AppError('Ya existe una categoría con ese nombre o slug', 409);
    }

    const descripcion = validarLongitudTexto(sanitizarTextoPlano(datosCategoria.description), {
        campo: 'description',
        max: 500,
        requerido: false
    });

    const estado = datosCategoria.status && ['active', 'inactive'].includes(datosCategoria.status)
        ? datosCategoria.status
        : 'active';

    const nuevaCategoria = await Category.create({
        name: nombreNormalizado,
        slug: slugNormalizado,
        description: descripcion,
        status: estado
    });

    return nuevaCategoria;
};

const actualizarCategoria = async (id, datosCategoria = {}) => {
    asegurarObjectId(id, 'ID de categoría');

    const categoria = await Category.findById(id);
    if (!categoria) {
        throw new AppError('Categoría no encontrada', 404);
    }

    if (datosCategoria.name !== undefined) {
        const nuevoNombre = normalizarNombreCategoria(
            validarLongitudTexto(datosCategoria.name, {
                campo: 'name',
                min: 2,
                max: 80,
                requerido: true
            })
        );

        const duplicadoNombre = await Category.findOne({
            _id: { $ne: categoria._id },
            name: { $regex: new RegExp(`^${escaparRegex(nuevoNombre)}$`, 'i') }
        });

        if (duplicadoNombre) {
            throw new AppError('Ya existe otra categoría con ese nombre', 409);
        }

        categoria.name = nuevoNombre;
    }

    if (datosCategoria.slug !== undefined) {
        const nuevoSlug = generarSlug(String(datosCategoria.slug));
        if (!nuevoSlug || nuevoSlug.length < 2) {
            throw new AppError('El slug proporcionado no es válido', 400);
        }

        const duplicadoSlug = await Category.exists({
            _id: { $ne: categoria._id },
            slug: nuevoSlug
        });

        if (duplicadoSlug) {
            throw new AppError('Ya existe otra categoría con ese slug', 409);
        }

        categoria.slug = nuevoSlug;
    }

    if (datosCategoria.description !== undefined) {
        categoria.description = validarLongitudTexto(sanitizarTextoPlano(datosCategoria.description), {
            campo: 'description',
            max: 500,
            requerido: false
        });
    }

    if (datosCategoria.status !== undefined) {
        if (!['active', 'inactive'].includes(datosCategoria.status)) {
            throw new AppError('El estado de la categoría debe ser active o inactive', 400);
        }
        categoria.status = datosCategoria.status;
    }

    await categoria.save();
    return categoria;
};

const eliminarCategoriaLogica = async (id) => {
    asegurarObjectId(id, 'ID de categoría');

    const categoria = await Category.findById(id);
    if (!categoria) {
        throw new AppError('Categoría no encontrada', 404);
    }

    // Desactivación lógica para no romper referencias en artículos existentes
    categoria.status = 'inactive';
    await categoria.save();

    const publicacionesAsociadas = await Post.countDocuments({ categoryId: categoria._id });

    return {
        category: categoria,
        referencedPostsCount: publicacionesAsociadas
    };
};

module.exports = {
    obtenerCategoriasPublicas,
    obtenerCategoriaPorSlug,
    obtenerCategoriasAdmin,
    crearCategoria,
    actualizarCategoria,
    eliminarCategoriaLogica
};
