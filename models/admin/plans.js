const { ObjectId } = require('mongodb');
const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
    planName: { type: String, required: true },
    description: { type: String }, 
    price: { type: Number, default: 0 }, //(0 for free plans)
    duration: { type: String, default: 'Never Expires' }, 
    features: [{ type: String }],
    imageLimit: { type: Number, default: 1 }, // Number of images allowed for the plan
    additionalFeatures: { 
        listingContactForm: { type: Boolean, default: false },
        googleMapsSupport: { type: Boolean, default: false },
        ratingsSupport: { type: Boolean, default: false },
        fileAttachment: { type: Boolean, default: false }
    },
    isFree: { type: Boolean, default: false },
    isRecurring: { type: Boolean, default: false }, // Whether the plan is recurring
    createdBy: { type: ObjectId, ref: 'Admin' }, // Reference to the admin who created the plan
    createdAt: { type: Date, default: Date.now }, // Timestamp for plan creation
    updatedAt: { type: Date, default: Date.now }, 
});


planSchema.pre('save', function (next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('Plan', planSchema);
