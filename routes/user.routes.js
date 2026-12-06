const express = require('express');

const router = express.Router();

const authController = require('../controllers/auth.controller');

router.get('/:username', authController.obtenerPerfilPublico);

module.exports = router;
