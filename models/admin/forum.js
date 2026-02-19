const mongoose = require('mongoose');
const { ObjectId } = require('mongodb')


const forumPostSchema = new mongoose.Schema({
     profileImage: { type: String, required: false },
     Participant: { type: Number, required: false },
     Title: { type: String, required: true },
     Description: { type: String, required: true },
     startDate: { type: Date, default: Date.now },
     categories: { type: ObjectId, ref: 'cateogries' },
     postCategory: { type: String, required: false },
     postComments: [{ type: ObjectId, ref: 'Comment' }],

});
const ForumPost = mongoose.model('ForumPost', forumPostSchema);

module.exports = ForumPost;