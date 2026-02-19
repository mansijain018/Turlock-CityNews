const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
  title: { type: String, required: false },
  bannerType: { type: String, required: false },
  description: { type: String, required: false },
  startDate: { type: Date, required: false },
  endDate: { type: Date, required: false },
  imageNavLink: { type: String, required: false },
  bannerImage: { type: String, required: false }, // Path or URL to the uploaded image
  createdAt: { type: Date, default: Date.now },
  bannerScreen: { type: String, required: false },
  bannerPosition: { type: String, required: false },
  bannerLocation: { type: String, required: false },
  bannerFor: { type: String, required: false },
  count: { type: Number, default: 0 },

});

module.exports = mongoose.model('Banner', bannerSchema);