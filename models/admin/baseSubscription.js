const { ObjectId } = require('mongodb')
const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  createdBy: { type: ObjectId, ref: 'Admin', required: false },
  planType: { type: String, required: false },
  price: { type: Number, required: false },
  monthlyPrice: { type: Number, required: false },
  features: { type: [String], required: false },
  startDate: { type: Date, default: Date.now, required: false },
  status: { type: String, enum: ['active', 'inactive'], required: false }

});

module.exports = mongoose.model('baseSubscription', subscriptionSchema);