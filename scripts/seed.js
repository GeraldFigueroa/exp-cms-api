require('dotenv').config();
const mongoose = require('mongoose');
const conectarDB = require('../config/database');
const User = require('../models/User');
const Category = require('../models/Category');
const Blog = require('../models/Blog');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Reaction = require('../models/Reaction');
const { generarHashPassword } = require('../utils/security');

async function ejecutarSeed() {
    await conectarDB();

    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@cms.unah.edu.hn';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin2026secure';
    const authorEmail = process.env.SEED_AUTHOR_EMAIL || 'autor@cms.unah.edu.hn';
    const authorPassword = process.env.SEED_AUTHOR_PASSWORD || 'Autor2026secure';

    let admin = await User.findOne({ email: adminEmail });
    if (!admin) {
        admin = await User.create({
            name: 'Administrador General',
            username: 'admin-cms',
            email: adminEmail,
            passwordHash: await generarHashPassword(adminPassword),
            role: 'admin',
            bio: 'Cuenta administrativa principal de la plataforma CMS.',
            status: 'active'
        });
        console.log(`Administrador creado: ${adminEmail}`);
    }

    let autor = await User.findOne({ email: authorEmail });
    if (!autor) {
        autor = await User.create({
            name: 'Autor Demo UNAH',
            username: 'autor-unah',
            email: authorEmail,
            passwordHash: await generarHashPassword(authorPassword),
            role: 'author',
            bio: 'Ingeniero en Sistemas compartiendo artículos técnicos sobre IA y desarrollo web.',
            status: 'active'
        });
        console.log(`Autor de ejemplo creado: ${authorEmail}`);
    }

    const categoriasBase = [
        {
            name: 'Sistemas Expertos',
            slug: 'sistemas-expertos',
            description: 'Inteligencia artificial simbólica, motores de inferencia y bases de conocimiento.'
        },
        {
            name: 'Desarrollo Web',
            slug: 'desarrollo-web',
            description: 'Arquitectura backend, frontend moderno, APIs RESTful y buenas prácticas.'
        },
        {
            name: 'Bases de Datos',
            slug: 'bases-de-datos',
            description: 'Modelado documental con MongoDB, optimización de índices y escalabilidad.'
        },
        {
            name: 'Seguridad Informática',
            slug: 'seguridad-informatica',
            description: 'Autenticación, control de acceso basado en roles y protección contra vulnerabilidades.'
        }
    ];

    const categoriasCreadas = [];
    for (const cat of categoriasBase) {
        const doc = await Category.findOneAndUpdate(
            { slug: cat.slug },
            { $setOnInsert: { ...cat, status: 'active' } },
            { upsert: true, new: true }
        );
        categoriasCreadas.push(doc);
    }
    console.log(`Categorías globales verificadas: ${categoriasCreadas.length}`);

    let blogDemo = await Blog.findOne({ slug: 'ingenieria-conocimiento-unah' });
    if (!blogDemo) {
        blogDemo = await Blog.create({
            ownerId: autor._id,
            name: 'Ingeniería del Conocimiento UNAH',
            description: 'Blog técnico dedicado a sistemas expertos, Node.js y arquitectura de software.',
            slug: 'ingenieria-conocimiento-unah',
            logoUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475.jpg',
            coverUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c.jpg',
            status: 'active'
        });
        console.log(`Blog de ejemplo creado: ${blogDemo.slug}`);
    }

    let postPublicado = await Post.findOne({ slug: 'introduccion-arquitectura-cms-express' });
    if (!postPublicado) {
        postPublicado = await Post.create({
            blogId: blogDemo._id,
            authorId: autor._id,
            title: 'Introducción a la Arquitectura de un CMS Multiusuario con Express y MongoDB',
            slug: 'introduccion-arquitectura-cms-express',
            excerpt: 'Guía práctica sobre diseño en capas, control de roles, sanitización y borrado lógico en Node.js.',
            content:
                '<p>Construir un CMS moderno requiere separar claramente las responsabilidades entre rutas, controladores, servicios y modelos.</p><p>Además, aplicar validaciones estrictas en el servidor garantiza la integridad de las publicaciones y la seguridad de los usuarios.</p>',
            coverUrl: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6.jpg',
            categoryId: categoriasCreadas[1]._id,
            tags: ['nodejs', 'express', 'mongodb', 'arquitectura'],
            status: 'published',
            publishedAt: new Date()
        });

        await Post.create({
            blogId: blogDemo._id,
            authorId: autor._id,
            title: 'Borrador: Motores de Inferencia en Sistemas Expertos',
            slug: 'borrador-motores-inferencia-sistemas-expertos',
            excerpt: 'Notas iniciales sobre encadenamiento hacia adelante y hacia atrás.',
            content: '<p>Artículo en preparación...</p>',
            categoryId: categoriasCreadas[0]._id,
            tags: ['ia', 'sistemas-expertos'],
            status: 'draft',
            publishedAt: null
        });

        await Comment.create({
            postId: postPublicado._id,
            authorId: admin._id,
            body: 'Excelente artículo inaugural para la plataforma CMS.',
            status: 'visible'
        });

        await Reaction.create({
            postId: postPublicado._id,
            userId: admin._id,
            type: 'like'
        });

        console.log('Publicaciones, comentario y reacción de demostración registrados.');
    }

    await mongoose.connection.close();
    console.log('Proceso seed finalizado exitosamente.');
}

ejecutarSeed().catch((err) => {
    console.error('Error ejecutando seed:', err.message);
    process.exit(1);
});
