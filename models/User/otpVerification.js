
const ObjectId = require('mongodb')
const mongoose = require('mongoose')

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  phone: { type: String, required: true },
  otp: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 5 * 60 * 1000) } // OTP expires in 5 minutes
})

module.exports = mongoose.model('OTPVerification', otpSchema)
     