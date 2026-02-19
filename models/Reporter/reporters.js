const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const ReporterSchema = new mongoose.Schema({
  fullName: { type: String, trim: true, required :false },
  email: { type: String, trim: true },
  password: { type: String, trim: true },
  phone: { type: String, required :false },
  otp: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },  
  deleted: { type: Boolean, default: false },
  isVerified: { type: Boolean, default: false },
  isRegisterVerified : { type:Boolean , default: false},
  profileImage: { type: String, trim: true,required :false , default: '' },
  ssnNumber: { type: String, trim: true,required :false  },
  playerId: { type: String, trim: true, default: null },
  postPosition: { type: String, trim: true, required: false },
  postLocation: { type: String, trim: true, required: false },
  postArea: { type: String, trim: true, required: false },
  rejectionReason: { type: String, trim: true, required: false },
  ImageCaption:{ type: String, trim: true, required: false },
  isSocial: { type: Boolean, required: false },
  socialType:{type: String, trim: true, required: false }, // google ,facebook , apple
  socialToken:{type: String, trim: true, required: false }
},
{timestamps : true})                                                      

module.exports = mongoose.model('Reporter', ReporterSchema)
  