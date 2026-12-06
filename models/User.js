const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },
        username: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            minlength: 3,
            maxlength: 30
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 120
        },
        passwordHash: {
            type: String,
            required: true,
            select: false
        },
        role: {
            type: String,
            enum: ['reader', 'author', 'admin'],
            default: 'author',
            index: true
        },
        bio: {
            type: String,
            default: '',
            maxlength: 500
        },
        avatarUrl: {
            type: String,
            default: ''
        },
        status: {
            type: String,
            enum: ['active', 'inactive', 'suspended'],
            default: 'active',
            index: true
        }
    },
    {
        timestamps: true,
        toJSON: {
            transform(_doc, ret) {
                delete ret.passwordHash;
                delete ret.__v;
                return ret;
            }
        },
        toObject: {
            transform(_doc, ret) {
                delete ret.passwordHash;
                delete ret.__v;
                return ret;
            }
        }
    }
);

const User = mongoose.model('User', userSchema);
module.exports = User;
