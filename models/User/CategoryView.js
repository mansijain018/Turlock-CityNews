const mongoose = require('mongoose');

const categoryViewSchema = new mongoose.Schema({
     userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
     categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'cateogries', required: true },
     lastViewedAt: { type: Date, default: new Date(0) }, // start from epoch
}, { timestamps: true });

categoryViewSchema.index({ userId: 1, categoryId: 1 }, { unique: true });

module.exports = mongoose.model('CategoryView', categoryViewSchema);