const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const PurchedBasePlanSchema = new mongoose.Schema({
  plan:{type:ObjectId,ref:"baseSubscription"},
  subscribedBy :{type:ObjectId,ref:"User"},
  subscribedAt: {type: Date, default: Date.now},
  amount:{ type: String, required: true },
  subscriptionName: { type: String, required: true },
  duration:{ type: Number, required: true },
  name: { type: String, required: true },
  country:{ type: String, required: true },
  phone: { type: Number, required: true },
  email : { type: String, required: true },
  confirmEmail: { type: String, required: true },
  isCancelled: { type: Boolean, default: false },
  cancelledAt: { type: Date },
  isUpgrade: { type: Boolean, default: false }, // Indicates if the plan was upgraded
  upgradedAt: { type: Date },
},
{timestamps : true})                                                      
  
module.exports = mongoose.model('purchedBasePlan', PurchedBasePlanSchema)
    