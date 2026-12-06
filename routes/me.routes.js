const express = require('express');

const router = express.Router();

const meController = require('../controllers/me.controller');
const { verificarAutenticacion, verificarRol } = require('../middlewares/auth.middleware');

router.use(verificarAutenticacion, verificarRol('author', 'admin'));

router.get('/dashboard', meController.obtenerDashboard);
router.get('/blogs', meController.obtenerMisBlogs);
router.get('/posts', meController.obtenerMisPublicaciones);
router.get('/posts/:id', meController.obtenerMiPublicacionPorId);
router.get('/comments', meController.obtenerComentariosRecibidos);

module.exports = router;
