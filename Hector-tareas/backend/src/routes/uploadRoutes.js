const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { authenticate } = require("../middleware/auth");
const AppError = require("../utils/AppError");

const router = express.Router();
const uploadDirectory = path.join(__dirname, "../../../frontend/uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const extensionsByType = {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"]
    };
    const extension = path.extname(file.originalname).toLowerCase();
    if (!extensionsByType[file.mimetype]?.includes(extension)) {
      return cb(new AppError("Solo se permiten imágenes JPG, PNG o WEBP", 400));
    }
    cb(null, true);
  }
});

router.post("/", authenticate, (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError("La imagen no puede superar 2 MB", 400));
    }
    if (error) return next(error);
    if (!req.file) return next(new AppError("Debes seleccionar una imagen", 400));
    res.status(201).json({
      success: true,
      data: { url: `/uploads/${req.file.filename}` }
    });
  });
});

module.exports = router;
