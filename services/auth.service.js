const User = require('../models/User');
const Blog = require('../models/Blog');
const Post = require('../models/Post');
const AppError = require('../utils/appError');
const {
    generarHashPassword,
    verificarPassword,
    generarToken,
    revocarToken
} = require('../utils/security');
const { sanitizarTextoPlano } = require('../utils/sanitize');
const {
    validarEmail,
    validarUsername,
    validarPassword,
    validarLongitudTexto,
    validarUrlImagen
} = require('../utils/validators');

const registrarUsuario = async (datosRegistro = {}) => {
    const nombreLimpio = validarLongitudTexto(sanitizarTextoPlano(datosRegistro.name), {
        campo: 'name',
        min: 2,
        max: 100,
        requerido: true
    });
    const emailNormalizado = validarEmail(datosRegistro.email);
    const usernameNormalizado = validarUsername(datosRegistro.username);
    validarPassword(datosRegistro.password);

    const bioLimpia = validarLongitudTexto(sanitizarTextoPlano(datosRegistro.bio), {
        campo: 'bio',
        max: 500,
        requerido: false
    });
    const avatarUrl = validarUrlImagen(datosRegistro.avatarUrl, 'avatarUrl', datosRegistro.imageMeta);

    // Regla de negocio: correo y username no pueden pertenecer a dos cuentas
    const usuarioExistente = await User.findOne({
        $or: [{ email: emailNormalizado }, { username: usernameNormalizado }]
    });

    if (usuarioExistente) {
        if (usuarioExistente.email === emailNormalizado) {
            throw new AppError('El correo electrónico ya está registrado en otra cuenta', 409);
        }
        throw new AppError('El nombre de usuario (username) ya está en uso', 409);
    }

    // Por seguridad no se permite auto-asignarse rol de administrador en el registro público
    const rolesAutoregistro = ['reader', 'author'];
    const rolAsignado = datosRegistro.role && rolesAutoregistro.includes(datosRegistro.role)
        ? datosRegistro.role
        : 'author';

    const passwordHash = await generarHashPassword(datosRegistro.password);

    const nuevoUsuario = await User.create({
        name: nombreLimpio,
        username: usernameNormalizado,
        email: emailNormalizado,
        passwordHash,
        role: rolAsignado,
        bio: bioLimpia,
        avatarUrl,
        status: 'active'
    });

    const token = generarToken(nuevoUsuario);

    return {
        user: nuevoUsuario.toJSON(),
        token
    };
};

const iniciarSesion = async (credenciales = {}) => {
    const identificadorRaw = credenciales.email || credenciales.username || credenciales.identifier;
    const password = credenciales.password;

    if (!identificadorRaw || !password) {
        throw new AppError('Debes proporcionar correo o username junto con la contraseña', 400);
    }

    const identificador = String(identificadorRaw).trim().toLowerCase();

    const usuario = await User.findOne({
        $or: [{ email: identificador }, { username: identificador }]
    }).select('+passwordHash');

    if (!usuario) {
        throw new AppError('Credenciales inválidas', 401);
    }

    const esValida = await verificarPassword(String(password), usuario.passwordHash);
    if (!esValida) {
        throw new AppError('Credenciales inválidas', 401);
    }

    if (usuario.status !== 'active') {
        throw new AppError('Tu cuenta se encuentra desactivada o suspendida', 403);
    }

    const token = generarToken(usuario);

    return {
        user: usuario.toJSON(),
        token
    };
};

const cerrarSesion = async (tokenPayload) => {
    if (tokenPayload && tokenPayload.jti) {
        revocarToken(tokenPayload.jti, tokenPayload.exp);
    }
    return { loggedOut: true };
};

const obtenerUsuarioActual = async (usuarioId) => {
    const usuario = await User.findById(usuarioId);
    if (!usuario) {
        throw new AppError('Usuario no encontrado', 404);
    }

    const blogs = await Blog.find({
        ownerId: usuario._id,
        status: { $ne: 'archived' }
    }).select('name slug description logoUrl coverUrl status createdAt');

    return {
        ...usuario.toJSON(),
        blogs
    };
};

const actualizarPerfilPropio = async (usuarioId, datosPerfil = {}) => {
    const usuario = await User.findById(usuarioId).select('+passwordHash');
    if (!usuario) {
        throw new AppError('Usuario no encontrado', 404);
    }

    if (datosPerfil.name !== undefined) {
        usuario.name = validarLongitudTexto(sanitizarTextoPlano(datosPerfil.name), {
            campo: 'name',
            min: 2,
            max: 100,
            requerido: true
        });
    }

    if (datosPerfil.username !== undefined) {
        const nuevoUsername = validarUsername(datosPerfil.username);
        if (nuevoUsername !== usuario.username) {
            const enUso = await User.exists({ username: nuevoUsername, _id: { $ne: usuario._id } });
            if (enUso) {
                throw new AppError('El nombre de usuario (username) ya está en uso', 409);
            }
            usuario.username = nuevoUsername;
        }
    }

    if (datosPerfil.email !== undefined) {
        const nuevoEmail = validarEmail(datosPerfil.email);
        if (nuevoEmail !== usuario.email) {
            const enUso = await User.exists({ email: nuevoEmail, _id: { $ne: usuario._id } });
            if (enUso) {
                throw new AppError('El correo electrónico ya está registrado en otra cuenta', 409);
            }
            usuario.email = nuevoEmail;
        }
    }

    if (datosPerfil.bio !== undefined) {
        usuario.bio = validarLongitudTexto(sanitizarTextoPlano(datosPerfil.bio), {
            campo: 'bio',
            max: 500,
            requerido: false
        });
    }

    if (datosPerfil.avatarUrl !== undefined) {
        usuario.avatarUrl = validarUrlImagen(datosPerfil.avatarUrl, 'avatarUrl', datosPerfil.imageMeta);
    }

    if (datosPerfil.newPassword !== undefined) {
        if (!datosPerfil.currentPassword) {
            throw new AppError('Debes proporcionar tu contraseña actual para establecer una nueva', 400);
        }
        const coincideActual = await verificarPassword(String(datosPerfil.currentPassword), usuario.passwordHash);
        if (!coincideActual) {
            throw new AppError('La contraseña actual es incorrecta', 401);
        }
        validarPassword(datosPerfil.newPassword);
        usuario.passwordHash = await generarHashPassword(datosPerfil.newPassword);
    }

    await usuario.save();
    return usuario.toJSON();
};

const obtenerPerfilPublicoPorUsername = async (username) => {
    const usernameNormalizado = String(username || '').trim().toLowerCase();
    if (!usernameNormalizado) {
        throw new AppError('Nombre de usuario requerido', 400);
    }

    const autor = await User.findOne({
        username: usernameNormalizado,
        status: 'active'
    }).select('name username bio avatarUrl role createdAt');

    if (!autor) {
        throw new AppError('Perfil de autor no encontrado', 404);
    }

    const blogsActivos = await Blog.find({
        ownerId: autor._id,
        status: 'active'
    }).select('name description slug logoUrl coverUrl theme createdAt');

    const idsBlogsActivos = blogsActivos.map((b) => b._id);

    const totalPublicaciones = await Post.countDocuments({
        authorId: autor._id,
        blogId: { $in: idsBlogsActivos },
        status: 'published'
    });

    return {
        author: autor,
        blogs: blogsActivos,
        stats: {
            publishedPosts: totalPublicaciones,
            activeBlogs: blogsActivos.length
        }
    };
};

module.exports = {
    registrarUsuario,
    iniciarSesion,
    cerrarSesion,
    obtenerUsuarioActual,
    actualizarPerfilPropio,
    obtenerPerfilPublicoPorUsername
};
