const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
    {
        targetType: {
            type: String,
            enum: ['post', 'comment', 'blog', 'user'],
            required: true,
            index: true
        },
        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            index: true
        },
        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        reason: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 1000
        },
        status: {
            type: String,
            enum: ['pending', 'reviewed', 'resolved', 'dismissed'],
            default: 'pending',
            index: true
        },
        resolutionNote: {
            type: String,
            default: '',
            maxlength: 1000
        },
        resolvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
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

const Report = mongoose.model('Report', reportSchema);
module.exports = Report;
