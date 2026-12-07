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
            { upsert: true, returnDocument: 'after' }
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
    }

    await Post.findOneAndUpdate(
        { slug: 'borrador-motores-inferencia-sistemas-expertos' },
        {
            $setOnInsert: {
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
            }
        },
        { upsert: true, returnDocument: 'after' }
    );

    const autoresAdicionales = [
        {
            email: process.env.SEED_AUTHOR_TWO_EMAIL || 'ana@cms.unah.edu.hn',
            password: process.env.SEED_AUTHOR_TWO_PASSWORD || 'AutoraDos2026secure',
            username: 'ana-sistemas',
            name: 'Ana Sistemas',
            bio: 'Artículos de sistemas expertos e inteligencia artificial.',
            blog: {
                name: 'Sistemas Expertos al Día',
                slug: 'sistemas-expertos-al-dia',
                description: 'Conceptos y ejemplos de inteligencia artificial simbólica.',
                categoryId: categoriasCreadas[0]._id,
                posts: [
                    {
                        title: 'Reglas y conocimiento en sistemas expertos',
                        slug: 'reglas-conocimiento-sistemas-expertos',
                        excerpt: 'Una introducción a las reglas de producción y las bases de conocimiento.',
                        content: '<p>Los sistemas expertos representan conocimiento mediante reglas que relacionan hechos y conclusiones para resolver problemas específicos.</p>',
                        tags: ['sistemas-expertos', 'inteligencia-artificial'],
                        status: 'published'
                    },
                    {
                        title: 'Borrador: estrategias de inferencia',
                        slug: 'borrador-estrategias-inferencia',
                        excerpt: 'Apuntes sobre estrategias para recorrer reglas.',
                        content: '<p>Notas de trabajo sobre motores de inferencia.</p>',
                        tags: ['inferencia', 'ia'],
                        status: 'draft'
                    }
                ]
            }
        },
        {
            email: process.env.SEED_AUTHOR_THREE_EMAIL || 'carlos@cms.unah.edu.hn',
            password: process.env.SEED_AUTHOR_THREE_PASSWORD || 'AutorTres2026secure',
            username: 'carlos-datos',
            name: 'Carlos Datos',
            bio: 'Buenas prácticas de MongoDB y diseño de aplicaciones web.',
            blog: {
                name: 'Datos y Aplicaciones',
                slug: 'datos-y-aplicaciones',
                description: 'Modelado, persistencia y desarrollo de aplicaciones web.',
                categoryId: categoriasCreadas[2]._id,
                posts: [
                    {
                        title: 'Índices para consultas frecuentes en MongoDB',
                        slug: 'indices-consultas-mongodb',
                        excerpt: 'Cómo elegir índices para acelerar consultas habituales.',
                        content: '<p>Un índice bien elegido reduce el trabajo de búsqueda y debe corresponder a los filtros y ordenamientos que utiliza la aplicación.</p>',
                        tags: ['mongodb', 'bases-de-datos'],
                        status: 'published'
                    },
                    {
                        title: 'Borrador: consultas por blog',
                        slug: 'borrador-consultas-por-blog',
                        excerpt: 'Notas sobre consultas y referencias entre documentos.',
                        content: '<p>Notas de trabajo sobre consultas relacionadas con blogs.</p>',
                        tags: ['mongodb', 'consultas'],
                        status: 'draft'
                    }
                ]
            }
        }
    ];

    const publicacionesParaComentarios = [{ post: postPublicado }];

    for (const autorDatos of autoresAdicionales) {
        let autorAdicional = await User.findOne({ email: autorDatos.email });
        if (!autorAdicional) {
            autorAdicional = await User.findOne({ username: autorDatos.username });
        }
        if (!autorAdicional) {
            autorAdicional = await User.create({
                name: autorDatos.name,
                username: autorDatos.username,
                email: autorDatos.email,
                passwordHash: await generarHashPassword(autorDatos.password),
                role: 'author',
                bio: autorDatos.bio,
                status: 'active'
            });
            console.log(`Autor de ejemplo creado: ${autorDatos.email}`);
        }

        let blogAdicional = await Blog.findOne({ slug: autorDatos.blog.slug });
        if (!blogAdicional) {
            blogAdicional = await Blog.create({
                ownerId: autorAdicional._id,
                name: autorDatos.blog.name,
                description: autorDatos.blog.description,
                slug: autorDatos.blog.slug,
                status: 'active'
            });
        }

        for (const postDatos of autorDatos.blog.posts) {
            let post = await Post.findOne({ slug: postDatos.slug });
            if (!post) {
                post = await Post.create({
                    blogId: blogAdicional._id,
                    authorId: autorAdicional._id,
                    title: postDatos.title,
                    slug: postDatos.slug,
                    excerpt: postDatos.excerpt,
                    content: postDatos.content,
                    categoryId: autorDatos.blog.categoryId,
                    tags: postDatos.tags,
                    status: postDatos.status,
                    publishedAt: postDatos.status === 'published' ? new Date() : null
                });
            }

            if (post.status === 'published') {
                publicacionesParaComentarios.push({ post });
            }
        }
    }

    for (const [indice, publicacion] of publicacionesParaComentarios.entries()) {
        const comentariosDemo = [
            {
                postId: publicacion.post._id,
                authorId: admin._id,
                body: `Comentario de demostración ${indice + 1}: contenido útil para la comunidad.`
            },
            {
                postId: publicacion.post._id,
                authorId: autor._id,
                body: `Aporte de demostración ${indice + 1}: gracias por compartir este artículo.`
            }
        ];

        for (const comentario of comentariosDemo) {
            const existe = await Comment.exists({
                postId: comentario.postId,
                authorId: comentario.authorId,
                body: comentario.body
            });
            if (!existe) {
                await Comment.create({ ...comentario, status: 'visible' });
            }
        }
    }

    const reaccionExiste = await Reaction.exists({
        postId: postPublicado._id,
        userId: admin._id,
        type: 'like'
    });
    if (!reaccionExiste) {
        await Reaction.create({
            postId: postPublicado._id,
            userId: admin._id,
            type: 'like'
        });
    }

    console.log('Blogs, publicaciones, comentarios y reacción de demostración verificados.');
    await mongoose.connection.close();
    console.log('Proceso seed finalizado exitosamente.');
}

ejecutarSeed().catch((err) => {
    console.error('Error ejecutando seed:', err.message);
    process.exit(1);
});
