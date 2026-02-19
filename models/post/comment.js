const mongoose = require('mongoose');
const { ObjectId } = require('mongodb');


const ReplySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  replyText: { type: String, required: true },
  taggedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required:false }],
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],  // Add likes here
  hiddenForUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], 
  createdAt: { type: Date, default: Date.now }
});



const commentSchema = new mongoose.Schema({
  postId: { type: ObjectId, required: true, refPath: 'postType' }, // Dynamic reference
  postType: { type: String, required: true, enum: ['post','lostpet','ForumPost','Galary']}, // Determines the model to reference
  userId: { type: ObjectId, ref: 'User', required: true },
  commentText: { type: String, required: true },
  taggedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required:false }],
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  replies: [ReplySchema],
  // NEW FIELDS
  isDeleted: { type: Boolean, default: false },
  deletedBy: { type: String, enum: ['user', 'admin', null], default: null },
  hiddenForUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]

}, { timestamps: true });
 module.exports = mongoose.model('Comment', commentSchema);

 // const commentSchema = new mongoose.Schema({
//   postId: { type: ObjectId, required: true, ref: 'post' }, // Dynamic reference
//   postType: { type: String, required: false, enum: ['post','reel','lostpet'] }, // Determines the model to reference
//   userId: { type: ObjectId, ref: 'User', required: true },  
//   commentText: { type: String, required: true },
//   replies:  [ReplySchema], 
// }, { timestamps: true });
