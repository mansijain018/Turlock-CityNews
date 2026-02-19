const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const adminSchema = new mongoose.Schema({
  firstName: { type: String, trim: true },
  lastName: { type: String, trim: true },
  profile:{ type: String, trim: true },
  email: { type: String, trim: true },
  password: { type: String, trim: true },
  phone: { type: String, trim: true },
  playerId: { type: String, trim: true, default: null },
  pushNotifications: { type: Boolean, default: false },
  deleted: { type: Boolean, default: false },


},
{  timestamps: true })

module.exports = mongoose.model('Admin', adminSchema)
