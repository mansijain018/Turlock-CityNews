const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const postSchema = new mongoose.Schema({
  categories: { type: ObjectId, ref :'cateogries' },
  postTitle: { type: String, required: false },
  postType: { type: String, required: false },
  postCategory : { type: String, required: false },  
  subscription: { type: String, required: false },
  postTag: [{ type: String, required: false }],
  //postMedia : { type: String, required: false },
    postMedia: [
    {
      url: { type: String },
      type: { type: String },
      caption: { type: String }
    }
  ],
  postThumbnail : { type: String, required: false },
  postContent: { type: String, required: false },
  postLikes : [{ type: ObjectId, ref: 'User' }],
  postComments : [{ type: ObjectId, ref: 'Comment' }],
  postViews : [{ type: ObjectId, ref: 'User' }],
  postTips:[{type: ObjectId,ref:'Tip'}], 
  status: { type: String, required: false },
  location: { type: String, required: false }, 
  position: { type: String, required: false },
  postArea: { type: String, required: false },
  ImageCaption: { type: String, trim: true, required: false },
  commonImageCaptions: {
    type: [String],
    default: [],
    trim: true
  },

  externalLink : { 
    title : { type: String, required: false },
    link : { type: String, required: false }
  },
  addedByRole: { type: String, enum: ['Admin', 'Reporter'], required: true },
  postAuthor: { type: ObjectId, refPath: 'addedByRole' },
},
{  timestamps: true })

module.exports = mongoose.model('post', postSchema)
    