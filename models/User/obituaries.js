// const { ObjectId } = require('mongodb')
// const mongoose = require('mongoose')

// const obituariesSchema = new mongoose.Schema({
//   categories: { type: String, required: true  },
//   applicantName: { type: String, trim: true },
//   phoneNumber: { type: String, trim: true },
//   email: { type: String, trim: true },
//   postContent: { type: String, trim: true },
//   postMedia: { type: String, trim: true },
//   addedBy: { type: ObjectId, ref: 'User', required: true },  
//   postLikes : [{ type: ObjectId, ref: 'User' }],
//   postViews : [{ type: ObjectId, ref: 'User' }],
//   postComments : [{ type: ObjectId, ref: 'Comment' }],
//   deleted: { type: Boolean, default: false },
// },
// {timestamps : true})

// module.exports = mongoose.model('obituaries', obituariesSchema)