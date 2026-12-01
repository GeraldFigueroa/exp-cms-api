const mongoose = require('mongoose');

const reactionSchema = new mongoose.Schema(
    {
        postId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Post',
            required: true,
            index: true
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        type: {
            type: String,
            enum: ['like'],
            default: 'like'
        }
    },
    {
        timestamps: { createdAt: true, updatedAt: false },
        toJSON: {
            transform(_doc, ret) {
                delete ret.__v;
                return ret;
            }
        }
    }
);

// Regla de negocio: un usuario no puede registrar dos reacciones iguales para el mismo artículo
reactionSchema.index({ postId: 1, userId: 1, type: 1 }, { unique: true });

const Reaction = mongoose.model('Reaction', reactionSchema);
module.exports = Reaction;
