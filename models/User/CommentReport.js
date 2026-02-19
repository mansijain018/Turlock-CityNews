const mongoose = require('mongoose');

const commentReportSchema = new mongoose.Schema({
     userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
     commentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', required: true },
     postId: { type: mongoose.Schema.Types.ObjectId, ref: 'post', required: true }, // Reference to the post
     reason: { type: String }, 
}, { timestamps: true });



module.exports = mongoose.model('CommentReport', commentReportSchema);
