const express = require("express");
const sanitizeHtml = require("sanitize-html");
const User = require("../models/User");
const Blog = require("../models/Blog");
const Post = require("../models/Post");
const Category = require("../models/Category");
const Comment = require("../models/Comment");
const Report = require("../models/Report");
const slugify = require("../utils/slug");
const AppError = require("../utils/AppError");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, authorize("administrador"));

router.get("/users", async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
});

router.patch("/users/:id/status", async (req, res, next) => {
  try {
    if (!["active", "inactive"].includes(req.body.status)) {
      throw new AppError("Estado de usuario invalido", 400);
    }
    if (String(req.params.id) === String(req.user._id) && req.body.status !== "active") {
      throw new AppError("No puedes desactivar tu propia cuenta de administrador", 400);
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true, runValidators: true }
    );
    if (!user) throw new AppError("Usuario no encontrado", 404);
    await Blog.updateMany({ ownerId: user._id }, { status: req.body.status === "active" ? "active" : "inactive" });
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

router.get("/blogs", async (req, res, next) => {
  try {
    const blogs = await Blog.find().populate("ownerId", "name username").sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: blogs });
  } catch (error) {
    next(error);
  }
});

router.patch("/blogs/:id/status", async (req, res, next) => {
  try {
    if (!["active", "inactive"].includes(req.body.status)) throw new AppError("Estado invalido", 400);
    const blog = await Blog.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
    if (!blog) throw new AppError("Blog no encontrado", 404);
    res.json({ success: true, data: blog });
  } catch (error) {
    next(error);
  }
});

router.route("/categories")
  .get(async (req, res, next) => {
    try {
      res.json({ success: true, data: await Category.find().sort({ name: 1 }).lean() });
    } catch (error) {
      next(error);
    }
  })
  .post(async (req, res, next) => {
    try {
      if (!req.body.name) throw new AppError("El nombre es requerido", 400);
      const category = await Category.create({
        name: req.body.name,
        slug: slugify(req.body.slug || req.body.name),
        description: req.body.description || ""
      });
      res.status(201).json({ success: true, data: category });
    } catch (error) {
      next(error);
    }
  });

router.route("/categories/:id")
  .put(async (req, res, next) => {
    try {
      const updates = {
        name: req.body.name,
        description: req.body.description,
        status: req.body.status
      };
      if (req.body.slug || req.body.name) updates.slug = slugify(req.body.slug || req.body.name);
      const category = await Category.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
      if (!category) throw new AppError("Categoria no encontrada", 404);
      res.json({ success: true, data: category });
    } catch (error) {
      next(error);
    }
  })
  .delete(async (req, res, next) => {
    try {
      const category = await Category.findByIdAndUpdate(
        req.params.id,
        { status: "inactive" },
        { new: true, runValidators: true }
      );
      if (!category) throw new AppError("Categoria no encontrada", 404);
      res.json({ success: true, message: "Categoria desactivada", data: category });
    } catch (error) {
      next(error);
    }
  });

router.patch("/posts/:id/status", async (req, res, next) => {
  try {
    if (!["borrador", "publicado", "archivado"].includes(req.body.status)) {
      throw new AppError("Estado de publicacion invalido", 400);
    }
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    post.status = req.body.status;
    if (req.body.status === "publicado" && !post.publishedAt) post.publishedAt = new Date();
    await post.save();
    res.json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
});

router.patch("/comments/:id/status", async (req, res, next) => {
  try {
    if (!["visible", "hidden", "reported"].includes(req.body.status)) throw new AppError("Estado invalido", 400);
    const comment = await Comment.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
    if (!comment) throw new AppError("Comentario no encontrado", 404);
    res.json({ success: true, data: comment });
  } catch (error) {
    next(error);
  }
});

router.get("/posts", async (req, res, next) => {
  try {
    const posts = await Post.find()
      .populate("authorId", "name username")
      .populate("blogId", "name slug")
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ success: true, data: posts });
  } catch (error) {
    next(error);
  }
});

router.get("/comments", async (req, res, next) => {
  try {
    const comments = await Comment.find()
      .populate("authorId", "name username")
      .populate("postId", "title slug")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: comments });
  } catch (error) {
    next(error);
  }
});

router.get("/metrics", async (req, res, next) => {
  try {
    const [users, blogs, posts, comments, reports] = await Promise.all([
      User.countDocuments(),
      Blog.countDocuments(),
      Post.countDocuments(),
      Comment.countDocuments(),
      Report.countDocuments()
    ]);
    res.json({
      success: true,
      data: {
        users,
        blogs,
        posts,
        comments,
        reports,
        publishedPosts: await Post.countDocuments({ status: "publicado" }),
        drafts: await Post.countDocuments({ status: "borrador" }),
        archivedPosts: await Post.countDocuments({ status: "archivado" })
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/reports", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const filter = {};
    if (req.query.status) {
      if (!["pending", "reviewed", "resolved", "dismissed"].includes(req.query.status)) {
        throw new AppError("Estado de reporte inválido", 400);
      }
      filter.status = req.query.status;
    }
    if (req.query.targetType) {
      if (!["post", "comment", "blog", "user"].includes(req.query.targetType)) {
        throw new AppError("Tipo de reporte inválido", 400);
      }
      filter.targetType = req.query.targetType;
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .populate("reportedBy", "name username")
        .populate("resolvedBy", "name username")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Report.countDocuments(filter)
    ]);
    res.json({
      success: true,
      data: reports,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/reports/:id", async (req, res, next) => {
  try {
    if (!["pending", "reviewed", "resolved", "dismissed"].includes(req.body.status)) {
      throw new AppError("Estado de reporte inválido", 400);
    }
    const updates = { status: req.body.status };
    if (req.body.resolutionNote !== undefined) {
      const note = String(req.body.resolutionNote).trim();
      if (note.length > 1000) throw new AppError("La nota no puede superar 1000 caracteres", 400);
      updates.resolutionNote = sanitizeHtml(note, { allowedTags: [], allowedAttributes: {} });
    }
    updates.resolvedBy = ["resolved", "dismissed"].includes(req.body.status) ? req.user._id : null;

    const report = await Report.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    });
    if (!report) throw new AppError("Reporte no encontrado", 404);
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
