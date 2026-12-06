const express = require('express');

const router = express.Router();

const adminController = require('../controllers/admin.controller');
const categoryController = require('../controllers/category.controller');
const { verificarAutenticacion, verificarRol } = require('../middlewares/auth.middleware');

// Todas las rutas de administración requieren autenticación y rol admin
router.use(verificarAutenticacion, verificarRol('admin'));

// Métricas globales
router.get('/metrics', adminController.obtenerMetricasGenerales);

// Gestión de usuarios
router.get('/users', adminController.listarUsuarios);
router.patch('/users/:id/status', adminController.actualizarUsuario);

// Gestión de blogs
router.get('/blogs', adminController.listarBlogs);
router.patch('/blogs/:id/status', adminController.actualizarEstadoBlog);

// Moderación de publicaciones
router.get('/posts', adminController.listarPublicaciones);
router.patch('/posts/:id/status', adminController.moderarPublicacion);

// Moderación de comentarios
router.get('/comments', adminController.listarComentarios);
router.patch('/comments/:id/status', adminController.moderarComentario);

// CRUD de categorías globales
router.get('/categories', categoryController.obtenerCategoriasAdmin);
router.post('/categories', categoryController.crearCategoria);
router.put('/categories/:id', categoryController.actualizarCategoria);
router.delete('/categories/:id', categoryController.eliminarCategoria);

// Gestión de reportes
router.get('/reports', adminController.listarReportes);
router.patch('/reports/:id', adminController.resolverReporte);

module.exports = router;
