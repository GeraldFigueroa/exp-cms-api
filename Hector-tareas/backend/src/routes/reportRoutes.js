const express = require("express");
const sanitizeHtml = require("sanitize-html");
const Blog = require("../models/Blog");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Report = require("../models/Report");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
const targets = { post: Post, comment: Comment, blog: Blog, user: User };

router.post("/", authenticate, async (req, res, next) => {
  try {
    const { targetType, targetId } = req.body;
    if (!Object.prototype.hasOwnProperty.call(targets, targetType)) {
      throw new AppError("El tipo debe ser post, comment, blog o user", 400);
    }
    if (typeof targetId !== "string" || !/^[a-f\d]{24}$/i.test(targetId)) {
      throw new AppError("El identificador del contenido no es válido", 400);
    }

    const reason = sanitizeHtml(String(req.body.reason || ""), {
      allowedTags: [],
      allowedAttributes: {}
    }).trim();
    if (reason.length < 5 || reason.length > 1000) {
      throw new AppError("El motivo debe tener entre 5 y 1000 caracteres", 400);
    }

    if (!(await targets[targetType].exists({ _id: targetId }))) {
      throw new AppError("El contenido que intentas reportar no existe", 404);
    }

    if (await Report.exists({ targetType, targetId, reportedBy: req.user._id, status: "pending" })) {
      throw new AppError("Ya tienes un reporte pendiente sobre este contenido", 409);
    }

    const report = await Report.create({
      targetType,
      targetId,
      reportedBy: req.user._id,
      reason
    });
    res.status(201).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
