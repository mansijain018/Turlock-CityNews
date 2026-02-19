require('dotenv').config();
const nodemailer = require('nodemailer');
const LiveStream = require('./models/LiveStream');
const OneSignal = require('onesignal-node');
const client = require("./services/twilioService");
const Post = require('./models/post/post'); // Update path as per your structure
//const { sendNotificationToAllUsers } = require('./notification');
const Notification = require('./models/notification/notification');
const axios = require('axios');
const User = require('./models/User/user');
const Admin = require('./models/admin/admin');
const { PhoneNumberUtil, PhoneNumberFormat } = require('google-libphonenumber');
const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// Function to delete file from S3
const deleteFileFromS3 = async (fileKey) => {
  if (!fileKey) {
    console.error('No file key provided for deletion.');
    throw new Error('No file key provided for deletion.');
  }

  try {
    const bucketName = process.env.S3_BUCKET_NAME;
    if (!bucketName) {
      console.error('S3_BUCKET_NAME is not set in the environment.');
      throw new Error('S3_BUCKET_NAME is not set.');
    }

    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
    });

    const result = await s3.send(command);
    console.log('File deleted successfully:', result);
    return result;
  } catch (error) {
    console.error('Error deleting file from S3:', error);
    throw new Error('Could not delete file from S3');
  }
};

const sendNotification = async ({
  sender,
  senderType,
  receiver,
  receiverType,
  playerId,
  notificationType,
  title,
  message,
  postId,
  postType,
  categoryType,
  commentId,
  image,
  importantMsg = false // ✅ Default value added here
}) => {
  try {
    console.log("-------> importantMsg:", importantMsg);
    let ONESIGNAL_APP_ID, ONESIGNAL_REST_API_KEY;

    if (receiverType === "User") {
      ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID;
      ONESIGNAL_REST_API_KEY = process.env.ONESIGNAL_API_KEY;
    } else if (receiverType === "Reporter" || receiverType === "Admin") {
      ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID2;
      ONESIGNAL_REST_API_KEY = process.env.ONESIGNAL_API_KEY2;
    } else {
      console.error("Invalid receiver type");
      return { error: "Invalid receiver type" };
    }

    console.log("Receiver Type:", receiverType, ONESIGNAL_APP_ID);

    let data = null;
    if (Array.isArray(receiver)) {
      data = await (receiverType === 'User'
        ? User.find({ _id: { $in: receiver } })
        : Admin.find({ _id: { $in: receiver } }));
    } else {
      data = await (receiverType === 'User'
        ? User.findById(receiver)
        : Admin.findById(receiver));
    }

    if (!Array.isArray(receiver) && sender.toString() === receiver.toString()) {
      console.log("Skipping notification: Sender and receiver are the same.");
      return { success: false, message: "Notification not sent: Sender and receiver are the same." };
    }

    if (!importantMsg && data && data.pushNotifications === false) {
      console.log("Push notification is disabled for this user/admin. Skipping notification.");
      return { success: false, message: "Push notifications are disabled for this user/admin." };
    }

    const validPlayerIds = Array.isArray(playerId)
      ? playerId.filter(id =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
      : [];

    if (validPlayerIds.length === 0) {
      console.error("No valid player IDs found.", validPlayerIds);
      return { error: "No valid player IDs found." };
    }

    let payload;
    if (postType === 'LiveStream') {
      const liveStream = await LiveStream.findById(postId);
      payload = {
        app_id: ONESIGNAL_APP_ID,
        include_player_ids: validPlayerIds,
        headings: { en: title },
        contents: { en: message },
        data: {
          notificationType,
          postId: postId || null,
          postType: postType || null,
          categoryType: categoryType || null,
          commentId: commentId || null,
          channelName: liveStream.channelName,
          uid: liveStream.uid,
        },
      };
    } else {
      payload = {
        app_id: ONESIGNAL_APP_ID,
        include_player_ids: validPlayerIds,
        headings: { en: title },
        contents: { en: message },
        data: {
          notificationType,
          postId: postId || null,
          postType: postType || null,
          categoryType: categoryType || null,
          commentId: commentId || null,
          image: image || null,
        },
      };
    }

    console.log("OneSignal Payload Before Sending:", JSON.stringify(payload, null, 2));

    const url = "https://onesignal.com/api/v1/notifications";
    const response = await axios.post(url, payload, {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
    });

    console.log("OneSignal Response:", response.data);

    const receiversData = Array.isArray(receiver)
      ? receiver.map(id => ({ receiver: id, isRead: false }))
      : [{ receiver, isRead: false }];

    let newNotification;
    if (postType === 'LiveStream') {
      const liveStream = await LiveStream.findById(postId);
      newNotification = new Notification({
        sender,
        senderType,
        receivers: receiversData,
        receiverType,
        notificationType,
        title,
        message,
        status: "sent",
        postId: postId || null,
        postType: postType || null,
        categoryType: categoryType || null,
        commentId: commentId || null,
        channelName: liveStream.channelName,
        uid: liveStream.uid,
        importantMsg: importantMsg
      });
    } else {
      newNotification = new Notification({
        sender,
        senderType,
        receivers: receiversData,
        receiverType,
        notificationType,
        title,
        message,
        status: "sent",
        postId: postId || null,
        postType: postType || null,
        categoryType: categoryType || null,
        commentId: commentId || null,
        channelName: null,
        uid: null,
        image: image || null,
        importantMsg: importantMsg
      });
    }

    console.log("Notification Data:", newNotification);
    await newNotification.save();

    console.log("Notification saved & sent successfully.");
    return { success: true, notification: newNotification, oneSignalResponse: response.data };

  } catch (error) {
    console.error("Error sending notification:", error.response ? error.response.data : error.message);
    return { error: "Failed to send notification" };
  }
};



const sendSMS = (mobileNumber, message) => {
  console.log("Twilio_mobileNumber::--", mobileNumber);

  const phoneUtil = PhoneNumberUtil.getInstance();

  try {

    const phoneNumber = phoneUtil.parse(mobileNumber);


    const countryCode = phoneNumber.getCountryCode();
    const regionCode = phoneUtil.getRegionCodeForNumber(phoneNumber);


    console.log(`Phone number: ${mobileNumber}`);
    console.log(`Country code: +${countryCode}`);
    console.log(`Country region: ${regionCode}`);

    // Send the SMS using Twilio
    client.messages
      .create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: mobileNumber
      })
      .then(message => {
        console.log("Message successfully sent! Message SID:", message.sid);
        console.log(`Message sent to a number in country: ${regionCode}`);
      })
      .catch((err) => {
        console.log("Twilio Errors---", err);
      });

  } catch (error) {
    console.log("Error parsing phone number:", error);
  }
}


// Create the transporter with your Gmail credentials
const transporter = nodemailer.createTransport({
  service: 'gmail',
  port: 587,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendEmail = async (email, subject, text, html) => {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.HOST,
      service: process.env.SERVICE,
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.PASS,
      },
    });
    console.log("email----->", email);
    const mailOptions = {
      from: process.env.GMAIL_USER,
      to: email,
      subject: subject,
      text: text,
      html: html,
    };

    await transporter.sendMail(mailOptions);

    console.log("Email sent successfully");
  } catch (error) {
    console.log(error, "Email not sent");
  }
};


function createSuccess(data) {
  return { status: 'success', data }
}

function createError(error) {
  return { status: 'error', error }
}

const uploadProfileImage = async (filePath) => {
  console.log("------------>", filePath);

  return filePath = filePath ? `uploads/profile/${filePath.filename}` : null;
}

const uploadImage = async (filePath) => {
  return filePath = filePath ? `uploads/uploadImage/${filePath.filename}` : null;
};

const uploadVideo = async (filePath) => {
  return filePath = filePath ? `uploads/uploadVideo/${filePath.filename}` : null;
};

const commonUpload = async (file, type) => {
  if (type == 'images') {
    return file ? `uploads/uploadImage/${file.filename}` : null;
  } else if (type == 'video') {
    return file ? `uploads/videos/${file.filename}` : null;
  }
};

const deleteFile = async (filePath) => {
  return new Promise((resolve, reject) => {
    if (!filePath || !fs.existsSync(filePath)) {
      return resolve();
    }
    fs.unlink(filePath, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
};


const generateUniqueUsername = async (firstName, lastName) => {
  const baseUsername = `${firstName}${lastName}`.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9]/g, "");
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  const stylishSuffixes = ["_X", "_Official", "_HQ", "_TheOne", "_Elite", "24", "99", "Pro"];
  const randomSuffix = stylishSuffixes[Math.floor(Math.random() * stylishSuffixes.length)];

  let potentialUsernames = [
    `${firstName}.${lastName}`,
    `${firstName}${lastName}_24`,
    `${firstName}${randomSuffix}`,
    `${initials}_${lastName}`,
    `${lastName}${randomSuffix}`,
  ];

  for (let username of potentialUsernames) {
    username = username.toLowerCase();
    if (!(await User.exists({ username }))) {
      return username;
    }
  }

  let counter = 100;
  while (await User.exists({ username: `${baseUsername}${counter}` })) {
    counter = Math.floor(100 + Math.random() * 900);
  }

  return `${baseUsername}${counter}`;
};

function anonymizeUser(user) {
  if (!user || typeof user.isAnonymous === 'undefined') {
    console.warn('Skipping anonymize — missing isAnonymous', user);
    return user;
  }

  if (!user.isAnonymous) return user;

  return {
    _id: user._id,
    firstName: "Anonymous",
    lastName: "",
    email: null,
    profileImage: "https://yourdomain.com/default-anonymous.png"
  };
}


const scheduledJobs = new Map();

const scheduleNotificationJob = (postId, scheduleTime, forceSendNotification = false) => {
  const now = new Date();
  const delay = new Date(scheduleTime) - now;

  if (delay <= 0) {
    console.log("⚠️ Scheduled time is in the past.");
    return;
  }

  if (scheduledJobs.has(postId.toString())) {
    clearTimeout(scheduledJobs.get(postId.toString()));
  }

  const timeoutId = setTimeout(async () => {
    try {
      const post = await Post.findById(postId);
      if (!post || !post.isScheduled) return;

      post.isScheduled = false;
      post.scheduleTime = null;
      await post.save();

      if (forceSendNotification) {
        await sendNotificationToAllUsers(post.postTitle, post.postDescription);
      }

      console.log(`✅ Post published and notification sent: ${post.postTitle}`);
    } catch (err) {
      console.error(`❌ Error publishing scheduled post ${postId}:`, err);
    }

    scheduledJobs.delete(postId.toString());
  }, delay);

  scheduledJobs.set(postId.toString(), timeoutId);
};



module.exports = {
  deleteFileFromS3,
  createSuccess,
  createError,
  uploadProfileImage,
  uploadImage,
  uploadVideo,
  commonUpload,
  sendEmail,
  sendSMS,
  deleteFile,
  sendNotification,
  generateUniqueUsername,
  anonymizeUser,
  scheduleNotificationJob
}
