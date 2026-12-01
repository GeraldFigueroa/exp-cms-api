const authService = require('../services/auth.service');
const { manejarErrorControlador } = require('../middlewares/error.middleware');

const registrarUsuario = async (req, res) => {
    try {
        const resultado = await authService.registrarUsuario(req.body);

        res.status(201).json({
            success: true,
            status: 'success',
            message: 'Usuario registrado correctamente',
            data: resultado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al registrar el usuario');
    }
};

const iniciarSesion = async (req, res) => {
    try {
        const resultado = await authService.iniciarSesion(req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Inicio de sesión exitoso',
            data: resultado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al iniciar sesión');
    }
};

const cerrarSesion = async (req, res) => {
    try {
        const resultado = await authService.cerrarSesion(req.tokenPayload);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Sesión cerrada correctamente',
            data: resultado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al cerrar sesión');
    }
};

const obtenerUsuarioActual = async (req, res) => {
    try {
        const usuario = await authService.obtenerUsuarioActual(req.user._id);

        res.status(200).json({
            success: true,
            status: 'success',
            data: usuario
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar el perfil actual');
    }
};

const actualizarPerfilPropio = async (req, res) => {
    try {
        const usuarioActualizado = await authService.actualizarPerfilPropio(req.user._id, req.body);

        res.status(200).json({
            success: true,
            status: 'success',
            message: 'Perfil actualizado correctamente',
            data: usuarioActualizado
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al actualizar el perfil');
    }
};

const obtenerPerfilPublico = async (req, res) => {
    try {
        const perfil = await authService.obtenerPerfilPublicoPorUsername(req.params.username);

        res.status(200).json({
            success: true,
            status: 'success',
            data: perfil
        });
    } catch (error) {
        manejarErrorControlador(res, error, 'Error al consultar el perfil público del autor');
    }
};

module.exports = {
    registrarUsuario,
    iniciarSesion,
    cerrarSesion,
    obtenerUsuarioActual,
    actualizarPerfilPropio,
    obtenerPerfilPublico
};
