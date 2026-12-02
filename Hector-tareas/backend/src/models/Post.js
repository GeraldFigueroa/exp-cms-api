const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
  {
    blogId: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, trim: true, maxlength: 180, default: "" },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 180 },
    excerpt: { type: String, trim: true, maxlength: 300, default: "" },
    content: { type: String, maxlength: 100000, default: "" },
    coverUrl: { type: String, trim: true, maxlength: 500, default: "" },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    status: { type: String, enum: ["borrador", "publicado", "archivado"], default: "borrador" },
    publishedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

postSchema.index({ slug: 1 }, { unique: true });
postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ authorId: 1, status: 1 });
postSchema.index({ blogId: 1, status: 1 });

module.exports = mongoose.model("Post", postSchema);
