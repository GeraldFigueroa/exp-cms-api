const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: ["post", "comment", "blog", "user"], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
    status: {
      type: String,
      enum: ["pending", "reviewed", "resolved", "dismissed"],
      default: "pending"
    },
    resolutionNote: { type: String, trim: true, maxlength: 1000, default: "" },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true, toJSON: { virtuals: false } }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index(
  { targetType: 1, targetId: 1, reportedBy: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

module.exports = mongoose.model("Report", reportSchema);
