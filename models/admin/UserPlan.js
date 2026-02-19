const { ObjectId } = require('mongodb')
const mongoose = require('mongoose');

const userPlanSchema = new mongoose.Schema({
     businessdirectorieId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessDirectory', required: true },
     planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
     //createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: false },
     createdBy: { type: mongoose.Schema.Types.ObjectId, required: false, refPath: 'createdByModel' },
     createdByModel: { type: String, enum: ['User', 'Admin'], required: false }, // Store model name
     
     // New fields for listing information
     zipCode: { type: String, required: true },
     shortDescription: { type: String, required: true },
     description: { type: String, required: true },
     phone: { type: String, required: true },
     address: { type: String, required: true },
     images: [{ type: String }],
     status: { type: String, required: false },

     createdAt: { type: Date, default: Date.now }
});

const UserPlan = mongoose.model('UserPlan', userPlanSchema);
module.exports = UserPlan;





