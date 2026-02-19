// models/User/ReplyReport.js// models/User/ReplyReport.js
const mongoose = require('mongoose');
const { ObjectId } = require('mongodb');


const replyReportSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    commentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', required: true },
    replyId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, default: 'No reason provided' }
}, { timestamps: true });

module.exports = mongoose.model('ReplyReport', replyReportSchema);