const express = require("express");
const Blog = require("../models/Blog");
const Post = require("../models/Post");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const slugify = require("../utils/slug");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const blogs = await Blog.find({ status: "active" })
      .populate("ownerId", "name username avatarUrl")
      .sort({ createdAt: -1 });
    res.json({ success: true, data: blogs });
  } catch (error) {
    next(error);
  }
});

router.get("/:slug", async (req, res, next) => {
  try {
    const blog = await Blog.findOne({ slug: req.params.slug, status: "active" })
      .populate("ownerId", "name username bio avatarUrl");
    if (!blog) throw new AppError("Blog no encontrado", 404);

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 9));
    const skip = (page - 1) * limit;
    const filter = { blogId: blog._id, status: "publicado" };
    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate("authorId", "name username")
        .populate("categoryId", "name slug")
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter)
    ]);
    res.json({
      success: true,
      data: blog,
      posts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", authenticate, authorize("autor", "administrador"), async (req, res, next) => {
  try {
    const existing = await Blog.findOne({ ownerId: req.user._id });
    if (existing) throw new AppError("Ya tienes un blog configurado", 409);
    if (!req.body.name) throw new AppError("El nombre del blog es requerido", 400);
    for (const field of ["logoUrl", "coverUrl"]) {
      if (req.body[field] && !/^https?:\/\//i.test(req.body[field]) && !/^\/uploads\//.test(req.body[field])) {
        throw new AppError(`La URL de ${field} no es valida`, 400);
      }
    }

    const blog = await Blog.create({
      ownerId: req.user._id,
      name: req.body.name,
      description: req.body.description || "",
      slug: slugify(req.body.slug || req.body.name),
      logoUrl: req.body.logoUrl || "",
      coverUrl: req.body.coverUrl || "",
      theme: req.body.theme || "blue"
    });
    res.status(201).json({ success: true, data: blog });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", authenticate, async (req, res, next) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) throw new AppError("Blog no encontrado", 404);
    if (req.user.role !== "administrador" && !blog.ownerId.equals(req.user._id)) {
      throw new AppError("No puedes modificar un blog ajeno", 403);
    }
    for (const field of ["logoUrl", "coverUrl"]) {
      if (req.body[field] !== undefined && req.body[field] && !/^https?:\/\//i.test(req.body[field]) && !/^\/uploads\//.test(req.body[field])) {
        throw new AppError(`La URL de ${field} no es valida`, 400);
      }
    }
    if (req.body.name !== undefined) blog.name = req.body.name;
    if (req.body.description !== undefined) blog.description = req.body.description;
    if (req.body.slug !== undefined) blog.slug = slugify(req.body.slug);
    if (req.body.logoUrl !== undefined) blog.logoUrl = req.body.logoUrl;
    if (req.body.coverUrl !== undefined) blog.coverUrl = req.body.coverUrl;
    if (req.body.theme !== undefined) blog.theme = req.body.theme;
    await blog.save();
    res.json({ success: true, data: blog });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
