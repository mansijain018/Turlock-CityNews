const express = require("express");
const router = express.Router();
const Notification = require("../models/notification/notification");
const utils = require("../utils");
const User = require("../models/User/user");    
const Reporters = require('../models/Reporter/reporters')

router.post("/", async (req, res) => {
  try {
    const {
      sender,
      senderType,
      receiver,          // array of IDs OR single ID (string)
      receiverType,      // "User" | "Reporter"
      playerId,          // optional; only used when fallback single receiver given
      notificationType,
      title,
      message,
      isAll,             // false | "all_users" | "all_reporters"
      importantMsg = false,
      postId = null,
      postType = null,
      categoryType = null,
      commentId = null,
      image = null,
    } = req.body;

    console.log("receiver type ----", receiverType, "importantMsg:", importantMsg);

    /**
     * 1. Gather candidate recipients
     */
    let fetchedUsers = [];

    // Normalize receiver into an array when present
    const receiverIds = Array.isArray(receiver) ? receiver : (receiver ? [receiver] : []);

    if (!isAll) {
      if (receiverType === "User") {
        fetchedUsers = await User.find(
          { _id: { $in: receiverIds } },
          "_id playerId notificationToggle"
        );
      } else if (receiverType === "Reporter") {
        fetchedUsers = await Reporters.find(
          { _id: { $in: receiverIds } },
          "_id playerId notificationToggle"
        );
      } else {
        return res.status(400).json({
          status: "error",
          message: "Invalid receiverType. Must be 'User' or 'Reporter'."
        });
      }
    } else if (isAll === "all_users") {
      fetchedUsers = await User.find({}, "_id playerId notificationToggle");
    } else if (isAll === "all_reporters") {
      fetchedUsers = await Reporters.find(
        { status: "Approved" },
        "_id playerId notificationToggle"
      );
    } else {
      // Fallback single manual receiver
      fetchedUsers = [{
        _id: receiver,
        playerId: playerId || null,
        notificationToggle: true
      }];
    }

    /**
     * 2. Apply toggle logic
     *    - If importantMsg === true -> include everyone, ignore toggle
     *    - Else include only those with notificationToggle truthy
     */
    const recipients = fetchedUsers.map(u => ({
      _id: u._id.toString(),
      playerId: u.playerId || null,
      notificationToggle: u.notificationToggle !== false // treat undefined as ON
    })).filter(u => importantMsg || u.notificationToggle);

    console.log("Recipients Data (after toggle filter):", recipients);

    /**
     * 3. Process each recipient
     */
    const results = [];

    for (const r of recipients) {
      // Validate playerId(s)
      // You mentioned *playerId is required*. There are two real-world cases:
      //   a) Single string ID (OneSignal playerId)
      //   b) Array of IDs (multi-device) — not common but supported
      const rawIds = Array.isArray(r.playerId) ? r.playerId : (r.playerId ? [r.playerId] : []);

      const uuidV4Regex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const validPlayerIds = rawIds.filter(id => uuidV4Regex.test(id));

      if (validPlayerIds.length === 0) {
        // No valid player ID. We still SAVE the notification (forced or allowed recipient).
        const saved = await saveNotificationDBOnly({
          sender,
          senderType,
          receiverId: r._id,
          receiverType,
          notificationType,
          title,
          message,
          postId,
          postType,
          categoryType,
          commentId,
          image,
          importantMsg,
          status: "queued_no_player"  // custom status so you can re-attempt later
        });

        results.push({
          userId: r._id,
          saved: true,
          pushSent: false,
          reason: "Missing or invalid playerId; notification saved only.",
          notification: saved
        });
        continue;
      }

      // We have valid player IDs – use utils.sendNotification (push + DB save)
      const snResult = await utils.sendNotification({
        sender,
        senderType,
        receiver: r._id,
        receiverType,
        playerId: validPlayerIds,
        notificationType,
        title,
        message,
        postId,
        postType,
        categoryType,
        commentId,
        image,
        importantMsg
      });

      if (snResult?.success) {
        results.push({
          userId: r._id,
          saved: true,
          pushSent: true,
          reason: null,
          notification: snResult.notification
        });
      } else {
        // sendNotification failed (push or save). Attempt DB fallback so admin doesn’t lose the message.
        const saved = await saveNotificationDBOnly({
          sender,
          senderType,
          receiverId: r._id,
          receiverType,
          notificationType,
          title,
          message,
          postId,
          postType,
          categoryType,
          commentId,
          image,
          importantMsg,
          status: "failed_push_saved_db"
        });

        results.push({
          userId: r._id,
          saved: true,
          pushSent: false,
          reason: snResult?.message || snResult?.error || "Push failed; saved in DB.",
          notification: saved
        });
      }
    }

    return res.status(200).json(utils.createSuccess(results));

  } catch (error) {
    console.error("Error creating notification:", error);
    return res.status(500).json({
      status: "error",
      message: "An error occurred while creating the notification."
    });
  }
});






  //receive notification by sender 
  router.get("/sender/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const userType = req.query.userType;

      const notifications = await Notification.find({
        sender: id,
        senderType: userType,
      })
      .select('receiverType notificationType title message status postId')
      .sort({ createdAt: -1 }) 
        .populate("receivers.receiver", "firstName lastName fullName email profileImage"); // Populate receivers

      return res.status(200).json(utils.createSuccess(notifications));
    } catch (error) {
      console.error("Error fetching notifications:", error);
      return res.status(500).json({ message: "An error occurred while fetching the notifications." });
    }
  });
  

router.get("/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const userType = req.query.userType;
    let user;

    if (userType === "User") {
      user = await User.findById(id).select("pushNotifications");
      if (user && user.pushNotifications === false) {
        return res.status(200).json(utils.createSuccess([]));
      }

      const notifications = await Notification.find({
        receivers: { $elemMatch: { receiver: id } },
        receiverType: userType,
      })
        .populate({
          path: "sender",
          select: "_id firstName lastName profileImage",
        })
        .populate({
          path: "commentId",
          select: "commentText",
        })
        .populate({
          path: "postId",
          select: "postCategory postType subscription",
        })
        .sort({ createdAt: -1 });

      return res.status(200).json(utils.createSuccess(notifications));

    } else if (userType === "Reporter") {
      user = await Reporters.findById(id);
      if (user) {
        return res.status(200).json(utils.createSuccess([]));
      }

    } else if (userType === "Admin") {
      const notifications = await Notification.find({
        receivers: { $elemMatch: { receiver: id } },
        receiverType: userType,
        
      })
        .populate({
          path: "sender",
          select: "_id firstName lastName profileImage",
        })
        .populate({
          path: "commentId",
          select: "commentText",
        })
        .populate({
          path: "postId",
          select: "postCategory postType subscription _Id ",
        })


        .sort({ createdAt: -1 });

      return res.status(200).json(utils.createSuccess(notifications));
    }

  } catch (error) {
    console.error("Error fetching notifications:", error);
    return res.status(500).json({ message: "An error occurred while fetching the notifications." });
  }
});

  


  router.put("/read/:id", async (req, res) => {
    try {
      const notificationId = req.params.id;
      const userId = req.body.userId; 
  
      if (!userId) {
        return res.status(400).json({ status: "error", message: "User ID is required." });
      }
  
      const updatedNotification = await Notification.findOneAndUpdate(
        { _id: notificationId, "receivers.receiver": userId }, 
        {
          $set: {
            "receivers.$.isRead": true, 
            "receivers.$.readAt": new Date(),
            status: "read", 
          },
        },
        { new: true } 
      );
  
      if (!updatedNotification) {
        return res.status(404).json({ status: "error", message: "Notification not found or user not in receivers." });
      }
  
      return res.status(200).json(utils.createSuccess(updatedNotification));
    } catch (error) {
      console.error("Error updating notification:", error);
      return res.status(500).json({ message: "An error occurred while updating the notification." });
    }
  });         
 
  //read unread messages count by user
  router.get("/unread-count/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const userType = req.query.userType;

      const notifications = await Notification.find({
        receivers: { $elemMatch: { receiver: id, isRead: false } },
        receiverType: userType,
      });

      return res.status(200).json(utils.createSuccess(notifications.length));
    } catch (error) {
      console.error("Error fetching notifications:", error);
      return res.status(500).json({ message: "An error occurred while fetching the notifications." });
    }
  });
  
module.exports = router;

