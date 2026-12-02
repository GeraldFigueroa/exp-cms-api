const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

function createToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

router.post("/register", async (req, res, next) => {
  try {
    const { name, username, email, password } = req.body;
    if (![name, username, email, password].every((value) => typeof value === "string" && value.trim())) {
      throw new AppError("Nombre, usuario, correo y contraseña son requeridos", 400);
    }
    if (name.trim().length > 80) throw new AppError("El nombre no puede superar 80 caracteres", 400);
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username.trim())) {
      throw new AppError("El usuario debe tener entre 3 y 30 caracteres alfanuméricos, puntos, guiones o guiones bajos", 400);
    }
    if (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new AppError("El correo electrónico no es válido", 400);
    }
    if (password.length < 8 || password.length > 128) {
      throw new AppError("La contraseña debe tener entre 8 y 128 caracteres", 400);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      username: username.trim().toLowerCase(),
      email: email.trim().toLowerCase(),
      passwordHash
    });

    res.status(201).json({
      success: true,
      token: createToken(user),
      data: {
        id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
      throw new AppError("Correo y contraseña son requeridos", 400);
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError("Credenciales incorrectas", 401);
    }
    if (user.status !== "active") throw new AppError("La cuenta esta desactivada", 403);

    res.json({
      success: true,
      token: createToken(user),
      data: {
        id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticate, (req, res) => {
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

module.exports = router;
