require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const User = require("./models/User");
const Blog = require("./models/Blog");
const Category = require("./models/Category");
const Post = require("./models/Post");
const Comment = require("./models/Comment");
const Reaction = require("./models/Reaction");
const Report = require("./models/Report");

async function seed() {
  await connectDB();
  await Promise.all([
    User.deleteMany({}),
    Blog.deleteMany({}),
    Category.deleteMany({}),
    Post.deleteMany({}),
    Comment.deleteMany({}),
    Reaction.deleteMany({}),
    Report.deleteMany({})
  ]);

  const passwordHash = await bcrypt.hash("Prueba123!", 12);
  const admin = await User.create({
    name: "Administrador",
    username: "admin",
    email: "admin@cms.local",
    passwordHash,
    role: "administrador"
  });
  const author = await User.create({
    name: "Hector Fortin",
    username: "hector",
    email: "hector@cms.local",
    passwordHash,
    role: "autor",
    bio: "Autor de prueba"
  });
  const authorTwo = await User.create({
    name: "Maria Lopez",
    username: "maria",
    email: "maria@cms.local",
    passwordHash,
    role: "autor",
    bio: "Escritora de tecnologia"
  });
  const authorThree = await User.create({
    name: "Carlos Rivera",
    username: "carlos",
    email: "carlos@cms.local",
    passwordHash,
    role: "autor",
    bio: "Autor de datos y diseño"
  });

  const blog = await Blog.create({
    ownerId: author._id,
    name: "Bitacora de Hector",
    description: "Articulos de desarrollo web",
    slug: "bitacora-hector"
  });
  const category = await Category.create({
    name: "Desarrollo Web",
    slug: "desarrollo-web",
    description: "JavaScript, Node.js y bases de datos"
  });
  const [categoryTwo, categoryThree] = await Category.create([
    { name: "Bases de Datos", slug: "bases-de-datos", description: "MongoDB y modelado" },
    { name: "Diseño Web", slug: "diseno-web", description: "HTML, CSS y accesibilidad" }
  ]);
  const blogTwo = await Blog.create({
    ownerId: authorTwo._id,
    name: "Código y Café",
    description: "Notas sobre desarrollo y tecnología",
    slug: "codigo-y-cafe"
  });
  const blogThree = await Blog.create({
    ownerId: authorThree._id,
    name: "Interfaces Modernas",
    description: "Experiencias sobre diseño y frontend",
    slug: "interfaces-modernas"
  });

  const posts = await Post.create([
    {
      blogId: blog._id,
      authorId: author._id,
      title: "Bienvenida al CMS",
      slug: "bienvenida-al-cms",
      excerpt: "Primer articulo de prueba",
      content: "<p>Contenido publicado de ejemplo.</p>",
      categoryId: category._id,
      tags: ["javascript", "nodejs"],
      status: "publicado",
      publishedAt: new Date()
    },
    {
      blogId: blog._id,
      authorId: author._id,
      title: "Articulo en borrador",
      slug: "articulo-en-borrador",
      content: "<p>Este contenido debe permanecer privado.</p>",
      categoryId: category._id,
      tags: ["mongodb"],
      status: "borrador"
    },
    {
      blogId: blogTwo._id,
      authorId: authorTwo._id,
      title: "MongoDB desde cero",
      slug: "mongodb-desde-cero",
      excerpt: "Conceptos básicos para modelar datos.",
      content: "<p>MongoDB permite trabajar con documentos flexibles.</p>",
      categoryId: categoryTwo._id,
      tags: ["mongodb", "base de datos"],
      status: "publicado",
      publishedAt: new Date(Date.now() - 86400000)
    },
    {
      blogId: blogThree._id,
      authorId: authorThree._id,
      title: "Diseño responsive accesible",
      slug: "diseno-responsive-accesible",
      excerpt: "Buenas prácticas para interfaces adaptables.",
      content: "<p>El diseño responsive mejora la experiencia en todos los dispositivos.</p>",
      categoryId: categoryThree._id,
      tags: ["css", "accesibilidad"],
      status: "publicado",
      publishedAt: new Date(Date.now() - 172800000)
    },
    {
      blogId: blogTwo._id,
      authorId: authorTwo._id,
      title: "API REST con Express",
      slug: "api-rest-express",
      excerpt: "Estructura recomendada para servicios web.",
      content: "<p>Express permite organizar rutas, controladores y middleware.</p>",
      categoryId: category._id,
      tags: ["express", "api"],
      status: "archivado",
      publishedAt: new Date(Date.now() - 259200000)
    }
  ]);

  await Comment.create([
    { postId: posts[0]._id, authorId: author._id, body: "Comentario de prueba visible.", status: "visible" },
    { postId: posts[2]._id, authorId: authorThree._id, body: "Muy útil para comenzar con MongoDB.", status: "visible" },
    { postId: posts[3]._id, authorId: author._id, body: "Recordatorio de buenas prácticas responsive.", status: "reported" }
  ]);
  await Reaction.create({
    postId: posts[0]._id,
    userId: author._id,
    type: "like"
  });
  await Reaction.create({
    postId: posts[2]._id,
    userId: author._id,
    type: "like"
  });

  console.log("Datos de prueba creados.");
  console.log("Administrador: admin@cms.local / Prueba123!");
  console.log("Autor: hector@cms.local / Prueba123!");
  console.log("Autores adicionales: maria@cms.local y carlos@cms.local / Prueba123!");
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
