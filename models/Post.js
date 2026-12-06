const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
    {
        blogId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Blog',
            required: true,
            index: true
        },
        authorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 200
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        excerpt: {
            type: String,
            default: '',
            maxlength: 500
        },
        content: {
            type: String,
            default: '',
            maxlength: 150000
        },
        coverUrl: {
            type: String,
            default: ''
        },
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Category',
            default: null,
            index: true
        },
        tags: {
            type: [String],
            default: [],
            index: true
        },
        status: {
            type: String,
            enum: ['draft', 'published', 'archived', 'hidden'],
            default: 'draft',
            index: true
        },
        publishedAt: {
            type: Date,
            default: null,
            index: true
        }
    },
    {
        timestamps: true,
        toJSON: {
            transform(_doc, ret) {
                delete ret.__v;
                return ret;
            }
        }
    }
);

postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ authorId: 1, status: 1, updatedAt: -1 });

const Post = mongoose.model('Post', postSchema);
module.exports = Post;
