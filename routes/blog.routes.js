const express = require('express');

const router = express.Router();

const blogController = require('../controllers/blog.controller');
const { verificarAutenticacion, verificarRol } = require('../middlewares/auth.middleware');

router.get('/', blogController.obtenerBlogsPublicos);
router.get('/:slug', blogController.obtenerBlogPorSlug);
router.post('/', verificarAutenticacion, verificarRol('author', 'admin'), blogController.crearBlog);
router.put('/:id', verificarAutenticacion, verificarRol('author', 'admin'), blogController.actualizarBlog);
router.delete('/:id', verificarAutenticacion, verificarRol('author', 'admin'), blogController.archivarBlog);

module.exports = router;
