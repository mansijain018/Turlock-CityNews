const { ObjectId } = require('mongodb')
const mongoose = require('mongoose');

const BuisnessSchema = new mongoose.Schema({
    businessName: { type: String, required: true },
    businessCreatedBy : { type: ObjectId, ref: 'Admin' },

});

module.exports = mongoose.model('Buisness', BuisnessSchema);
