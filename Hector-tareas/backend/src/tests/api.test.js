const assert = require("assert");

const baseUrl = process.env.TEST_API_URL || "http://localhost:3000";

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const payload = await response.json();
  return { status: response.status, payload };
}

async function run() {
  const health = await request("/api/health");
  assert.equal(health.status, 200);

  const emptyRegistration = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" }
  });
  assert.equal(emptyRegistration.status, 400);

  const invalidRegistration = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Registro inválido",
      username: "nombre no válido",
      email: "mal-correo",
      password: "Prueba123!"
    })
  });
  assert.equal(invalidRegistration.status, 400);

  const duplicate = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Duplicado",
      username: "duplicado",
      email: "admin@cms.local",
      password: "Prueba123!"
    })
  });
  assert.equal(duplicate.status, 409);

  const badLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@cms.local", password: "incorrecta" })
  });
  assert.equal(badLogin.status, 401);

  const publicPosts = await request("/api/posts");
  assert.equal(publicPosts.status, 200);
  assert(publicPosts.payload.data.every((post) => post.status === "publicado"));
  assert(publicPosts.payload.data.length > 0);

  const firstPublicPost = publicPosts.payload.data[0];
  const combinedFilter = await request(
    `/api/posts?author=${encodeURIComponent(firstPublicPost.authorId.username)}&blog=${encodeURIComponent(firstPublicPost.blogId.slug)}&title=${encodeURIComponent(firstPublicPost.title.slice(0, 6))}&sort=oldest`
  );
  assert.equal(combinedFilter.status, 200);
  assert(combinedFilter.payload.data.some((post) => post._id === firstPublicPost._id));

  const secondAuthor = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Autor de prueba",
      username: `autor-${Date.now()}`,
      email: `autor-${Date.now()}@cms.local`,
      password: "Prueba123!"
    })
  });
  assert.equal(secondAuthor.status, 201);
  const forbiddenEdit = await request(`/api/posts/${firstPublicPost._id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secondAuthor.payload.token}`
    },
    body: JSON.stringify({ title: "Edición ajena" })
  });
  assert.equal(forbiddenEdit.status, 403);

  const literalSearch = await request("/api/posts?search=%5B");
  assert.equal(literalSearch.status, 200);

  const publicComments = await request(`/api/posts/${firstPublicPost._id}/comments?page=1&limit=5`);
  assert.equal(publicComments.status, 200);
  assert(Array.isArray(publicComments.payload.data));
  assert.equal(publicComments.payload.pagination.limit, 5);
  assert(publicComments.payload.data.every((comment) => comment.status === "visible"));

  const draft = await request("/api/posts/articulo-en-borrador");
  assert.equal(draft.status, 404);

  const authorLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "hector@cms.local", password: "Prueba123!" })
  });
  assert.equal(authorLogin.status, 200);
  const currentUser = await request("/api/auth/me", {
    headers: { Authorization: `Bearer ${authorLogin.payload.token}` }
  });
  assert.equal(currentUser.status, 200);
  assert.equal(currentUser.payload.data.passwordHash, undefined);
  const authorHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${authorLogin.payload.token}`
  };

  const profile = await request("/api/me/profile", { headers: authorHeaders });
  assert.equal(profile.status, 200);
  const updatedProfile = await request("/api/me/profile", {
    method: "PUT",
    headers: authorHeaders,
    body: JSON.stringify({ name: profile.payload.data.name })
  });
  assert.equal(updatedProfile.status, 200);
  const dashboard = await request("/api/me/dashboard", { headers: authorHeaders });
  assert.equal(dashboard.status, 200);

  const mePosts = await request("/api/me/posts", { headers: authorHeaders });
  assert.equal(mePosts.status, 200);

  const invalidDraft = await request("/api/posts", {
    method: "POST",
    headers: authorHeaders,
    body: JSON.stringify({ title: "", content: "" })
  });
  assert.equal(invalidDraft.status, 201);

  const publishInvalid = await request(`/api/posts/${invalidDraft.payload.data._id}/publish`, {
    method: "PATCH",
    headers: authorHeaders,
    body: "{}"
  });
  assert.equal(publishInvalid.status, 400);

  const oversizedContent = await request("/api/posts", {
    method: "POST",
    headers: authorHeaders,
    body: JSON.stringify({ title: "Texto demasiado extenso", content: "x".repeat(100001) })
  });
  assert.equal(oversizedContent.status, 400);

  const commentWithoutLogin = await request("/api/posts/000000000000000000000000/comments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body: "Prueba" })
  });
  assert.equal(commentWithoutLogin.status, 401);

  const rejectedUpload = await fetch(`${baseUrl}/api/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authorLogin.payload.token}` },
    body: (() => {
      const form = new FormData();
      form.append("image", new Blob(["not an image"], { type: "text/plain" }), "nota.txt");
      return form;
    })()
  });
  assert.equal(rejectedUpload.status, 400);

  const adminLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@cms.local", password: "Prueba123!" })
  });
  const adminHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminLogin.payload.token}`
  };
  const selfDeactivation = await request(`/api/admin/users/${adminLogin.payload.data.id}/status`, {
    method: "PATCH",
    headers: adminHeaders,
    body: JSON.stringify({ status: "inactive" })
  });
  assert.equal(selfDeactivation.status, 400);

  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const testCategory = await request("/api/admin/categories", {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ name: `Categoria-${uniqueSuffix}` })
  });
  assert.equal(testCategory.status, 201);
  const updatedCategory = await request(`/api/admin/categories/${testCategory.payload.data._id}`, {
    method: "PUT",
    headers: adminHeaders,
    body: JSON.stringify({ name: `Categoria-editada-${uniqueSuffix}` })
  });
  assert.equal(updatedCategory.status, 200);
  const categoryPost = await request("/api/posts", {
    method: "POST",
    headers: authorHeaders,
    body: JSON.stringify({
      title: `Borrador categoria ${uniqueSuffix}`,
      content: "Contenido de prueba de una publicación en borrador.",
      categoryId: testCategory.payload.data._id
    })
  });
  assert.equal(categoryPost.status, 201);
  const deactivatedCategory = await request(`/api/admin/categories/${testCategory.payload.data._id}`, {
    method: "DELETE",
    headers: adminHeaders
  });
  assert.equal(deactivatedCategory.status, 200);
  assert.equal(deactivatedCategory.payload.data.status, "inactive");
  const ownPostsAfterDeactivation = await request("/api/me/posts", { headers: authorHeaders });
  const retainedCategoryPost = ownPostsAfterDeactivation.payload.data.find(
    (post) => post._id === categoryPost.payload.data._id
  );
  assert.equal(String(retainedCategoryPost.categoryId._id), testCategory.payload.data._id);

  const report = await request("/api/reports", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secondAuthor.payload.token}`
    },
    body: JSON.stringify({
      targetType: "post",
      targetId: firstPublicPost._id,
      reason: "Contenido de prueba inapropiado"
    })
  });
  assert.equal(report.status, 201);
  const duplicateReport = await request("/api/reports", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secondAuthor.payload.token}`
    },
    body: JSON.stringify({
      targetType: "post",
      targetId: firstPublicPost._id,
      reason: "Otro motivo de reporte"
    })
  });
  assert.equal(duplicateReport.status, 409);
  const reports = await request("/api/admin/reports?status=pending", { headers: adminHeaders });
  assert.equal(reports.status, 200);
  assert(reports.payload.data.some((item) => item._id === report.payload.data._id));
  const resolvedReport = await request(`/api/admin/reports/${report.payload.data._id}`, {
    method: "PATCH",
    headers: adminHeaders,
    body: JSON.stringify({ status: "resolved", resolutionNote: "Revisado" })
  });
  assert.equal(resolvedReport.status, 200);
  assert.equal(resolvedReport.payload.data.status, "resolved");

  const metrics = await request("/api/admin/metrics", { headers: adminHeaders });
  assert.equal(metrics.status, 200);
  assert(metrics.payload.data.users >= 4);

  const categorySearch = await request("/api/posts?category=bases-de-datos");
  assert.equal(categorySearch.status, 200);
  assert(categorySearch.payload.data.every((post) => post.categoryId?.slug === "bases-de-datos"));

  console.log("Pruebas integradas de autenticación, permisos, administración, seguridad e interacciones completadas.");
}

run().catch((error) => {
  console.error("Falló una prueba:", error.message);
  process.exit(1);
});
