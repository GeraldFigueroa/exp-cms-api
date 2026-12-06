const express = require('express');

const router = express.Router();

const categoryController = require('../controllers/category.controller');

router.get('/', categoryController.obtenerCategoriasPublicas);
router.get('/:slug', categoryController.obtenerCategoriaPorSlug);

module.exports = router;
