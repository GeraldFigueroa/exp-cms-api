const express = require('express');

const router = express.Router();

const interactionController = require('../controllers/interaction.controller');
const { verificarAutenticacion } = require('../middlewares/auth.middleware');

router.patch('/:id', verificarAutenticacion, interactionController.moderarComentario);
router.delete('/:id', verificarAutenticacion, interactionController.eliminarComentario);

module.exports = router;
