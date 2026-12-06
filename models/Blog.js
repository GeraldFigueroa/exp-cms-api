const mongoose = require('mongoose');

const blogSchema = new mongoose.Schema(
    {
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 120
        },
        description: {
            type: String,
            default: '',
            maxlength: 1000
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        logoUrl: {
            type: String,
            default: ''
        },
        coverUrl: {
            type: String,
            default: ''
        },
        theme: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({
                primaryColor: '#2563eb',
                fontFamily: 'Inter, sans-serif',
                layout: 'standard'
            })
        },
        status: {
            type: String,
            enum: ['active', 'inactive', 'archived', 'suspended'],
            default: 'active',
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

const Blog = mongoose.model('Blog', blogSchema);
module.exports = Blog;
