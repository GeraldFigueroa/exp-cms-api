const express = require('express');

const router = express.Router();

const interactionController = require('../controllers/interaction.controller');
const { verificarAutenticacion } = require('../middlewares/auth.middleware');

router.post('/', verificarAutenticacion, interactionController.crearReporte);

module.exports = router;
