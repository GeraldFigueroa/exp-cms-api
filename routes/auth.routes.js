const express = require('express');

const router = express.Router();

const authController = require('../controllers/auth.controller');
const { verificarAutenticacion } = require('../middlewares/auth.middleware');
const { limitadorIntentosAuth } = require('../middlewares/security.middleware');

router.post('/register', limitadorIntentosAuth(), authController.registrarUsuario);
router.post('/login', limitadorIntentosAuth(), authController.iniciarSesion);
router.post('/logout', verificarAutenticacion, authController.cerrarSesion);
router.get('/me', verificarAutenticacion, authController.obtenerUsuarioActual);
router.put('/me', verificarAutenticacion, authController.actualizarPerfilPropio);

module.exports = router;
