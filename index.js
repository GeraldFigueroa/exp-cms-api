require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

const conectarDB = require('./config/database');
const {
    cabecerasSeguridad,
    verificarApiKeyOpcional
} = require('./middlewares/security.middleware');
const {
    rutaNoEncontrada,
    manejadorGlobalErrores
} = require('./middlewares/error.middleware');

const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const categoryRoutes = require('./routes/category.routes');
const blogRoutes = require('./routes/blog.routes');
const postRoutes = require('./routes/post.routes');
const meRoutes = require('./routes/me.routes');
const commentRoutes = require('./routes/comment.routes');
const reportRoutes = require('./routes/report.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();

app.disable('x-powered-by');
app.use(cabecerasSeguridad);

const origenesPermitidos = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173,http://localhost:5500,http://127.0.0.1:5500')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || origenesPermitidos.includes('*') || origenesPermitidos.includes(origin)) {
                return callback(null, true);
            }
            return callback(null, false);
        },
        credentials: true
    })
);

// Middleware para interpretar JSON con límite seguro (soporta imágenes pequeñas en base64 si aplica)
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rutas de la API
app.use('/api', verificarApiKeyOpcional);
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/me', meRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

app.use(express.static(path.join(__dirname, 'frontend')));

// Manejo de rutas inexistentes y errores globales
app.use(rutaNoEncontrada);
app.use(manejadorGlobalErrores);

const PORT = process.env.PORT || 3000;

if (require.main === module) {
    conectarDB().then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor CMS ejecutándose en puerto ${PORT}`);
        });
    });
}

module.exports = app;
