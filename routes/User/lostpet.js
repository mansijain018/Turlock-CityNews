const express = require('express')
const router = express.Router()
const mongoose = require('mongoose');
const utils = require('../../utils')
const { upload, getCloudFrontUrl } = require('../../services/multer')
const LostPet = require('../../models/User/lostpet')
const Comment = require('../../models/post/comment')
const { populate } = require('../../models/User/user')
const User = require('../../models/User/user')
const Admin =  require('../../models/admin/admin');
const { sendNotification } = require('../../utils');
const Notification = require('../../models/notification/notification');
const Category = require('../../models/post/cateogries'); // adjust path as needed



router.post('/', upload.single('commonUpload'), async (req, res) => {
  try {
    const {
      title,
      categories,
      applicantName,
      email,
      phoneNumber,
      postContent,
      postType,
    } = req.body;

    console.log("postType from request:", postType);

    // Fetch the categoryType from the category document
    let categoryType = null;

    if (categories && mongoose.Types.ObjectId.isValid(categories)) {
      const category = await Category.findById(categories).select('categoryType');
      if (category) {
        categoryType = category.categoryType;
      }
    }

    // Normalize post type (default to 'lostpet' if not obituary)
    const normalizedType = (postType || '').trim().toLowerCase();
    const typeLabel = normalizedType === 'obituary' ? 'Obituary' : 'Lost Pet';
    const typeKey = normalizedType === 'obituary' ? 'obituary' : 'lostpet';

    // Generate random 6-digit ID
    const generateRandomId = () => Math.floor(100000 + Math.random() * 900000).toString();
    const randomId = generateRandomId();

    // Get media file URL
    let postMedia = null;
    if (req.file) {
      postMedia = getCloudFrontUrl(req.file.key);
    }

    // Save the post
    const data = await LostPet.create({
      lostPetId: randomId,
      categories,
      title,
      applicantName,
      email,
      phoneNumber,
      postContent,
      postMedia,
      addedBy: req.user._id,
      addedByType: 'User',
      status: 'Pending'
    });

    // Find Admins with valid playerId
    const admins = await Admin.find({ playerId: { $exists: true, $ne: null } });
    const adminPlayerIds = admins.map(admin => admin.playerId).filter(Boolean);

    if (admins.length > 0 && adminPlayerIds.length > 0) {
      const notificationTitle = `${categoryType} submitted`;
      const notificationMessage = `User submitted a new ${categoryType} post`;

      await sendNotification({
        sender: req.user._id,
        senderType: "User",
        receiver: admins.map(a => a._id),
        receiverType: "Admin",
        playerId: adminPlayerIds,
        notificationType: notificationTitle,
        title: notificationTitle,
        message: notificationMessage,
        categoryType: categoryType, // ✅ Use fetched categoryType if available
        postType: "Lostpet",
        postId: data._id,
        commentId: null,
        image: null,
        importantMsg: false
      });
    }


    return res.status(200).json({
      status: 'success',
      message: `${typeLabel} post created successfully`,
      data
    });

  } catch (error) {
    console.error('❌ Error creating post:', error);
    return res.status(500).json({ message: 'An error occurred while creating the post.' });
  }
});


router.get('/:categoriesId', async (req, res) => {
  try {

    const { categoriesId } = req.params;

    // ✅ Validate ObjectId before querying
    if (!mongoose.Types.ObjectId.isValid(categoriesId)) {
      return res.status(400).json({ message: 'Invalid categoriesId format.' });
    }

    // ✅ Fetch only 'Approved' lost pet reports
    const data = await LostPet.find({
      categories: categoriesId,
      status: 'Approved'  // Only fetch 'Approved' posts
    })
      .populate({ path: 'categories', select: 'categoryName' })
      .populate({
        path: 'postComments',
        populate: [{ path: 'userId', select: 'firstName lastName' }],
        select: 'commentText createdAt',
      });

    if (!data || data.length === 0) {
      return res.status(200).json(utils.createSuccess(data));
    }

    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.error('Error fetching approved lost pet data:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the lost pet data.' });
  }
});

// router.get('/:categoriesId', async (req,res) => {
//     try {
//         const data = await LostPet.find({categories:req.params.categoriesId})
//         .populate({
//           path: 'categories',
//           select: 'categoryName',
//         })
//         .populate({
//             path: 'postComments',
//             populate: [{ path: 'userId', select: 'firstName lastName' }],
//             select: 'commentText createdAt'
//         });
//         return res.status(200).json(utils.createSuccess(data));
//     } catch (error) {
//         console.error('Error fetching categories:', error);
//         return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
//     }

// })


// Get LostPet by ID and include user profile image, postLikes details, and addedBy details
// router.get('/get/:id', async (req, res) => {
//   try {
//     const lostPet = await LostPet.findById(req.params.id)
//       .populate({
//         path: 'categories',
//         select: 'categoryName',
//       })
//       .populate({
//         path: 'addedBy', // Populate addedBy with full user details
//         select: 'firstName lastName profileImage email phoneNumber', // Select the fields you need
//       })
//       .populate({
//         path: 'postComments',
//         match: { postType: 'lostpet' }, // Ensure only relevant comments are fetched
//         populate: [
//           { path: 'userId', select: 'firstName lastName profileImage' },
//           { path: 'replies.userId', select: 'firstName lastName profileImage' }, // Populate replies
//         ],
//         select: 'commentText createdAt replies',
//       })
//       .populate({
//         path: 'postLikes', // Assuming postLikes is an array of user IDs
//         select: 'firstName lastName profileImage' // Specify the fields you want to populate for each user
//       })
//       .exec();


//     if (!lostPet) {
//       return res.status(404).json({ message: 'LostPet not found' });
//     }

//     // Construct the response
//     const response = {
//       ...lostPet.toObject(),
//       applicantName: lostPet.addedBy.firstName + ' ' + lostPet.addedBy.lastName, // Combining first name and last name
//       phoneNumber: lostPet.phoneNumber,
//       email: lostPet.email,
//       profileImage: lostPet.addedBy.profileImage || 'https://default-profile-image-url.com', // Fallback image if profileImage is missing
//     };

//     return res.status(200).json({
//       status: 'success',
//       data: response,
//     });
//   } catch (error) {
//     console.error('Error fetching LostPet by ID:', error);
//     return res.status(500).json({ message: 'An error occurred while fetching the LostPet by ID.', error: error.message });
//   }
// });


router.get('/get/:id', async (req, res) => {
  try {
    const lostPet = await LostPet.findById(req.params.id)
      .populate({
        path: 'categories',
        select: 'categoryName',
      })
      .populate({
        path: 'addedBy',
        select: 'firstName lastName profileImage email phoneNumber',
      })
      .populate({
        path: 'postComments',
        match: { postType: 'lostpet' },
        populate: [
          {
            path: 'userId',
            select: 'firstName lastName profileImage',
          },
          {
            path: 'replies.userId',
            select: 'firstName lastName profileImage',
          }
        ],
        select: 'commentText createdAt replies likes',
      })
      .populate({
        path: 'postLikes',
        select: 'firstName lastName profileImage',
      })
      .lean();

    if (!lostPet) {
      return res.status(404).json({ message: 'LostPet not found' });
    }

    // 🧹 Transform likes on comments and replies to array of user IDs
    if (Array.isArray(lostPet.postComments)) {
      for (const comment of lostPet.postComments) {
        // Keep only user IDs in comment likes
        comment.likes = (comment.likes || []).map(user => user._id || user);

        // Go through each reply and keep only user IDs in likes
        if (Array.isArray(comment.replies)) {
          for (const reply of comment.replies) {
            reply.likes = (reply.likes || []).map(user => user._id || user);
          }
        }
      }
    }

    // 🧾 Final formatted response
    const response = {
      ...lostPet,
      applicantName: lostPet.addedBy?.firstName + ' ' + lostPet.addedBy?.lastName,
      phoneNumber: lostPet.addedBy?.phoneNumber,
      email: lostPet.addedBy?.email,
      profileImage: lostPet.addedBy?.profileImage || 'https://default-profile-image-url.com',
    };

    return res.status(200).json({
      status: 'success',
      data: response,
    });
  } catch (error) {
    console.error('Error fetching LostPet by ID:', error);
    return res.status(500).json({
      message: 'An error occurred while fetching the LostPet by ID.',
      error: error.message,
    });
  }
});



// get details by id
router.get('/mylostpet-list/:id', async (req, res) => {
  try {
    const userId = req.params.id;
    const postType = req.query.categoriesId;

    const query = {
      addedBy: userId
    };

    if (postType && mongoose.Types.ObjectId.isValid(postType)) {
      query.categories = new mongoose.Types.ObjectId(postType);
    }

    const data = await LostPet.find(query)
      .populate({
        path: 'categories',
        select: 'categoryName',
      })
      .populate({
        path: 'postComments',
        populate: [{ path: 'userId', select: 'firstName lastName' }],
        select: 'commentText createdAt'
      });

    return res.status(200).json(utils.createSuccess(data));

  } catch (error) {
    console.error("Error fetching my list:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

//add comment api

router.post('/comment', async (req, res) => {
  try {
    const { postId, userId, comment, commentFor } = req.body;

    const post = await LostPet.findById(postId)
      .populate({
        path: 'addedBy',
        select: '_id firstName lastName playerId'
      });

    if (!post) {
      return res.status(400).json({ status: "error", message: "Post not found" });
    }

    const user = await User.findById(userId).select("_id firstName lastName profileImage");
    if (!user) {
      return res.status(400).json({ status: "error", message: "User not found" });
    }

    const newComment = new Comment({
      postId,
      userId,
      postType: 'lostpet',
      commentText: comment,

    });

    await newComment.save();

    if (!Array.isArray(post.postComments)) {
      post.postComments = [];
    }
    post.postComments.push(newComment._id);
    await post.save();


    const postOwner = post.addedBy;
    const postOwnerType = post.addedByType;


    if (postOwner && postOwner.playerId) {
      const notificationMessage = `${user.firstName} ${user.lastName} commented on your post `;

      await utils.sendNotification(
        userId,
        "User",
        postOwner._id,
        postOwnerType,
        postOwner.playerId,
        "New_Comment",
        `New Comment on Your Post`,
        notificationMessage,
        postId,
        "lostpet",
        commentFor,
        newComment.id
      );
    }

    const taggedUsernames = comment.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];

    const taggedUsers = await User.find({ username: { $in: taggedUsernames } }).select("_id playerId");

    //send -notification to taged user
    for (const taggedUser of taggedUsers) {
      if (taggedUser.playerId) {
        await utils.sendNotification(
          userId,
          "User",
          taggedUser._id,
          "User",
          [taggedUser.playerId],
          "Mention_Tag",
          "You were mentioned in a comment",
          `${user.firstName} mentioned you in a comment.`,
          postId,
          "lostpet",
          commentFor,
          newComment.id
        );
      }
    }

    const responseData = {
      _id: newComment._id,
      postId: newComment.postId,
      userId: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImage: user.profileImage || null
      },
      commentText: newComment.commentText,
      replies: [],
      createdAt: newComment.createdAt,
      updatedAt: newComment.updatedAt,
      __v: newComment.__v
    };

    return res.status(200).json({ status: "success", data: responseData });

  } catch (error) {
    console.error('Error adding comment:', error);
    return res.status(500).json({ status: "error", message: "An error occurred while adding the comment." });
  }
});


// Edit comment API
router.put('/comment/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;
    const { comment } = req.body;

    // Validate commentId
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ status: "error", message: "Invalid comment ID" });
    }

    // Validate the new comment text
    if (!comment || comment.trim() === "") {
      return res.status(400).json({ status: "error", message: "Comment text cannot be empty" });
    }

    // Find the comment and update it
    const updatedComment = await Comment.findByIdAndUpdate(
      commentId,
      { commentText: comment },
      { new: true }
    );

    if (!updatedComment) {
      return res.status(400).json({ status: "error", message: "Comment not found" });
    }

    // Optionally, repopulate the user information for a richer response
    const populatedComment = await Comment.findById(updatedComment._id)
      .populate('userId', '_id firstName lastName profileImage');

    return res.status(200).json({ status: "success", data: populatedComment });
  } catch (error) {
    console.error('Error editing comment:', error);
    return res.status(500).json({ status: "error", message: "An error occurred while editing the comment." });
  }
});


// Delete comment API
router.delete('/delete-Comment/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;

    // Validate commentId
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ status: "error", message: "Invalid comment ID" });
    }

    // Find the comment to be deleted
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(400).json({ status: "error", message: "Comment not found" });
    }

    // Find the associated post (LostPet) and remove the comment reference
    const post = await LostPet.findById(comment.postId);
    if (post && Array.isArray(post.postComments)) {
      post.postComments = post.postComments.filter(
        id => id.toString() !== commentId
      );
      await post.save();
    }

    // Delete the comment from the database
    await Comment.findByIdAndDelete(commentId);
    const replyIds = comment.replies.map(reply => reply._id);
    await Notification.deleteMany({
      $or: [
        { commentId },
        { commentId: { $in: replyIds } }
      ]
    });
    return res.status(200).json({ status: "success", message: "Comment deleted successfully" });
  } catch (error) {
    console.error('Error deleting comment:', error);
    return res.status(500).json({ status: "error", message: "An error occurred while deleting the comment." });
  }
});



// Reply to a Comment
// router.post('/comment/reply', async (req, res) => {
//   try {
//     const { commentId, userId, replyText } = req.body;

//     // Validate input
//     if (!commentId || !userId || !replyText) {
//       return res.status(400).json({ status: "error", message: "Comment ID, user ID, and reply text are required." });
//     }

//     // Find the parent comment
//     const comment = await Comment.findById(commentId);
//     if (!comment) {
//       return res.status(404).json({ status: "error", message: "Comment not found." });
//     }

//     // Find the user
//     const user = await User.findById(userId).select("_id firstName lastName profileImage");
//     if (!user) {
//       return res.status(404).json({ status: "error", message: "User not found." });
//     }

//     // Create the reply
//     const newReply = new Comment({
//       postId: comment.postId,
//       userId,
//       commentText: replyText,
//       parentComment: commentId, // Link the reply to the parent comment
//     });

//     await newReply.save();

//     // Add the reply to the parent comment
//     if (!Array.isArray(comment.replies)) {
//       comment.replies = [];
//     }
//     comment.replies.push(newReply._id);
//     await comment.save();

//     // Send notification about the reply
//     const notificationMessage = `${user.firstName} ${user.lastName} replied to a comment`;
//     await utils.sendNotification('turlockNews', notificationMessage);

//     // Format the response
//     const responseData = {
//       _id: newReply._id,
//       postId: newReply.postId,
//       userId: {
//         _id: user._id,
//         firstName: user.firstName,
//         lastName: user.lastName,
//         profileImage: user.profileImage || null
//       },
//       commentText: newReply.commentText,
//       parentComment: commentId,
//       replies: [], // Replies to this reply, initially empty
//       createdAt: newReply.createdAt,
//       updatedAt: newReply.updatedAt,
//       __v: newReply.__v
//     }; 

//     return res.status(200).json({ status: "success", data: responseData });

//   } catch (error) {
//     console.error('Error adding reply:', error);
//     return res.status(500).json({ status: "error", message: "An error occurred while adding the reply." });
//   }
// });

// Reply to a Comment
router.post("/comment/reply", async (req, res) => {
  try {
    const { commentId, userId, replyText, commentFor } = req.body;

    const comment = await Comment.findById(commentId).populate({
      path: "userId",
      select: "_id firstName lastName playerId",
    });

    if (!comment) {
      return res.status(404).json({ status: "error", message: "Comment not found." });
    }

    const user = await User.findById(userId).select("_id firstName lastName profileImage");
    if (!user) {
      return res.status(404).json({ status: "error", message: "User not found." });
    }

    const newReply = {
      userId,
      replyText,
      createdAt: new Date(),
    };


    comment.replies.push(newReply);
    await comment.save();

    const latestReply = comment.replies[comment.replies.length - 1];

    if (comment.userId.playerId) {
      const notificationMessage = `${user.firstName} ${user.lastName} replied to your comment.`;
      await utils.sendNotification(
        user._id,
        "User",
        comment.userId._id,
        "User",
        [comment.userId.playerId],
        "New_Reply",
        "New Reply on Your Comment",
        notificationMessage,
        comment.postId,
        "lostpet",
        commentFor,
        latestReply._id
      );
    } else {
      console.log("User does not have a OneSignal player ID. Notification not sent.");
    }

    const taggedUsernames = replyText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];


    const taggedUsers = await User.find({ username: { $in: taggedUsernames } }).select("_id playerId");

    for (const taggedUser of taggedUsers) {
      if (taggedUser.playerId) {
        await utils.sendNotification(
          userId,
          "User",
          taggedUser._id,
          "User",
          [taggedUser.playerId],
          "Mention_Tag",
          "You were mentioned in a comment",
          `${user.firstName} mentioned you in a comment.`,
          comment.postId,
          "lostpet",
          commentFor,
          latestReply._id
        );
      }
    }


    // Format response data
    const responseData = {
      _id: comment._id,
      postId: comment.postId,
      userId: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImage: user.profileImage || null,
      },
      commentText: comment.commentText,
      replies: comment.replies, // Include updated replies array
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      __v: comment.__v,
    };

    return res.status(200).json({ status: "success", data: responseData });
  } catch (error) {
    console.error("Error adding reply:", error);
    return res.status(500).json({ status: "error", message: "An error occurred while adding the reply." });
  }
});


// Edit reply API
router.put('/comment/reply/:commentId/:replyId', async (req, res) => {
  try {
    const { commentId, replyId } = req.params;
    const { replyText } = req.body;

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
      return res.status(400).json({ status: "error", message: "Invalid comment or reply ID" });
    }

    // Validate the new reply text
    if (!replyText || replyText.trim() === "") {
      return res.status(400).json({ status: "error", message: "Reply text cannot be empty" });
    }

    // Find the comment containing the reply
    const comment = await Comment.findById(commentId).populate({
      path: "userId",
      select: "_id firstName lastName playerId",
    });

    if (!comment) {
      return res.status(404).json({ status: "error", message: "Comment not found" });
    }

    // Locate the reply subdocument by its _id
    const reply = comment.replies.id(replyId);
    if (!reply) {
      return res.status(404).json({ status: "error", message: "Reply not found" });
    }

    // Update the reply text (and optionally update a timestamp if desired)
    reply.replyText = replyText;
    reply.updatedAt = new Date();

    // Save the updated comment document
    await comment.save();

    // Format response data
    const responseData = {
      _id: comment._id,
      postId: comment.postId,
      userId: {
        _id: comment.userId._id,
        firstName: comment.userId.firstName,
        lastName: comment.userId.lastName,
        profileImage: comment.userId.profileImage || null,
      },
      commentText: comment.commentText,
      replies: comment.replies, // Updated replies array
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      __v: comment.__v,
    };

    return res.status(200).json({ status: "success", data: responseData });
  } catch (error) {
    console.error("Error editing reply:", error);
    return res.status(500).json({ status: "error", message: "An error occurred while editing the reply." });
  }
});


// Delete reply API

router.delete('/comment/delete-reply/:commentId/:replyId', async (req, res) => {
  try {
    const { commentId, replyId } = req.params;

    // Validate commentId and replyId
    if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
      return res.status(400).json({ status: "error", message: "Invalid comment or reply ID" });
    }

    // Find the comment that contains the reply
    const comment = await Comment.findById(commentId).populate({
      path: "userId",
      select: "_id firstName lastName playerId profileImage"
    });

    if (!comment) {
      return res.status(404).json({ status: "error", message: "Comment not found" });
    }

    // Check if replies array exists
    if (!Array.isArray(comment.replies)) {
      return res.status(400).json({ status: "error", message: "Replies data is not available" });
    }

    // Alternative: Filter out the reply with the given replyId
    const initialLength = comment.replies.length;
    comment.replies = comment.replies.filter(reply => reply._id.toString() !== replyId);

    if (comment.replies.length === initialLength) {
      return res.status(404).json({ status: "error", message: "Reply not found" });
    }

    // Save the updated comment document
    await comment.save();

    // Format response data (optional)
    const responseData = {
      _id: comment._id,
      postId: comment.postId,
      userId: {
        _id: comment.userId._id,
        firstName: comment.userId.firstName,
        lastName: comment.userId.lastName,
        profileImage: comment.userId.profileImage || null,
      },
      commentText: comment.commentText,
      replies: comment.replies, // Updated replies array
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      __v: comment.__v,
    };
    await Notification.findOneAndDelete({ commentId: replyId })
    return res.status(200).json({ status: "success", data: responseData });
  } catch (error) {
    console.error("Error deleting reply:", error);
    return res.status(500).json({ status: "error", message: "An error occurred while deleting the reply." });
  }
});





router.post('/add-views', async (req, res) => {
  try {
    const { userId, postId } = req.body;
    const post = await LostPet.findById(postId);
    if (!post) {
      return res.status(404).json(utils.createError('Post not found.'));
    }
    if (!post.postViews.includes(userId)) {
      post.postViews.push(userId);
      await post.save();
    }
    return res.status(200).json(utils.createSuccess(post));
  } catch (error) {
    console.error('Error adding view:', error);
    return res.status(500).json(utils.createError('Server error'));
  }
})

// router.post('/add-likes', async (req, res) => {
//   try {
//     const { userId, postId, islike } = req.body;
//     const post = await LostPet.findById(postId);
//     if (!post) {
//       return res.status(404).json(utils.createError('Post not found.'));
//     }
//     if(islike === "true"){
//         post.postLikes.push(userId);
//       }
//       else if(islike === "false"){
//         post.postLikes.pull(userId);
//       }
//       await post.save();

//     return res.status(200).json(utils.createSuccess(post));
//   } catch (error) {
//     console.error('Error adding like:', error);
//     return res.status(500).json(utils.createError('Server error'));
//   }
// })


router.post('/add-likes', async (req, res) => {
  try {
    const { userId, postId, islike } = req.body;

    // Find the post and populate post owner details
    const post = await LostPet.findById(postId).populate({
      path: 'addedBy',
      select: '_id firstName lastName playerId'
    });

    if (!post) {
      return res.status(404).json({ status: "error", message: "Post not found" });
    }

    // Find the user who is liking/unliking
    const user = await User.findById(userId).select("_id firstName lastName profileImage");
    if (!user) {
      return res.status(404).json({ status: "error", message: "User not found" });
    }

    const postOwner = post.addedBy; // Post owner's data
    const alreadyLiked = post.postLikes.includes(userId);

    if (islike === "true") {
      if (!alreadyLiked) {
        post.postLikes.push(userId);

        // ✅ Send notification to post owner if it's not the same user
        if (postOwner && postOwner._id.toString() !== userId && postOwner.playerId) {
          const notificationMessage = `${user.firstName} ${user.lastName} liked your post`;

          await utils.sendNotification(
            userId, // Liker (Sender)
            "User", // Sender Type
            postOwner._id, // Post Owner (Receiver)
            "User", // Receiver Type
            postOwner.playerId, // ✅ Player ID of Post Owner
            "Like_Post", // Notification Type
            "Someone liked your post", // Notification Title
            notificationMessage // Notification Message
          );
        }
      }
    } else if (islike === "false") {
      post.postLikes.pull(userId);
    }

    // Save the post after updating the likes
    await post.save();

    // Construct response
    const responseData = {
      _id: post._id,
      postId: post._id,
      userId: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImage: user.profileImage || null
      },
      postLikes: post.postLikes,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      __v: post.__v
    };

    return res.status(200).json({ status: "success", data: responseData });

  } catch (error) {
    console.error('Error adding like:', error);
    return res.status(500).json({ status: "error", message: "Server error" });
  }
});





// Get Api for relelated post


router.get('/related-lost-pets/:categoriesId/:id', async (req, res) => {
  try {
    const { categoriesId, id } = req.params;


    // Find all lost pet posts excluding the current one and matching the postType
    const lostPetData = await LostPet.find({ _id: { $ne: id }, categories: categoriesId, status: 'Approved' })
      .sort({ createdAt: -1 })
      .populate({
        path: 'categories',
        select: 'categoryName categoryType'
      })

      .populate({
        path: 'addedBy',
        select: 'firstName lastName',
      })
      .populate({
        path: 'postComments',
        populate: [
          {
            path: 'userId',
            select: 'firstName lastName profileImage',
          },
          {
            path: 'replies',
            populate: {
              path: 'userId',
              select: 'firstName lastName',
            },
          },
        ],
      });

    if (!lostPetData || lostPetData.length === 0) {
      return res.status(404).json(utils.createSuccess('No related lost pet posts found.'));
    }

    return res.status(200).json(utils.createSuccess(lostPetData));
  } catch (error) {
    console.error('Error fetching related lost pets:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching related lost pet posts.'));
  }
});


module.exports = router