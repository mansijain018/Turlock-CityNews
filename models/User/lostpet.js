const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const lostPetSchema = new mongoose.Schema({
  categories: { type: ObjectId, ref: 'cateogries' },
  applicantName: { type: String, trim: true },
  lostPetId: { type: String, unique: true },
  phoneNumber: { type: String, trim: true },
  email: { type: String, trim: true },
  title: { type: String, trim: true },
  postContent: { type: String, trim: true },
  postMedia: { type: String, trim: true },
  addedByType: { type: String, enum: ['User', 'Admin'], required: false },
  addedBy: { type: ObjectId, refPath: 'addedByType', required: true },
  postLikes: [{ type: ObjectId, ref: 'User' }],
  postViews: [{ type: ObjectId, ref: 'User' }],
  postComments: [{ type: ObjectId, ref: 'Comment' }],
  deleted: { type: Boolean, default: false },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: false }
},
  { timestamps: true })

module.exports = mongoose.model('Lostpet', lostPetSchema)

