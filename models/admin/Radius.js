const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')


const RadiusSchema = new mongoose.Schema({
     title: { type: String, required: false },
     description: { type: String, required: false },
     parameters: { type: [[mongoose.Schema.Types.Mixed]], required: false }, // Array of arrays
     createdBy: { type: ObjectId, ref: 'Admin', required: false },
     postMedia: { type: String, trim: true },
     userInRadius: { type: Array, default: [] },

},
     { timestamps: true }

);

module.exports = mongoose.model('Radius', RadiusSchema)