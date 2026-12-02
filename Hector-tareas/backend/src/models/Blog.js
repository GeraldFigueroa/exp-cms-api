const mongoose = require("mongoose");

const blogSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
    logoUrl: { type: String, trim: true, maxlength: 500, default: "" },
    coverUrl: { type: String, trim: true, maxlength: 500, default: "" },
    theme: { type: String, trim: true, default: "blue" },
    status: { type: String, enum: ["active", "inactive"], default: "active" }
  },
  { timestamps: true }
);

blogSchema.index({ slug: 1 }, { unique: true });
blogSchema.index({ ownerId: 1 });

module.exports = mongoose.model("Blog", blogSchema);
