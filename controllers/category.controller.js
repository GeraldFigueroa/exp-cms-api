const categoryService = require('../services/category.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');
const { construirRespuestaLista } = require('../utils/validators');

const obtenerCategoriasPublicas = async (_req, res) => {
    try {
        const categorias = await categoryService.obtenerCategoriasPublicas();
        const isEmpty = categorias.length === 0;

        res.status(200).json({
            success: true,
            status: isEmpty ? 'empty' : 'success',
            isEmpty,
            total: categorias.length,
            data: categorias
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener las categorías');
    }
};

const obtenerCategoriaPorSlug = async (req, res) => {
    try {
        const categoria = await categoryService.obtenerCategoriaPorSlug(req.params.slug);

        res.status(200).json({
            success: true,
            status: 'success',
            data: categoria
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al obtener la categoría');
    }
};

const obtenerCategoriasAdmin = async (req, res) => {
    try {
        const resultado = await categoryService.obtenerCategoriasAdmin(req.query);

        res.status(200).json(
            construirRespuestaLista({
                ...resultado,
                message: 'Categorías obtenidas correctamente'
            })
        );
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al listar las categorías');
    }
};

const crearCategoria = async (req, res) => {
    try {
        const nuevaCategoria = await categoryService.crearCategoria(req.body);

        res.status(201).json({
            success: true,
            status: 'success',
            message: 'Categoría creada correctamente',
            data: nuevaCategoria
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al crear la categoría');
    }
};

const actualizarCategoria = async (req, res) => {
    try {
        const categoriaActualizada = await categoryService.actualizarCategoria(req.params.id, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Categoría actualizada correctamente',
            data: categoriaActualizada
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar la categoría');
    }
};

const eliminarCategoria = async (req, res) => {
    try {
        const resultado = await categoryService.eliminarCategoriaLogica(req.params.id);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Categoría desactivada correctamente sin afectar referencias existentes',
            data: resultado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al desactivar la categoría');
    }
};

module.exports = {
    obtenerCategoriasPublicas,
    obtenerCategoriaPorSlug,
    obtenerCategoriasAdmin,
    crearCategoria,
    actualizarCategoria,
    eliminarCategoria
};
