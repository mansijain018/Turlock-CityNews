const { ObjectId } = require('mongodb')
const mongoose = require('mongoose');

const galarySchema = new mongoose.Schema({
     url: {
          type: String,
          required: true
     },
     type: {
          type: String,
          enum: ['image'],
          required: true
     },

     caption: {
          
          type: String, 
          required: false 
     
     },


     uploadedAt: {
          type: Date,
          default: Date.now
     },
     uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Admin',
          required: false
     },
     likes: [{ type: ObjectId, ref: 'User', default: [] }],
     comments: [{ type: ObjectId, ref: 'Comment', default: [] }],

});

module.exports = mongoose.model('Galary', galarySchema);
