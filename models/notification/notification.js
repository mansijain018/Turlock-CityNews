const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({

  senderType: { type: String, enum: ["Reporter", "User", "Admin"], required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, refPath: "senderType", required: true },
  receiverType: { type: String, enum: ["Reporter", "User", "Admin"], required: true },
  receivers: [
    {
      receiver: { type: mongoose.Schema.Types.ObjectId, refPath: "receiverType", required: true },
      isRead: { type: Boolean, default: false },
      readAt: { type: Date, default: null },
    },
  ],
  notificationType: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ["sent", "read"], default: "sent" },
  postId: { type: mongoose.Schema.Types.ObjectId, refPath: "postType", default: null, required: false },
  postType: { type: String, enum: ["Post", "ForumPost", "Lostpet", "LiveStream", "BusinessDirectory", "Obituary", "UserPlan", "CommentReport", "Comment"], required: false, default: null },
  categoryType: { type: String, required: false },
  commentId: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null, required: false },
  uid: { type: String, required: false, default: null },
  channelName: { type: String, required: false, default: null },
  image: { type: String, required: false, default: null },
  createdAt: { type: Date, default: Date.now, expires: 172800 },
  // importantMsg: { type: Boolean, default: false, required: false},
});

notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 172800 });

module.exports = mongoose.model("Notification", notificationSchema);

