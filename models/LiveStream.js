const mongoose = require("mongoose");

const LiveStreamSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "Reporter", required: true },
  uid : { type: String, required: true },
  description: { type: String, required: true },
  channelName: { type: String, required: true },
  token: { type: String, required: false },
  thumbnail: { type: String, trim: true,required :false , default: '' },
  status: { type: String, enum: ["live", "ended"], default: "live" },
  privilegeExpiredTs: { type: Number },
  viewers: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  recording: {
    resourceId: { type: String, default: null }, // Resource ID from Agora
    sid: { type: String, default: null }, // Recording session ID
    recordedFiles: [{ type: String }], // Array of recorded file URLs
    storageBucket: { type: String, default: null }, // S3 Bucket Name
    region: { type: String, default: null }, // Storage Region
    status: { type: String, enum: ["started", "stopped"], default: "started" }, // Recording Status
  },
  endedAt: { type: Date },
});

module.exports = mongoose.model("LiveStream", LiveStreamSchema);
