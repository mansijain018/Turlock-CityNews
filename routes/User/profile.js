const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const User = require('../../models/User/user');
const Post = require('../../models/post/post');
const LostPet = require('../../models/User/lostpet');
const ForumPost = require('../../models/admin/forum'); // Import schema
const Business = require('../../models/admin/businessDirectory');
const Reporter = require('../../models/Reporter/reporters');
const Tip = require('../../models/post/tip')
const utils = require('../../utils')
const baseSubscription = require('../../models/admin/baseSubscription')
const NewsCategory = require('../../models/User/enableNotification');
const CommentReport = require('../../models/User/CommentReport'); // Your new schema
const ReplyReport = require('../../models/User/ReplyReport'); // ✅ Import the model
const { sendNotification } = require('../../utils');

const Comment = require('../../models/post/comment')
const Plan = require('../../models/admin/plans.js')
const Category = require('../../models/post/cateogries');
const UserPlans = require('../../models/admin/UserPlan');
const BusinessDirectory = require('../../models/admin/businessDirectory');
const Admin = require('../../models/admin/admin');
const Notification = require('../../models/notification/notification');



// POST API to update notification settings
router.post("/prefer-notifications", async (req, res) => {
  const  userId  = req.user._id;
  const { pushNotifications } = req.body;

  if (typeof pushNotifications !== "boolean" || !userId) {
    return res.status(400).json({ error: "Invalid input data." });
  }

  try {
    const updatedPreference = await User.findOneAndUpdate(
      { _id: userId },
      { pushNotifications },
      { new: true, upsert: true }
    );

    res.status(200).json({
      message: "Notification preference updated successfully.",
      data: updatedPreference,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error while updating preferences." });
  }
});

// POST API to save a preferred location
router.post('/preferred-location', async (req, res) => {
  const userId  = req.user._id;
  const { locationName } = req.body;

  // Validate request data
  if (!locationName) {
    return res.status(400).json({ message: 'locationName are required.' });
  }

  try {
    // Save preferred location
    const preferredLocation = await User.findOneAndUpdate(
      {_id:userId},
      {
        preferredLocation: locationName
      },
      {new: true, upsert: true}
    );
    
    res.status(200).json({
      message: 'Preferred location saved successfully.',
      data: preferredLocation,
    });
  } catch (error) {
    console.error('Error saving preferred location:', error);
    res.status(500).json({ message: 'Error saving preferred location.' });
  }
});


// GET API to retrieve preferred location
router.get('/preferred-location', async (req, res) => {
  const userId = req.user._id; // Get the user ID from the authenticated user
  
  try {
    // Retrieve the user's preferred location
    const user = await User.findById(userId).select('preferredLocation');


    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    res.status(200).json({
      message: 'Preferred location retrieved successfully.',
      preferredLocation: user.preferredLocation || null, // Return null if no preferred location is set
    });
  } catch (error) {
    console.error('Error retrieving preferred location:', error);
    res.status(500).json({ message: 'Error retrieving preferred location.' });
  }
});


// Tip amount
// POST API to send a tip
router.post('/sendTip', async (req, res) => {

  const {tipAmount, user, tipFor } = req.body;

  try {
    const post = await Post.findById(tipFor);
    // Validate request data
    if ( !tipFor ||!tipAmount || tipAmount <= 0) {
      return res
        .status(400)
        .json({ message: ' valid tip amount are required.' });
    }

    // Create a new tip record
    const newTip = new Tip({
      tipFor,
      tipAmount,
      user: user || 'Anonymous', 
      
    });

    // Save the tip record to the database
    const savedTip = await newTip.save();
     
    post.postTips.push(newTip._id);
    // Send success response
    return res.status(201).json(utils.createSuccess(newTip));
    
  } catch (error) {
    console.error('Error sending tip:', error);
    return res
      .status(500)
      .json(utils.createError('An error occurred while sending the tip'));
  }
});
 
// router.post("/notifications", async (req, res) => {
//   try {
//     const userId = req.user._id; // Extract userId from req.user
//     const { pushNotifications } = req.body;
 
//     // Validate input
//     if (pushNotifications === undefined || typeof pushNotifications !== "boolean") {
//       return res.status(400).json({ error: "pushNotifications must be a boolean." });
//     }

//     // Update or create notification preference
//     const updatedPreference = await User.findOneAndUpdate(
//       { _id: userId }, // Match by userId
//       { pushNotifications }, // Update the pushNotifications field
//       { new: true, upsert: true } // Return updated document, create if doesn't exist
//     );

//     // Send success response
//     res.status(200).json({
//       message: "Notification preference updated successfully.",
//       data: updatedPreference,
//     });
//   } catch (err) {
//     console.error("Error updating notification settings:", err);
//     res.status(500).json({ error: "Server error while updating preferences." });
//   }
// });

//get baseSubscription
router.get('/getbaseSubscription', async (req, res) => {
  try {
    const subscriptions = await Subscription.find({});
    if (!subscriptions.length) {
      return res.status(404).json({ error: 'No subscriptions found' });
    }
    return res.status(200).json({
      status: 'success',
      message: 'Subscriptions retrieved successfully',
      subscriptions,
    });
  } catch (error) {
    console.error('Error fetching subscriptions:', error.message);
    return res.status(500).json({ error: 'An error occurred while fetching the subscriptions' });
  }
});



router.post('/preferences-news-category', async (req, res) => {
  try {
    const {userId} = req.body;
    const { categories } = req.body;
    if (!userId || !categories) {
      return res.status(400).json({ message: 'User ID and categories are required' });
    }

    // Check if user exists
    const user = await User.findOne({ _id: userId });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Find existing news category preferences or create a new one
    const newsCategory = await NewsCategory.findOneAndUpdate(
      { addedBy: userId },
      { $set: { ...categories, addedBy: userId } },
      { new: true, upsert: true }
    );

    // Assign the created/updated newsCategory _id to the user
    user.newsNotificationPrefer = newsCategory._id;
    await user.save();

    // Extract enabled categories
    const enabledCategories = Object.keys(categories).filter(key => categories[key] === true);

    res.status(200).json(utils.createSuccess(newsCategory));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.get('/preferences-news-category', async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findOne({ _id: userId });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const newsCategory = await NewsCategory.findOne({ addedBy: userId });

    res.status(200).json(utils.createSuccess(newsCategory));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});


router.get('/tagged-username', async (req, res) => {
  try {
    let { query } = req.query;
    let id = req.user.id
    if (!query || !query.startsWith('@')) {
      return res.status(400).json({ error: "Invalid query format. Must start with '@'." });
    }

    // Remove '@' for searching in the database
    query = query.slice(1).trim();
    const users = await User.find(
      { 
        username: { $regex: new RegExp("^" + query, "i") },
        _id: { $ne: id } 
      }, 
      "_id username firstName lastName profileImage" 
    ).limit(10);
    res.status(200).json(utils.createSuccess(users));
  } catch (error) {
    console.error("🔥 Error fetching tagged usernames:", error);
    res.status(500).json(utils.createError("Server error. Please try again."));
  }
});


router.get('/global-search', async (req, res) => {
  try {
    const query = req.query.query?.trim();

    if (!query) {
      return res.status(400).json({ status: 'error', message: 'Search query is required.' });
    }

    const keywords = query.split(/\s+/);

    let postQuery, lostPetQuery, forumQuery, userPlansQuery, businessQuery;

    if (keywords.length > 1) {
      // Multi-word search: all words must match in any relevant field ($and with $or inside)
      const wordConditions = keywords.map(word => ({
        $or: [
          { postTitle: { $regex: word, $options: 'i' } },
          { postContent: { $regex: word, $options: 'i' } },
          { postCategory: { $regex: word, $options: 'i' } },
          { postType: { $regex: word, $options: 'i' } },
          { postTag: { $regex: word, $options: 'i' } },
          { location: { $regex: word, $options: 'i' } },
          { ImageCaption: { $regex: word, $options: 'i' } }
        ]
      }));

      postQuery = { $and: wordConditions, status: 'Approved' };

      lostPetQuery = {
        $and: keywords.map(word => ({
          $or: [
            { title: { $regex: word, $options: 'i' } },
            { applicantName: { $regex: word, $options: 'i' } },
            { postContent: { $regex: word, $options: 'i' } },
            { postMedia: { $regex: word, $options: 'i' } },
            { lostPetId: { $regex: word, $options: 'i' } },
            { email: { $regex: word, $options: 'i' } }
          ]
        })),
        status: 'Approved'
      };

      forumQuery = {
        $and: keywords.map(word => ({
          $or: [
            { postCategory: { $regex: word, $options: 'i' } },
            { Title: { $regex: word, $options: 'i' } },
            { Description: { $regex: word, $options: 'i' } }
          ]
        }))
      };

      userPlansQuery = {
        $and: keywords.map(word => ({
          $or: [
            { createdByModel: { $regex: word, $options: 'i' } },
            { shortDescription: { $regex: word, $options: 'i' } },
            { description: { $regex: word, $options: 'i' } },
            { address: { $regex: word, $options: 'i' } }
          ]
        }))
      };

      businessQuery = {
        $and: keywords.map(word => ({
          $or: [
            { category: { $regex: word, $options: 'i' } },
            { title: { $regex: word, $options: 'i' } },
            { description: { $regex: word, $options: 'i' } },
            { website: { $regex: word, $options: 'i' } }
          ]
        }))
      };
    } else {
      // Single word search: loose OR matching
      const regex = new RegExp(keywords[0], 'i');

      postQuery = {
        $or: [
          { postTitle: regex },
          { postContent: regex },
          { postCategory: regex },
          { postType: regex },
          { postTag: regex },
          { location: regex },
          { ImageCaption: regex }
        ],
        status: 'Approved'
      };

      lostPetQuery = {
        $or: [
          { title: regex },
          { applicantName: regex },
          { postContent: regex },
          { postMedia: regex },
          { lostPetId: regex },
          { email: regex }
        ],
        status: 'Approved'
      };

      forumQuery = {
        $or: [
          { postCategory: regex },
          { Title: regex },
          { Description: regex }
        ]
      };

      userPlansQuery = {
        $or: [
          { createdByModel: regex },
          { shortDescription: regex },
          { description: regex },
          { address: regex }
        ]
      };

      businessQuery = {
        $or: [
          { category: regex },
          { title: regex },
          { description: regex },
          { website: regex }
        ]
      };
    }

    // Fetch all models in parallel
    const [postResults, lostPets, obituaries, forums, userPlans, businessResults] = await Promise.all([
      Post.find(postQuery)
        .select('postTitle postType postCategory postMedia postTag postContent postThumbnail categories createdAt')
        .populate({ path: 'categories', select: 'categoryName _id' }),

      LostPet.find(lostPetQuery)
        .select('postMedia applicantName phoneNumber postContent lostPetId title categories createdAt')
        .populate({ path: 'categories', select: 'categoryName _id' }),

      [], // obituaries not handled here, add if needed

      ForumPost.find(forumQuery)
        .select('Title Description profileImage postCategory createdAt')
        .populate({ path: 'categories', select: 'categoryName _id' }),

      UserPlans.aggregate([
        {
          $lookup: {
            from: 'businessdirectories', // Mongo collection name
            localField: 'businessdirectorieId',
            foreignField: '_id',
            as: 'business'
          }
        },
        { $unwind: '$business' },
        {
          $match: {
            $or: [
              { createdByModel: { $regex: query, $options: 'i' } },
              { shortDescription: { $regex: query, $options: 'i' } },
              { description: { $regex: query, $options: 'i' } },
              { address: { $regex: query, $options: 'i' } },
              { 'business.title': { $regex: query, $options: 'i' } }
            ]
          }
        },
        {
          $project: {
            _id: 1,
            shortDescription: 1,
            description: 1,
            images: 1,
            businessdirectorieId: '$business._id',
            businessTitle: '$business.title',
            postType: 'BusinessDirectory'
          }
        }
      ]),

      BusinessDirectory.find(businessQuery)
        .select('category title description website postMedia phone address postType createdAt')
    ]);

    const allResults = [
      ...(Array.isArray(postResults) ? postResults : [postResults]),
      ...(Array.isArray(lostPets) ? lostPets : [lostPets]),
      ...(Array.isArray(obituaries) ? obituaries : [obituaries]),
      ...(Array.isArray(forums) ? forums : [forums]),
      ...(Array.isArray(userPlans) ? userPlans : [userPlans]),
      ...(Array.isArray(businessResults) ? businessResults : [businessResults]),
    ].filter(Boolean);

    const formattedResults = allResults.map(item => {
      const id = item._id;

      const title =
        item.postTitle ||
        item.title ||
        item.applicantName ||
        item.shortDescription ||
        item.Title ||
        '';

      const description =
        item.postContent ||
        item.Description ||
        item.description ||
        '';

      const category =
        item.postCategory ||
        item.category ||
        item.categoryName ||
        item.postType ||
        (item.categories?.categoryName || '') ||
        item.businessTitle ||
        item.description||
        '';

      const categoriesId =
        (item.categories?._id || '') ||
        (item.businessdirectorieId?._id || '') ||
        '';

      const PostType =
        (item.postType || '');

      // Get image URL or string safely
      const image =
        (Array.isArray(item.postMedia) && item.postMedia[0]?.url) ||
        (item.postMedia && (typeof item.postMedia === 'string' ? item.postMedia : item.postMedia.url)) ||
        (Array.isArray(item.images) && typeof item.images[0] === 'string' && item.images[0]) ||
        (typeof item.profileImage === 'string' && item.profileImage) ||
        '';
      
      const postThumbnail =
        (item.postThumbnail && typeof item.postThumbnail === 'string' ? item.postThumbnail : (Array.isArray(item.postThumbnail) && item.postThumbnail[0]?.url)) ||
        '';

      return { id, title, description, category, image, postThumbnail, categoriesId, PostType };
    });

    res.status(200).json({
      status: 'success',
      data: formattedResults
    });

  } catch (error) {
    console.error('🔴 Global Search Error:', error);
    res.status(500).json({ status: 'error', message: 'Something went wrong while performing search.' });
  }
});



router.post('/report-comment', async (req, res) => {
  try {
    const { commentId, postId, reason } = req.body;
    const userId = req.user._id;

    if (!commentId || !mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ status: 'error', message: 'Valid comment ID is required' });
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ status: 'error', message: 'Comment not found' });
    }

    const hasAlreadyReported = (comment.hiddenForUsers || []).some(id =>
      id.toString() === userId.toString()
    );

    if (hasAlreadyReported) {
      return res.status(200).json({
        status: 'success',
        message: 'Comment already reported by this user',
      });
    }

    // Hide comment and replies
    comment.hiddenForUsers = comment.hiddenForUsers || [];
    comment.hiddenForUsers.push(userId);

    if (Array.isArray(comment.replies)) {
      comment.replies.forEach(reply => {
        reply.hiddenForUsers = reply.hiddenForUsers || [];
        if (!reply.hiddenForUsers.some(id => id.toString() === userId.toString())) {
          reply.hiddenForUsers.push(userId);
        }
      });
    }

    await comment.save();

    // Save report record
    await CommentReport.create({
      userId,
      commentId,
      postId,
      reason: reason || 'No reason provided',
    });

    // Notify Admins
    const admins = await Admin.find({ playerId: { $exists: true, $ne: null } });
    const adminPlayerIds = admins.map(admin => admin.playerId).filter(Boolean);

    if (adminPlayerIds.length > 0) {
      await sendNotification({
        sender:req.user._id ,
        senderType: "User",
        receiverType: "Admin",
        receiver: admins.map(a => a._id),
        playerId: adminPlayerIds,
        notificationType: "CommentReport",
        title: "Comment Reported",
        message: `A user has reported a comment. Reason: ${reason || 'No reason provided'}`,
        postId: CommentReport._id,
        postType: "CommentReport", // Set to "Comment" as it's related to a comment
        commentId,
        categoryType: "CommentReport",
        importantMsg : true
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Comment and its replies reported and hidden for this user',
      CommentReport
    });

  } catch (error) {
    console.error('Error reporting comment:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal Server Error',
      error: error.message,
    });
  }
});


// router.post('/report-comment', async (req, res) => {
//   try {
//     const { commentId } = req.body;
//     const userId = req.user._id;

//     if (!commentId || !mongoose.Types.ObjectId.isValid(commentId)) {
//       return res.status(400).json({ status: 'error', message: 'Valid comment ID is required' });
//     }

//     const comment = await Comment.findById(commentId);
//     if (!comment) {
//       return res.status(404).json({ status: 'error', message: 'Comment not found' });
//     }

//     const alreadyReported = getRepliesArray(comment.hiddenForUsers).some(id =>
//       id.toString() === userId.toString()
//     );

//     if (alreadyReported) {
//       return res.status(200).json({
//         status: 'success',
//         message: 'Comment already reported by this user',
//       });
//     }

//     comment.hiddenForUsers = comment.hiddenForUsers || [];
//     comment.hiddenForUsers.push(userId);
//     await comment.save();

//     return res.status(200).json({
//       status: 'success',
//       message: 'Comment reported and hidden for this user',
//     });
//   } catch (error) {
//     console.error('Error reporting comment:', error);
//     res.status(500).json({
//       status: 'error',
//       message: 'Internal Server Error',
//       error: error.message,
//     });
//   }
// });

// POST /report-reply
router.post('/report-reply', async (req, res) => {
  try {
    const { commentId, replyId, reason } = req.body;
    const userId = req.user?._id;

    // ✅ Validate user
    if (!userId) {
      return res.status(401).json({
        status: 'error',
        message: 'User not authenticated',
      });
    }

    // ✅ Validate IDs
    if (
      !commentId || !mongoose.Types.ObjectId.isValid(commentId) ||
      !replyId || !mongoose.Types.ObjectId.isValid(replyId)
    ) {
      return res.status(400).json({
        status: 'error',
        message: 'Valid commentId and replyId are required',
      });
    }

    // ✅ Fetch comment
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ status: 'error', message: 'Comment not found' });
    }

    // ✅ Fetch reply
    const reply = comment.replies.id(replyId);
    if (!reply) {
      return res.status(404).json({ status: 'error', message: 'Reply not found' });
    }

    // ✅ Ensure hiddenForUsers is an array
    reply.hiddenForUsers = Array.isArray(reply.hiddenForUsers) ? reply.hiddenForUsers : [];

    // ✅ Check if already reported
    const hasReported = reply.hiddenForUsers
      .filter(id => id)
      .some(id => id.toString() === userId.toString());

    if (hasReported) {
      return res.status(200).json({
        status: 'success',
        message: 'Reply already reported by this user',
      });
    }

    // ✅ Add user to hiddenForUsers
    reply.hiddenForUsers.push(userId);

    // ✅ Save comment
    await comment.save();

    // ✅ Save report
    await ReplyReport.create({
      userId,
      commentId,
      replyId,
      reason: reason || 'No reason provided',
    });

    return res.status(200).json({
      status: 'success',
      message: 'Reply reported and hidden for this user',
    });
  } catch (error) {
    console.error('Error reporting reply:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal Server Error',
      error: error.message,
    });
  }
});


module.exports = router;

