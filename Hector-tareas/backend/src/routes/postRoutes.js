const express = require("express");
const sanitizeHtml = require("sanitize-html");
const Post = require("../models/Post");
const Blog = require("../models/Blog");
const Category = require("../models/Category");
const Comment = require("../models/Comment");
const Reaction = require("../models/Reaction");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const slugify = require("../utils/slug");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

async function uniquePostSlug(title, excludeId) {
  const base = slugify(title) || "publicacion";
  let slug = base;
  let counter = 2;
  while (await Post.exists({ slug, _id: { $ne: excludeId } })) {
    slug = `${base}-${counter}`;
    counter += 1;
  }
  return slug;
}

function normalizeTags(tags) {
  if (!Array.isArray(tags) || tags.length > 20 || tags.some((tag) => typeof tag !== "string" || tag.length > 30)) {
    throw new AppError("Las etiquetas deben ser hasta 20 textos de máximo 30 caracteres", 400);
  }
  return [...new Set(tags.map((tag) => slugify(String(tag))).filter(Boolean))].slice(0, 20);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.get("/categories", async (req, res, next) => {
  try {
    const categories = await Category.find({ status: "active" }).sort({ name: 1 }).lean();
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
});

router.get("/authors/:username", async (req, res, next) => {
  try {
    const author = await User.findOne({
      username: req.params.username.toLowerCase(),
      status: "active"
    }).select("name username bio avatarUrl createdAt");
    if (!author) throw new AppError("Autor no encontrado", 404);
    const blog = await Blog.findOne({ ownerId: author._id, status: "active" }).lean();
    const posts = await Post.find({ authorId: author._id, status: "publicado" })
      .populate("categoryId", "name slug")
      .sort({ publishedAt: -1 });
    res.json({ success: true, data: author, blog, posts });
  } catch (error) {
    next(error);
  }
});

router.get("/posts", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 9));
    const skip = (page - 1) * limit;
    const filter = { status: "publicado" };
    const [activeAuthors, activeBlogs] = await Promise.all([
      User.find({ status: "active" }).distinct("_id"),
      Blog.find({ status: "active" }).distinct("_id")
    ]);
    filter.authorId = { $in: activeAuthors };
    filter.blogId = { $in: activeBlogs };

    const searchText = String(req.query.search || req.query.q || "").trim();
    const titleText = String(req.query.title || "").trim();
    if (searchText) {
      const regex = new RegExp(escapeRegex(searchText), "i");
      filter.$and = [...(filter.$and || []), { $or: [{ title: regex }, { excerpt: regex }] }];
    }
    if (titleText) filter.title = new RegExp(escapeRegex(titleText), "i");
    if (req.query.category) {
      const categoryValue = String(req.query.category).trim();
      const category = /^[a-f\d]{24}$/i.test(categoryValue)
        ? await Category.findById(categoryValue)
        : await Category.findOne({ slug: slugify(categoryValue), status: "active" });
      if (!category || category.status !== "active") {
        return res.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      }
      filter.categoryId = category._id;
    }
    if (req.query.tag) {
      const tag = normalizeTags([String(req.query.tag)])[0];
      if (!tag) return res.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      filter.tags = tag;
    }
    if (req.query.author) {
      const authorValue = String(req.query.author).trim();
      const authorQuery = { status: "active" };
      if (/^[a-f\d]{24}$/i.test(authorValue)) {
        authorQuery._id = authorValue;
      } else {
        authorQuery.$or = [
          { username: authorValue.toLowerCase() },
          { name: new RegExp(escapeRegex(authorValue), "i") }
        ];
      }
      const author = await User.findOne(authorQuery).select("_id");
      if (author) filter.authorId = author._id;
      else return res.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
    }
    if (req.query.blog) {
      const blogValue = String(req.query.blog).trim();
      const blog = /^[a-f\d]{24}$/i.test(blogValue)
        ? await Blog.findOne({ _id: blogValue, status: "active" }).select("_id")
        : await Blog.findOne({ slug: slugify(blogValue), status: "active" }).select("_id");
      if (!blog) return res.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      filter.blogId = blog._id;
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate("authorId", "name username")
        .populate("blogId", "name slug")
        .populate("categoryId", "name slug")
        .sort({ publishedAt: req.query.sort === "oldest" ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter)
    ]);
    res.json({
      success: true,
      data: posts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/posts/:id/comments", async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
      throw new AppError("Publicacion no encontrada", 404);
    }
    const post = await Post.findOne({ _id: req.params.id, status: "publicado" })
      .populate("authorId", "status")
      .populate("blogId", "status");
    if (!post || post.authorId?.status !== "active" || post.blogId?.status !== "active") {
      throw new AppError("Publicacion no encontrada", 404);
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const filter = { postId: post._id, status: "visible" };
    const [comments, total] = await Promise.all([
      Comment.find(filter)
        .populate("authorId", "name username")
        .sort({ createdAt: req.query.sort === "oldest" ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Comment.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: comments,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/posts/:slug", async (req, res, next) => {
  try {
    const post = await Post.findOne({ slug: req.params.slug, status: "publicado" })
      .populate("authorId", "name username bio avatarUrl status")
      .populate("blogId", "name slug status")
      .populate("categoryId", "name slug");
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    if (!post.blogId || post.blogId.status !== "active" || !post.authorId || post.authorId.status !== "active") {
      throw new AppError("Publicacion no encontrada", 404);
    }
    const comments = await Comment.find({ postId: post._id, status: "visible" })
      .populate("authorId", "name username")
      .sort({ createdAt: -1 });
    const reactions = await Reaction.countDocuments({ postId: post._id, type: "like" });
    res.json({ success: true, data: post, comments, reactions });
  } catch (error) {
    next(error);
  }
});

router.get("/me/posts", authenticate, async (req, res, next) => {
  try {
    const filter = { authorId: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    const posts = await Post.find(filter)
      .populate("categoryId", "name slug")
      .populate("blogId", "name slug")
      .sort({ updatedAt: -1 });
    res.json({ success: true, data: posts });
  } catch (error) {
    next(error);
  }
});

router.get("/me/comments", authenticate, async (req, res, next) => {
  try {
    const ownPosts = await Post.find({ authorId: req.user._id }).distinct("_id");
    const comments = await Comment.find({ postId: { $in: ownPosts } })
      .populate("authorId", "name username")
      .populate("postId", "title slug")
      .sort({ createdAt: -1 });
    res.json({ success: true, data: comments });
  } catch (error) {
    next(error);
  }
});

router.post("/posts", authenticate, async (req, res, next) => {
  try {
    const blog = await Blog.findOne({ ownerId: req.user._id, status: "active" });
    if (!blog) throw new AppError("Primero debes configurar tu blog", 400);

    const titleInput = req.body.title === undefined ? "" : req.body.title;
    const excerpt = req.body.excerpt === undefined ? "" : req.body.excerpt;
    const contentInput = req.body.content === undefined ? "" : req.body.content;
    const coverUrl = req.body.coverUrl === undefined ? "" : req.body.coverUrl;
    if (![titleInput, excerpt, contentInput, coverUrl].every((value) => typeof value === "string")) {
      throw new AppError("Título, resumen, contenido y portada deben ser textos", 400);
    }
    if (titleInput.length > 180 || excerpt.length > 300 || contentInput.length > 100000 || coverUrl.length > 500) {
      throw new AppError("Se excedió la longitud máxima permitida de un campo", 400);
    }
    const title = titleInput.trim();
    if (coverUrl && !/^https?:\/\//i.test(coverUrl) && !/^\/uploads\//.test(coverUrl)) {
      throw new AppError("La URL de portada no es valida", 400);
    }
    const content = sanitizeHtml(contentInput, {
      allowedTags: ["b", "strong", "i", "em", "u", "p", "br", "h1", "h2", "h3", "ul", "ol", "li", "a", "blockquote", "img"],
      allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
      allowedSchemes: ["http", "https"],
      allowedSchemesByTag: { img: ["http", "https"], a: ["http", "https", "mailto"] }
    });
    const post = await Post.create({
      blogId: blog._id,
      authorId: req.user._id,
      title,
      slug: await uniquePostSlug(title || `borrador-${Date.now()}`),
      excerpt,
      content,
      coverUrl,
      categoryId: req.body.categoryId || null,
      tags: normalizeTags(req.body.tags === undefined ? [] : req.body.tags),
      status: "borrador"
    });
    res.status(201).json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
});

router.put("/posts/:id", authenticate, async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    if (req.user.role !== "administrador" && !post.authorId.equals(req.user._id)) {
      throw new AppError("No puedes editar una publicacion ajena", 403);
    }

    if (req.body.title !== undefined) {
      if (typeof req.body.title !== "string" || req.body.title.length > 180) {
        throw new AppError("El título debe ser texto de máximo 180 caracteres", 400);
      }
      post.title = req.body.title.trim();
    }
    if (req.body.content !== undefined) {
      if (typeof req.body.content !== "string" || req.body.content.length > 100000) {
        throw new AppError("El contenido debe ser texto de máximo 100000 caracteres", 400);
      }
      post.content = sanitizeHtml(req.body.content, {
        allowedTags: ["b", "strong", "i", "em", "u", "p", "br", "h1", "h2", "h3", "ul", "ol", "li", "a", "blockquote", "img"],
        allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
        allowedSchemes: ["http", "https"],
        allowedSchemesByTag: { img: ["http", "https"], a: ["http", "https", "mailto"] }
      });
    }
    if (req.body.excerpt !== undefined) {
      if (typeof req.body.excerpt !== "string" || req.body.excerpt.length > 300) {
        throw new AppError("El resumen debe ser texto de máximo 300 caracteres", 400);
      }
      post.excerpt = req.body.excerpt;
    }
    if (req.body.coverUrl !== undefined) {
      if (typeof req.body.coverUrl !== "string" || req.body.coverUrl.length > 500) {
        throw new AppError("La portada debe ser texto de máximo 500 caracteres", 400);
      }
      if (req.body.coverUrl && !/^https?:\/\//i.test(req.body.coverUrl) && !/^\/uploads\//.test(req.body.coverUrl)) {
        throw new AppError("La URL de portada no es valida", 400);
      }
      post.coverUrl = req.body.coverUrl;
    }
    if (req.body.categoryId !== undefined) post.categoryId = req.body.categoryId || null;
    if (req.body.tags !== undefined) post.tags = normalizeTags(req.body.tags);
    await post.save();
    res.json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
});

router.patch("/posts/:id/publish", authenticate, async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    if (req.user.role !== "administrador" && !post.authorId.equals(req.user._id)) {
      throw new AppError("No puedes publicar una publicacion ajena", 403);
    }
    const publish = req.body.published !== false;
    if (publish) {
      if (!post.title.trim() || !post.content.trim()) {
        throw new AppError("El titulo y el contenido son requeridos para publicar", 400);
      }
      post.status = "publicado";
      if (!post.publishedAt) post.publishedAt = new Date();
    } else {
      post.status = "borrador";
    }
    await post.save();
    res.json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
});

router.delete("/posts/:id", authenticate, async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    if (req.user.role !== "administrador" && !post.authorId.equals(req.user._id)) {
      throw new AppError("No puedes archivar una publicacion ajena", 403);
    }
    post.status = "archivado";
    await post.save();
    res.json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
});

router.post("/posts/:id/comments", authenticate, async (req, res, next) => {
  try {
    const post = await Post.findOne({ _id: req.params.id, status: "publicado" });
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    const body = sanitizeHtml(String(req.body.body || ""), { allowedTags: [], allowedAttributes: {} }).trim();
    if (!body || body.length > 1000) throw new AppError("El comentario debe tener entre 1 y 1000 caracteres", 400);
    const comment = await Comment.create({ postId: post._id, authorId: req.user._id, body });
    await comment.populate("authorId", "name username");
    res.status(201).json({ success: true, data: comment });
  } catch (error) {
    next(error);
  }
});

router.patch("/comments/:id/status", authenticate, async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) throw new AppError("Comentario no encontrado", 404);
    const post = await Post.findById(comment.postId);
    const isOwner = post && post.authorId.equals(req.user._id);
    if (req.user.role !== "administrador" && !isOwner) {
      throw new AppError("No puedes moderar este comentario", 403);
    }
    if (!["visible", "hidden", "reported"].includes(req.body.status)) throw new AppError("Estado invalido", 400);
    comment.status = req.body.status;
    await comment.save();
    res.json({ success: true, data: comment });
  } catch (error) {
    next(error);
  }
});

router.post("/posts/:id/reactions", authenticate, async (req, res, next) => {
  try {
    const post = await Post.findOne({ _id: req.params.id, status: "publicado" });
    if (!post) throw new AppError("Publicacion no encontrada", 404);
    const existing = await Reaction.findOne({ postId: post._id, userId: req.user._id, type: "like" });
    if (existing) {
      await existing.deleteOne();
      return res.json({ success: true, reacted: false, message: "Reaccion retirada" });
    }
    await Reaction.create({ postId: post._id, userId: req.user._id, type: "like" });
    res.status(201).json({ success: true, reacted: true, message: "Reaccion agregada" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
