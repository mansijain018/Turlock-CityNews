const mongoose = require('mongoose');
const { ObjectId } = require('mongodb')


const newsCategorySchema = new mongoose.Schema({
     Politics: { type: Boolean, default: false },
     Breaking: { type: Boolean, default: false },
     Economy: { type: Boolean, default: false },
     Health: { type: Boolean, default: false },
     Crime: { type: Boolean, default: false },
     Local_News: { type: Boolean, default: false },
     International_Affairs: { type: Boolean, default: false },
     Weather: { type: Boolean, default: false },
     Opinion_Editorial: { type: Boolean, default: false },
     Business: { type: Boolean, default: false },
     Social_Issues: { type: Boolean, default: false },
     Public_Health: { type: Boolean, default: false },
     Public_Safety: { type: Boolean, default: false },
     Financial: { type: Boolean, default: false },
     Investigative: { type: Boolean, default: false },
     Live: { type: Boolean, default: false},
     addedBy: { type: ObjectId, ref: 'User', required: true },


}, { timestamps: true }); // Optional: Add timestamps for createdAt and updatedAt

const NewsCategory = mongoose.model('NewsCategory', newsCategorySchema);
module.exports = NewsCategory;
