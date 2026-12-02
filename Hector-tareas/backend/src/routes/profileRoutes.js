const express = require("express");
const sanitizeHtml = require("sanitize-html");
const User = require("../models/User");
const Blog = require("../models/Blog");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Reaction = require("../models/Reaction");
const AppError = require("../utils/AppError");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.get("/profile", authenticate, (req, res) => {
  res.json({
    success: true,
    data: {
      id: req.user._id,
      name: req.user.name,
      username: req.user.username,
      email: req.user.email,
      role: req.user.role,
      bio: req.user.bio,
      avatarUrl: req.user.avatarUrl
    }
  });
});

router.put("/profile", authenticate, async (req, res, next) => {
  try {
    const { name, bio, avatarUrl } = req.body;
    if (name !== undefined && !String(name).trim()) {
      throw new AppError("El nombre no puede estar vacio", 400);
    }
    if (bio !== undefined && String(bio).length > 500) {
      throw new AppError("La biografia no puede superar 500 caracteres", 400);
    }
    if (avatarUrl !== undefined && String(avatarUrl).length > 500) {
      throw new AppError("La URL del avatar no es valida", 400);
    }
    if (avatarUrl !== undefined && avatarUrl) {
      const url = String(avatarUrl);
      if (!/^https?:\/\//i.test(url) && !/^\/uploads\//.test(url)) {
        throw new AppError("La URL del avatar debe usar HTTP, HTTPS o una imagen local", 400);
      }
    }

    const updates = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (bio !== undefined) updates.bio = sanitizeHtml(String(bio), { allowedTags: [], allowedAttributes: {} }).trim();
    if (avatarUrl !== undefined) updates.avatarUrl = String(avatarUrl).trim();

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true
    });
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

router.get("/dashboard", authenticate, async (req, res, next) => {
  try {
    const blog = await Blog.findOne({ ownerId: req.user._id });
    const [drafts, published, archived, comments, reactions] = await Promise.all([
      blog ? Post.countDocuments({ blogId: blog._id, status: "borrador" }) : 0,
      blog ? Post.countDocuments({ blogId: blog._id, status: "publicado" }) : 0,
      blog ? Post.countDocuments({ blogId: blog._id, status: "archivado" }) : 0,
      blog ? Comment.countDocuments({ postId: { $in: await Post.find({ blogId: blog._id }).distinct("_id") } }) : 0,
      blog ? Reaction.countDocuments({ postId: { $in: await Post.find({ blogId: blog._id }).distinct("_id") } }) : 0
    ]);

    res.json({
      success: true,
      data: {
        blog,
        posts: { drafts, published, archived },
        comments,
        reactions,
        recentPosts: blog
          ? await Post.find({ blogId: blog._id }).sort({ updatedAt: -1 }).limit(5).lean()
          : []
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
