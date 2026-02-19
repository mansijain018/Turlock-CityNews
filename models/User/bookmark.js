const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema;

const bookmarkSchema = new mongoose.Schema({
    userId: { type: ObjectId, ref: 'User', required: true },
    addedBy: { type: ObjectId, ref: 'User', required: true }, // 🔥 new field

    itemId: { type: ObjectId, required: true, refPath: 'itemType' },
    itemType: {
        type: String,
        required: true,
        enum: ['LostPet', 'Post', 'BusinessDirectory', 'ForumPost', 'UserPlan'] // Must match model names
    },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Bookmark', bookmarkSchema);