const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const PostCategorySchema = new mongoose.Schema({
  categoryType: { type: String, required: false },
  categoryName: { type: String, required: false },
  categoryDescription: { type: String, required: false },
  categoryThumbnail: { type: String },
  categoryStatus: { type: String, required: false },
  categoryCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
}, { timestamps: true });


module.exports = mongoose.model('cateogries', PostCategorySchema)
