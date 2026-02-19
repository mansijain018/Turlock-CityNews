const mongoose = require('mongoose');
const {ObjectId} = require('mongodb');
const Schema = mongoose.Schema;

const TipSchema = new Schema({
    tipAmount: { type: Number, required: true },
    tipFor: {type:ObjectId, ref:'post'},
    user: { type: ObjectId, ref: 'User' }, 
  },
  { timestamps: true }
);

module.exports = mongoose.model('Tip', TipSchema);