const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const mediaFilesSchema = new mongoose.Schema({
  mediaFile: { type: String, required: false },
  mediaFileCategory: { type: ObjectId, ref: 'MediaCateogries' },
  mediaFileCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
}, { timestamps: true });


module.exports = mongoose.model('MediaFiles', mediaFilesSchema)
