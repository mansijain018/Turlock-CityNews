const { ObjectId } = require('mongodb')
const mongoose = require('mongoose')

const UserSchema = new mongoose.Schema({
  firstName: { type: String, trim: true, required :false },
  lastName: { type: String, trim: true },
  username: { type: String, trim: true },
  email: { type: String, trim: true },
  password: { type: String, trim: true },
  phone: { type: String, required :false },
  streetName : { type: String, required :false },
  zipCode: { type: String, required :false },
  deleted: { type: Boolean, default: false },
  profileImage: { type: String, trim: true,required :false , default: '' },
  facebookAccount: { type: String, trim: true,required :false  },
  googleAccount:{ type: String, trim: true,required :false  },
  resetCode: { type: String, default: null },
  resetCodeExpiry: { type: Date, default: null },
  pushNotifications: { type: Boolean, default: true },
  preferredLocation: {type: String, default: false},
  stripeCustomerID: {type: String, required :false},
  isSubscribed :{type:Boolean,required:false,default:false},
  subscriptionPlan :{type:ObjectId,required:false,ref:"baseSubscription",default:null},
  subscriptionStartDate :{type:Date,required:false},
  subscriptionEndDate :{type:Date,required:false},
  googleId: { type: String, unique: true },
  profilePicture: { type: String },
  isSocial: { type: Boolean, default: false },
  socialToken: {type: String, required :false},
  socialType: {type: String, required :false},
  newsNotificationPrefer: { type: mongoose.Schema.Types.ObjectId, ref: 'NewsCategory' }, // Reference to NewsCategory
  isAnonymous: {type: Boolean,default: false},
  status: {type: String,enum: ['active', 'inactive'],default: 'active'},
  // enabledNotifications: { type: [String], default: [] },
  //OneSignal Player ID field
  playerId: { type: String, trim: true, default: null },
 
},
{timestamps : true})                                                      

module.exports = mongoose.model('User', UserSchema)
 