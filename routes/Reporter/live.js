require("dotenv").config();
const express = require("express");
const axios = require("axios"); 
const router = express.Router();
const LiveStream = require("../../models/LiveStream");
const { RtcTokenBuilder, RtcRole } = require("agora-access-token");
const utils = require("../../utils");
const { upload, getCloudFrontUrl } = require('../../services/multer');
const User = require('../../models/User/user')
const APP_ID = process.env.AGORA_APP_ID;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;
const Notification = require('../../models/notification/notification')
const CUSTOMER_ID = process.env.AGORA_CUSTOMER_ID;
const CUSTOMER_CERTIFICATE = process.env.AGORA_CUSTOMER_SECRET;
const REGION = 'us-east-2';  

// ✅ Function to generate Agora token
const generateAgoraToken = (channelName, uid, role = "publisher") => {
  const agoraRole = role === "publisher" ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
  const expirationTimeInSeconds = 3600;
  const currentTimestamp = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

  return RtcTokenBuilder.buildTokenWithUid(
    APP_ID,
    APP_CERTIFICATE,
    channelName,
    uid,
    agoraRole,
    privilegeExpiredTs
  );
};

// ✅ Acquire Resource ID for recording
const acquireResource = async (channelName,uid) => {
  const url = `https://api.agora.io/v1/apps/${APP_ID}/cloud_recording/acquire`;
  const headers = {
    Authorization: `Basic ${Buffer.from(`${CUSTOMER_ID}:${CUSTOMER_CERTIFICATE}`).toString("base64")}`,
    "Content-Type": "application/json",
  };
  const body = {
    cname: channelName,
    uid: uid,
    clientRequest: {},
  };

  console.log("Acquiring resource for channel:", channelName);
  const response = await axios.post(url, body, { headers });
  return response.data.resourceId;
};

const startRecording = async (resourceId, channelName, uid) => {
  try {
    const url = `https://api.agora.io/v1/apps/${APP_ID}/cloud_recording/resourceid/${resourceId}/mode/mix/start`;
    const headers = {
      Authorization: `Basic ${Buffer.from(`${CUSTOMER_ID}:${CUSTOMER_CERTIFICATE}`).toString("base64")}`,
      "Content-Type": "application/json",
    };
    const body = {
      cname: channelName,
      uid: uid, // Pass the correct uid
      clientRequest: {
        recordingConfig: {
          maxIdleTime: 30,
          streamTypes: 2,
          channelType: 1,
          videoStreamType: 0,
          subscribeAudioUids: [uid], // Use the correct uid
          subscribeVideoUids: [uid], // Use the correct uid
          subscribeUidGroup: 0,
        },
        storageConfig: {
          vendor: 1, // AWS S3
          region: 5,
          bucket: process.env.AWS_S3_BUCKET_NAME,
          accessKey: process.env.AWS_ACCESS_KEY_ID,
          secretKey: process.env.AWS_SECRET_ACCESS_KEY,
          fileNamePrefix: ["recordings"],
        },
      },
    };

    const response = await axios.post(url, body, { headers });
    return response.data;
  } catch (error) {
    console.error("Error starting recording:", error.response ? error.response.data : error.message);
    throw new Error(error.response ? JSON.stringify(error.response.data) : error.message);
  }
};



// ✅ Stop Recording
const stopRecording = async (resourceId, sid, channelName,uid) => {
  const url = `https://api.agora.io/v1/apps/${APP_ID}/cloud_recording/resourceid/${resourceId}/sid/${sid}/mode/mix/stop`;
  const headers = {
    Authorization: `Basic ${Buffer.from(`${CUSTOMER_ID}:${CUSTOMER_CERTIFICATE}`).toString("base64")}`,
    "Content-Type": "application/json",
  };
  const body = {
    cname: channelName,
    uid: "0",
    clientRequest: {},
  };

  const response = await axios.post(url, body, { headers });
  return response.data;
};

router.post("/create", upload.single('uploadImage'), async (req, res) => {
  const { description, channelName, uid } = req.body;

  if (!channelName || !uid) {
    return res.status(400).json(utils.createError("Channel name and UID are required"));
  }

  try {
    const token = generateAgoraToken(channelName, uid, "publisher");

    let thumbnail = null;
    if (req.file) {
      thumbnail = getCloudFrontUrl(req.file.key); // Convert S3 URL to CloudFront URL
    }

        // Acquire Resource ID
        const resourceId = await acquireResource(channelName,uid);
        console.log("Resource ID:", resourceId);

        // Start Recording
        const recordingData = await startRecording(resourceId, channelName,uid);
    

    const liveStream = new LiveStream({
      userId: req.reporter._id,
      description,
      channelName,
      uid,
      token,
      thumbnail,
      viewers: 0,
      createdAt: new Date(),
      status: "live",
      recording: {
        resourceId: resourceId,
        sid: recordingData.sid,
        recordedFiles: [],
      },
    });

    await liveStream.save();

    const usersToNotify = await User.find()
      .populate('newsNotificationPrefer')
      .select('playerId newsNotificationPrefer');

    // Filter users who have 'live' notifications enabled
    const filteredUsers = usersToNotify.filter(user => user.newsNotificationPrefer?.Live === true);

    console.log('Filtered Users:', filteredUsers);

    if (filteredUsers.length > 0) {
      const playerIds = filteredUsers.map(user => user.playerId).filter(Boolean);
      const receiverIds = filteredUsers.map(user => user._id);

      if (playerIds.length > 0) {
        const reporterName = req.reporter?.fullName || "A reporter";
        const notificationTitle = "🔴 Live News Alert!";
        const notificationMessages = [
          "🚀 Breaking Now: {reporterName} has just started a live news broadcast! Tune in for real-time updates and stay informed.",
          "🎥 Live Now! {reporterName} is covering the latest breaking news. Watch it live and stay ahead!",
          "🔴 Live Alert: {reporterName} is streaming the latest news update. Join now for real-time coverage!",
          "📢 Breaking News! {reporterName} is live with exclusive coverage. Don't miss out—watch now!",
          "🎙️ Live Coverage: {reporterName} is reporting live! Tap to watch and stay updated.",
          "📡 Stay Informed! {reporterName} has gone live with the latest breaking news. Tune in now!"
        ];
        
       // Select a random message from the list
       const randomMessage = notificationMessages[Math.floor(Math.random() * notificationMessages.length)];
       const notificationMessage = randomMessage.replace("{reporterName}", reporterName);

        await utils.sendNotification(
          req.reporter._id,
          'Reporter',
          receiverIds,
          'User',
          playerIds,
          "Live_News_Activated",
          notificationTitle,
          notificationMessage,
          liveStream._id,
          "LiveStream",
          token,
        );
      }
    }
    res.status(200).json(utils.createSuccess(liveStream));

  } catch (error) {
    res.status(500).json(utils.createError(error.message));
  }
});


// ✅ Generate token for joining
router.post("/generate-token", (req, res) => {
  try {
    const { channelName, uid, role } = req.body;

    if (!channelName || !uid) {
      return res.status(400).json(utils.createError("Channel name and UID are required"));
    }

    const token = generateAgoraToken(channelName, uid, role);

    res.status(200).json(utils.createSuccess({ token, channelName, uid, role }));
  } catch (error) {
    res.status(500).json(utils.createError("Failed to generate token"));
  }
});


router.get("/get-live-streams", async (req, res) => {
  try {
    const liveStreams = await LiveStream.find({ status: "live" });
    res.status(200).json(utils.createSuccess(liveStreams));
  } catch (error) {
    res.status(500).json(utils.createError(error.message));
  }
});



router.get("/mylive-streams/:userId", async (req, res) => {
  try {
    const liveStreams = await LiveStream.find({ userId: req.params.userId });
    res.status(200).json(utils.createSuccess(liveStreams));
  } catch (error) {
    res.status(500).json(utils.createError(error.message));
  }
});


router.put("/end-live-stream/:channelName/:uid", async (req, res) => {
  try {
    const { uid, channelName } = req.params;

    const liveStream = await LiveStream.findOne({ uid, channelName, status: "live" });

    if (!liveStream) {
      return res.status(404).json(utils.createError("Live stream not found"));
    }


    liveStream.status = "ended";
    liveStream.endedAt = new Date();
  
    await Notification.deleteMany({ postId: liveStream._id });
    await liveStream.save();

    res.status(200).json(utils.createSuccess(liveStream));
  } catch (error) {
    res.status(500).json(utils.createError(error.message));
  }
});

// ✅ Join a live stream
router.post("/join", async (req, res) => {
  const { streamId, uid } = req.body;

  try {
    const liveStream = await LiveStream.findById(streamId);

    if (!liveStream || liveStream.status !== "live") {
      return res.status(404).json(utils.createError("Live stream is not active"));
    }

    // Increment viewers count 
    liveStream.viewers = (liveStream.viewers || 0) + 1;
    await liveStream.save();

    // Generate Agora token for subscriber
    const token = generateAgoraToken(liveStream.channelName, uid, "subscriber");

    res.status(200).json(utils.createSuccess({ liveStream, agoraToken: token, uid }));
  } catch (error) {
    res.status(500).json(utils.createError(error.message));
  }
});

// ✅ Leave a live stream
router.post("/leave", async (req, res) => { 
  const { streamId } = req.body;

  try {
    const liveStream = await LiveStream.findById(streamId);

    if (!liveStream || liveStream.status !== "live") {
      return res.status(200).json({
        status: 'success', message: 'Live stream is ended now'
      });
    }

    // Ensure viewers count doesn't go below zero
    liveStream.viewers = Math.max(0, liveStream.viewers - 1);
    await liveStream.save();

    res.status(200).json(utils.createSuccess({ status: 'success', viewers: liveStream.viewers }));
  } catch (error) {
    res.status(500).json(utils.createError(error.message));
  }
});

module.exports = router;
