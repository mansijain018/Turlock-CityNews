const mongoose = require('mongoose');
const { ObjectId } = require('mongodb')

const businessDirectorySchema = new mongoose.Schema({
  category: { type: String, required: false }, // Category (e.g., Advertising & Media)
  title: { type: String, required: false }, 
  postMedia: { type: String, required: false },   // Listing title
  description: { type: String },             // Description (optional)
  website: { type: String },                 // Website URL
  phone: { type: String },                   // Phone number
  address: { type: String },                 // Address
  createdAt: { type: Date, default: Date.now },
  businessdirectorieId: {type: mongoose.Schema.Types.ObjectId,ref: 'BusinessDirectory',required: false},
  planId: {type: mongoose.Schema.Types.ObjectId,ref: 'Plan',required: false},
  createdBy: {type: mongoose.Schema.Types.ObjectId,ref: 'Admin',required: false},
  status: { type: String, required: false },

});

const BusinessDirectory = mongoose.model('BusinessDirectory', businessDirectorySchema);

module.exports = BusinessDirectory;