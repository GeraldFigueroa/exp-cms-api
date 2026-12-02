const errorHandler = (error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "El cuerpo JSON no es válido" });
  }

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || "campo";
    return res.status(409).json({
      success: false,
      message: `Ya existe un registro con ese ${field}.`
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Datos invalidos",
      errors: Object.values(error.errors).map((item) => item.message)
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({ success: false, message: "Parámetro o identificador inválido" });
  }

  if (error.name === "MulterError") {
    return res.status(400).json({ success: false, message: "La imagen no cumple los límites permitidos" });
  }

  const statusCode = error.statusCode || error.status || 500;
  if (statusCode >= 500) console.error("Error interno de API:", error);
  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Error interno del servidor" : error.message
  });
};

module.exports = errorHandler;
