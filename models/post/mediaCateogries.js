const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const mediaCateogriesSchema = new mongoose.Schema({
  categoryName: { type: String, required: false },
  categoryCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
}, { timestamps: true });


module.exports = mongoose.model('MediaCateogries', mediaCateogriesSchema)
