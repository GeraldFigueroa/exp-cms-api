const express = require('express');

const router = express.Router();

const postController = require('../controllers/post.controller');
const {
    verificarAutenticacion,
    autenticacionOpcional,
    verificarRol
} = require('../middlewares/auth.middleware');

// Consultas públicas
router.get('/', postController.obtenerPublicacionesPublicas);
router.get('/:id/comments', postController.listarComentariosDePublicacion);
router.get('/:slug', autenticacionOpcional, postController.obtenerPublicacionPorSlug);

// Gestión del autor propietario
router.post('/', verificarAutenticacion, verificarRol('author', 'admin'), postController.crearPublicacion);
router.put('/:id', verificarAutenticacion, verificarRol('author', 'admin'), postController.actualizarPublicacion);
router.patch('/:id/publish', verificarAutenticacion, verificarRol('author', 'admin'), postController.cambiarEstadoPublicacion);
router.delete('/:id', verificarAutenticacion, verificarRol('author', 'admin'), postController.archivarPublicacion);

// Interacciones de usuarios autenticados
router.post('/:id/comments', verificarAutenticacion, postController.comentarPublicacion);
router.post('/:id/reactions', verificarAutenticacion, postController.reaccionarPublicacion);

module.exports = router;
