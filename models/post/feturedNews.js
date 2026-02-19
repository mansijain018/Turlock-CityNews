const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const featuredNewsSchema = new mongoose.Schema({
  title: { type: String, required: true },
  media: { type: String, required: true },
  description: { type: String, required: true },
  categoryCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
}, { timestamps: true });


module.exports = mongoose.model('FeaturedNewsSchema', featuredNewsSchema)
