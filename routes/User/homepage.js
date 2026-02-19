const express = require('express')
const router = express.Router()
const mongoose = require('mongoose');
const User = require('../../models/User/user')
const cryptoJs = require('crypto-js')
const Galary = require('../../models/admin/galary')
const utils = require('../../utils')
const jwt = require('jsonwebtoken')
const config = require('../../config')
const PostCategory = require('../../models/post/cateogries')
const Post = require('../../models/post/post')
const Comment = require('../../models/post/comment')
const Plan = require('../../models/admin/plans')
const Banner = require('../../models/admin/banner')
const Buisness = require('../../models/admin/buisness')
const Notification = require('../../models/notification/notification')
const CategoryView = require('../../models/User/CategoryView'); // Make sure path is correct
const Bookmark = require('../../models/User/bookmark')
const { sendNotification } = require('../../utils');
const CommentReport = require('../../models/User/CommentReport');


// router.get('/post/cateogries', async (req,res) => {
//     try {
//         const categories = await PostCategory.find({categoryStatus:{ $in: ["Active", "active"] }})

//         return res.status(200).json(utils.createSuccess(categories));
//     } catch (error) {
//         console.error('Error fetching categories:', error);
//         return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
//     } 

// })


router.get('/post/cateogries', async (req, res) => {
  try {
    const categories = await PostCategory.find({ categoryStatus: { $in: ["Active", "active"] } });
    // console.log('Fetched Categories:', categories); // Debugging
    return res.status(200).json(utils.createSuccess(categories));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
  }
});



router.get('/cateogries/:id', async (req, res) => {
  try {
    const categoryId = req.params.id; 
    const postCategory = req.query.postCategory;

    console.log('Post Type:', postCategory);

    const category = await Post.find({ categories: categoryId, postCategory: postCategory })
      .populate({
        path: 'postAuthor',
        select: 'firstName lastName'
      })
      .populate({
        path: 'postComments',
        populate: [
          {
            path: 'userId', // Populate user who posted the comment
            select: 'firstName lastName profileImage',
          },
          {
            path: 'replies', // Populate replies
            populate: {
              path: 'userId', // Populate user who posted the reply
              select: 'firstName lastName profileImage',
            },
          },
        ],
      });

    console.log('Fetched Category:', JSON.stringify(category, null, 2)); // Debugging the populated result

    return res.status(200).json({ status: 'success', data: category });
  } catch (error) {
    console.error('Error fetching category:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the category.' });
  }
});


// router.get('/cateogries/:id', async (req, res) => {
//   try {
//     const categoryId = req.params.id;
//     const postCategory = req.query.postCategory;
//     const userId = req.user._id; // assuming user is authenticated via middleware

//     console.log('Post Type:', postCategory);

//     // Step 1: Get user's last view timestamp
//     const viewRecord = await CategoryView.findOne({ userId, categoryId });
//     const lastViewedAt = viewRecord ? viewRecord.lastViewedAt : new Date(0); // default: beginning of time

//     // Step 2: Get matching posts
//     const categoryPosts = await Post.find({ categories: categoryId, postCategory })
//       .populate({
//         path: 'postAuthor',
//         select: 'firstName lastName'
//       })
//       .populate({
//         path: 'postComments',
//         populate: [
//           {
//             path: 'userId',
//             select: 'firstName lastName profileImage',
//           },
//           {
//             path: 'replies',
//             populate: {
//               path: 'userId',
//               select: 'firstName lastName profileImage',
//             },
//           },
//         ],
//       });

//     // Step 3: Count how many are newer than lastViewedAt
//     const newPostCount = categoryPosts.filter(post => new Date(post.createdAt) > lastViewedAt).length;

//     // Step 4: Return posts + count
//     return res.status(200).json({
//       status: 'success',
//       newPostCount,
//       data: categoryPosts
//     });
//   } catch (error) {
//     console.error('Error fetching category:', error);
//     return res.status(500).json({ message: 'An error occurred while fetching the category.' });
//   }
// });




//gett categories-new api

// router.get('/cateogries-news/:id', async (req, res) => {
//   try {
//     const categoryId = req.params.id;
//     const postType = req.query.postType;

//     const category = await Post.find({ categories: categoryId, postType: postType })
//       .populate({
//         path: 'categories',
//         select: 'categoryName',
//       })
//       .populate({
//         path: 'postAuthor',
//         select: 'firstName lastName'
//       })
//       .populate({
//         path: 'postComments',
//         populate: [
//           {
//             path: 'userId',
//             select: 'firstName lastName profileImage',
//           },
//           {
//             path: 'replies',
//             populate: {
//               path: 'userId',
//               select: 'firstName lastName',
//             },
//           },
//         ],
//       })


//     if (!category) {
//       return res.status(404).json(utils.createError('category not found.'));
//     }
//     return res.status(200).json(utils.createSuccess(category));
//   } catch (error) {
//     console.error('Error fetching category:', error);
//     return res.status(500).json(utils.createError('An error occurred while fetching the category.'));
//   }
// })

router.get('/cateogries-news/:id', async (req, res) => {
  try {
    const categoryId = req.params.id;
    const postType = req.query.postType;

    const query = {
      categories: categoryId,
    };

    if (postType && postType.toLowerCase() === 'featured') {
      query.postCategory = 'NEWS'; // Show all NEWS posts regardless of postType
    } else if (postType) {
      query.postType = postType; // reels, events, etc.
    }

    const posts = await Post.find(query)
      .populate({
        path: 'categories',
        select: 'categoryName',
      })
      .populate({
        path: 'postAuthor',
        select: 'firstName lastName'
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
      })
      .sort({ createdAt: -1 });

    if (!posts || posts.length === 0) {
      return res.status(404).json(utils.createSuccess('No posts found.'));
    }

    return res.status(200).json(utils.createSuccess(posts));
  } catch (error) {
    console.error('Error fetching category news:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the category news.'));
  }
});




// related-news
router.get('/related-news/:id', async (req, res) => {
  try {
    const postId = req.params.id;
    const postType = req.query.postType;

    console.log('Post Type:', postType);

    const postData = await Post.find({ _id: { $ne: postId }, postType: postType })
      .populate({
        path: 'postAuthor',
        select: 'firstName lastName'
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
      })

    // console.log(postData)
    if (!postData) {
      return res.status(404).json(utils.createError('postData not found.'));
    }
    return res.status(200).json(utils.createSuccess(postData));
  } catch (error) {
    console.error('Error fetching category:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the category.'));
  }
})


// router.get('/post/:id', async (req, res) => {
//   try {
//     const postId = req.params.id;

//     const post = await Post.findOne({ _id: postId })
//       .populate({
//         path: 'categories',
//         select: 'categoryName',
//       })
//       .populate({
//         path: 'postAuthor',
//         select: 'firstName lastName profileImage',
//       })
//       .populate({
//         path: 'postComments',
//         populate: [
//           {
//             path: 'userId',
//             select: 'firstName lastName profileImage',
//           },
//           {
//             path: 'replies',
//             populate: {
//               path: 'userId',
//               select: 'firstName lastName profileImage', // Ensure profileImage is included if needed
//             },
//             select: 'userId replyText createdAt', // Ensure the correct fields are selected
//           },
//         ],
//         select: 'userId commentText createdAt replies',
//       })
//       .populate({
//         path: 'postLikes',
//         select: 'firstName lastName',
//       });

//     if (!post) {
//       return res.status(404).json({ message: 'No post found with this ID.' });
//     }

//     return res.status(200).json(utils.createSuccess(post));
//   } catch (error) {
//     console.error('Error fetching post:', error);
//     return res.status(500).json({ message: 'An error occurred while fetching the post.' });
//   }
// });


router.get('/post/:id', async (req, res) => {
  try {
    const postId = req.params.id;
    const currentUserId = req.user._id.toString();

    const post = await Post.findOne({ _id: postId })
      .populate({ path: 'categories', select: 'categoryName' })
      .populate({ path: 'postAuthor', select: 'firstName lastName profileImage' })
      .populate({ path: 'postLikes', select: 'firstName lastName' })
      .populate({
        path: 'postComments',
        populate: [
          { path: 'userId', select: 'firstName lastName profileImage' },
          { path: 'replies.userId', select: 'firstName lastName profileImage' },
        ],
      })
      .lean();

    if (!post) {
      return res.status(404).json({ message: 'No post found with this ID.' });
    }

    // ✅ Get reported comment IDs
    const reported = await CommentReport.find({ postId, userId: currentUserId }).select('commentId');
    const reportedCommentIds = reported.map(r => r.commentId.toString());

    // ✅ Filter out reported comments, and also hide reported replies
    post.postComments = (post.postComments || []).filter(comment => {
      return !reportedCommentIds.includes(comment._id.toString());
    }).map(comment => {
      comment.replies = (comment.replies || []).filter(reply => {
        const hiddenUserIds = Array.isArray(reply.hiddenForUsers) ? reply.hiddenForUsers : [];
        return !hiddenUserIds.some(id => id?.toString() === currentUserId);
      });
      return comment;
    });

    // ✅ Bookmarks
    const bookmarks = await Bookmark.find({ itemId: postId, itemType: 'Post' }).select('userId');
    post.bookmarkedBy = bookmarks.map(b => b.userId);

    return res.status(200).json({ status: 'success', data: post });

  } catch (err) {
    console.error('Error in /post/:id', err);
    return res.status(500).json({ message: 'An error occurred while fetching the post.' });
  }
});




// router.get('/all-post', async (req, res) => {
//   try {
//     // Fetch all posts excluding those with postType = 'reels'
//     const posts = await Post.find({ postType: { $ne: 'reels' }, status: { $ne: 'pending' } }) // Exclude posts with postType = 'reels'
//       .sort({ createdAt: -1 })
//       .populate({
//         path: 'postAuthor',
//         select: 'firstName lastName',
//       })
//       .populate({
//         path: 'postComments',
//         populate: [
//           {
//             path: 'userId',
//             select: 'firstName lastName profileImage',
//           },
//           {
//             path: 'replies',
//             populate: {
//               path: 'userId',
//               select: 'firstName lastName',
//             },
//           },
//         ],
//       })
//       .populate({
//         path: 'postLikes',
//         select: 'firstName lastName',
//       });

//     // Check if there are no posts
//     if (!posts.length) {
//       return res.status(200).json({
//         status: "success",
//         message: "No posts available.",
//         data: [],
//       });
//     }

//     // Success response with the filtered posts
//     return res.status(200).json({
//       status: "success",
//       success: true,
//       data: posts,
//     });
//   } catch (error) {
//     console.error('Error fetching posts:', error);
//     return res.status(500).json({
//       status: "error",
//       message: "An error occurred while fetching posts.",
//     });
//   }
// });

// router.get('/all-post', async (req, res) => {
//   try {
//     // Fetch all posts excluding those with postType = 'reels' and ensuring only approved posts are returned
//     const posts = await Post.find({
//       postType: { $ne: 'reels' },
//       status: 'Approved'
//     })
//       .sort({ createdAt: -1 })
//       .populate({
//         path: 'postAuthor',
//         select: 'firstName lastName',
//       })
//       .populate({
//         path: 'postComments',
//         populate: [
//           {
//             path: 'userId',
//             select: 'firstName lastName profileImage',
//           },
//           {
//             path: 'replies',
//             populate: {
//               path: 'userId',
//               select: 'firstName lastName',
//             },
//           },
//         ],
//       })
//       .populate({
//         path: 'postLikes',
//         select: 'firstName lastName',
//       });

//     // Check if there are no posts
//     if (!posts.length) {
//       return res.status(200).json({
//         status: "success",
//         message: "No posts available.",
//         data: [],
//       });
//     }

//     // Success response with the filtered posts
//     return res.status(200).json({
//       status: "success",
//       success: true,
//       data: posts,
//     });
//   } catch (error) {
//     console.error('Error fetching posts:', error);
//     return res.status(500).json({
//       status: "error",
//       message: "An error occurred while fetching posts.",
//     });
//   }
// });

router.get('/all-post', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1; // default to page 1
    const limit = 10;
    const skip = (page - 1) * limit;

    const filter = {
      postType: { $ne: 'reels' },
      status: 'Approved'
    };

    const totalPosts = await Post.countDocuments(filter); // total count
    const totalPages = Math.ceil(totalPosts / limit);

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'postAuthor',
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
      })
      .populate({
        path: 'postLikes',
        select: 'firstName lastName',
      });

    return res.status(200).json({
      status: "success",
      currentPage: page,
      totalPages,
      totalPosts,
      data: posts,
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    return res.status(500).json({
      status: "error",
      message: "An error occurred while fetching posts.",
    });
  }
});



// Add a comment to a post
router.post('/post/addComments', async (req, res) => {
  const { postId, userId, commentText, commentFor } = req.body;

  try {
    if (!mongoose.Types.ObjectId.isValid(postId) || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json(utils.createError('Invalid postId or userId'));
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json(utils.createError('Post not found'));
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json(utils.createError('User not found'));
    }

    const newComment = new Comment({ postId, userId, commentText, postType: 'post' });
    await newComment.save();

    post.postComments.push(newComment._id);
    await post.save();

    const taggedUsernames = commentText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];

    console.log(taggedUsernames)
    const taggedUsers = await User.find({ username: { $in: taggedUsernames } }).select("_id playerId");

    // postType for comment
    let categoryType;
    if(commentFor == "news"){
      categoryType = "news"
    }else if(commentFor == "reels"){
      categoryType ="reels"
    }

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
          "post",
          categoryType,
          newComment._id
        );
      }
    }

    // 2. ✅ Notify only if post owner is a User
    let postOwner;
    if (post.userType === "User") {
      postOwner = await User.findById(post.userId);
    }

    if (postOwner && postOwner._id.toString() !== userId.toString()) {
      const notificationTitle = "New comment on your post";
      const notificationMessage = `${commenter.firstName} has commented on your post.`;

      if (postOwner.playerId) {
        await utils.sendNotification(
          userId,
          "User",
          postOwner._id,
          "User",
          [postOwner.playerId],
          "Comment",
          notificationTitle,
          notificationMessage,
          postId,
          "post",
          commentFor,
          newComment._id
        );
      }

      // Also save to DB
      const notificationDoc = new Notification({
        senderType: "User",
        sender: userId,
        receiverType: "User",
        receivers: [{ receiver: postOwner._id }],
        notificationType: "Comment",
        title: notificationTitle,
        message: notificationMessage,
        status: "sent",
        postId: postId,
        postType: "Comment",
        categoryType: "Comment",
        commentId: newComment._id
      });

      try {
        const savedNotification = await notificationDoc.save();
        console.log("✅ Notification saved to DB", savedNotification);
      } catch (saveErr) {
        console.error("❌ Error saving notification to DB:", saveErr);
      }
    }

    const populatedComment = await Comment.findById(newComment._id)
      .populate('userId', 'profileImage _id firstName lastName');

    res.status(200).json(utils.createSuccess(populatedComment));

  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json(utils.createError(error.message || 'Internal Server Error'));
  }
});


//delete commment
router.delete('/post/deleteComment/:commentId', async (req, res) => {
  const { commentId } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json(utils.createError('Invalid commentId'));
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json(utils.createError('Comment not found'));
    }

    const post = await Post.findById(comment.postId);
    if (!post) {
      return res.status(404).json(utils.createError('Post not found'));
    }

    // Remove comment from post's comments array
    post.postComments = post.postComments.filter(id => id.toString() !== commentId);
    await post.save();

    // Delete the comment
    await Comment.findByIdAndDelete(commentId);

    res.status(200).json(utils.createSuccess('Comment deleted successfully'));
  } catch (error) {
    console.error('Error deleting comment:', error);
    res.status(500).json(utils.createError(error.message || 'Internal Server Error'));
  }
});


// Edit a comment 
router.put('/post/editComment/:commentId', async (req, res) => {
  const { commentId } = req.params;
  const { commentText } = req.body;

  try {
    // Validate the commentId
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json(utils.createError('Invalid commentId'));
    }

    // Validate the new comment text
    if (!commentText || commentText.trim() === '') {
      return res.status(400).json(utils.createError('Comment text cannot be empty'));
    }

    // Find the comment
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json(utils.createError('Comment not found'));
    }

    // Update the comment text
    comment.commentText = commentText;
    await comment.save();

    // Optionally, repopulate user details if needed
    const populatedComment = await Comment.findById(commentId)
      .populate('userId', 'profileImage _id firstName lastName');

    res.status(200).json(utils.createSuccess(populatedComment));
  } catch (error) {
    console.error('Error editing comment:', error);
    res.status(500).json(utils.createError(error.message || 'Internal Server Error'));
  }
});





// Add a reply to a comment
// router.post("/post/comment/addReply", async (req, res) => {
//   const { commentId, userId, replyText } = req.body;

//   if (!replyText || replyText.trim() === "") {
//     return res.status(400).json(utils.createError("Reply text is required."));
//   }

//   try {
//     if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(userId)) {
//       return res.status(400).json(utils.createError("Invalid commentId or userId."));
//     }

//     const comment = await Comment.findById(commentId).populate({
//       path: "userId",
//       select: "_id firstName lastName playerId"
//     });

//     if (!comment) {
//       return res.status(404).json(utils.createError("Comment not found."));
//     }

//     const user = await User.findById(userId).select("_id firstName lastName profileImage");
//     if (!user) {
//       return res.status(404).json({ status: "error", message: "User not found." });
//     }

//     // Extract tagged users (matches words after @)
//     const taggedUsernames = replyText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];
//     const taggedUsers = await User.find({ username: { $in: taggedUsernames } }).select("_id playerId");

//     const newReply = {
//       userId,
//       replyText,
//       taggedUsers: taggedUsers.map(user => user._id), 
//       createdAt: new Date()
//     };

//     comment.replies.push(newReply);
//     await comment.save();

//     // Fetch the updated comment with populated user details
//     const updatedComment = await Comment.findById(commentId)
//       .populate({
//         path: "replies.userId",
//         select: "profileImage _id firstName lastName"
//       });

//     if (comment.userId.playerId) {
//       const notificationMessage = `${user.firstName} ${user.lastName} replied to your comment.`;
//       await utils.sendNotification(
//         userId,
//         "User",
//         comment.userId._id,
//         "User",
//         [comment.userId.playerId],
//         "New_Reply",
//         "New Reply on Your Comment",
//         notificationMessage
//       );
//     }

//     for (const taggedUser of taggedUsers) {
//       if (taggedUser.playerId) {
//         await utils.sendNotification(
//           userId,
//           "User",
//           taggedUser._id,
//           "User",
//           [taggedUser.playerId],
//           "Mention_Tag",
//           "You were mentioned in a comment",
//           `${user.firstName} mentioned you in a comment.`
//         );
//       }
//     }

//     res.status(200).json(utils.createSuccess(updatedComment));
//   } catch (error) {
//     console.error("🔥 Error adding reply:", error.message, error);
//     res.status(500).json(utils.createError(error.message || "Server error"));
//   }
// });





router.post('/post/comment/addReply', async (req, res) => {
  const { commentId, userId, replyText ,commentFor } = req.body;

  if (!replyText || replyText.trim() === "") {
    return res.status(400).json(utils.createError('Reply text is required.'));
  }

  try {
    // Validate commentId and userId formats
    if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json(utils.createError('Invalid commentId or userId.'));
    }

    const comment = await Comment.findById(commentId)
      .populate({
        path: "userId",
        select: "_id firstName lastName playerId",
      });

    if (!comment) {
      return res.status(404).json(utils.createError('Comment not found.'));
    }

    const user = await User.findById(userId).select("_id firstName lastName profileImage");
    if (!user) {
      return res.status(404).json({ status: "error", message: "User not found." });
    }

    // Create the reply object (matches ReplySchema)
    const newReply = {
      userId,
      replyText,
      createdAt: new Date()
    };

    // Push the reply to the replies array
    comment.replies.push(newReply);
    await comment.save();

    // Fetch the updated comment and populate the user details in replies
    const updatedComment = await Comment.findById(commentId)
      .populate({
        path: 'replies.userId',
        select: 'profileImage _id firstName lastName'
      });

    // Get the latest reply ID
    const latestReply = comment.replies[comment.replies.length - 1];

    if (comment.userId.playerId) {
      const notificationMessage = `${user.firstName} ${user.lastName} replied to your comment.`;
      await utils.sendNotification(
        userId,
        'User',
        comment.userId._id,
        'User',
        [comment.userId.playerId],
        "New_Reply",
        "New Reply on Your Comment",
        notificationMessage,
        comment.postId,
        "post",
        commentFor,
        latestReply._id
      )
    } else {
      console.log("User does not have a OneSignal player ID. Notification not sent.");
    }

    res.status(200).json(utils.createSuccess(updatedComment));
  } catch (error) {
    console.error('🔥 Error adding reply:', error.message, error);
    res.status(500).json(utils.createError(error.message || 'Server error'));
  }
});


// Delete reply API using array filtering
router.delete("/post/comment/deleteReply/:commentId/:replyId", async (req, res) => {
  try {
    const { commentId, replyId } = req.params;

    // Validate commentId and replyId
    if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
      return res.status(400).json(utils.createError("Invalid commentId or replyId."));
    }

    // Find the comment that contains the reply
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json(utils.createError("Comment not found."));
    }

    // Ensure replies is an array
    if (!Array.isArray(comment.replies)) {
      return res.status(400).json(utils.createError("Replies data is not available."));
    }

    const initialLength = comment.replies.length;
    // Filter out the reply with the given replyId
    comment.replies = comment.replies.filter(
      reply => reply._id.toString() !== replyId
    );

    // If the length hasn't changed, the reply wasn't found
    if (comment.replies.length === initialLength) {
      return res.status(404).json(utils.createError("Reply not found."));
    }

    // Save the updated comment document
    await comment.save();

    // Fetch the updated comment with populated user details for replies
    const updatedComment = await Comment.findById(commentId).populate({
      path: "replies.userId",
      select: "profileImage _id firstName lastName"
    });
    await Notification.findOneAndDelete({ commentId: replyId })
    return res.status(200).json(utils.createSuccess(updatedComment));
  } catch (error) {
    console.error("Error deleting reply:", error);
    return res.status(500).json(utils.createError(error.message || "Server error"));
  }
});


// Edit reply API
router.put("/post/comment/editReply/:commentId/:replyId", async (req, res) => {
  try {
    const { commentId, replyId } = req.params;
    const { replyText } = req.body;

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
      return res.status(400).json(utils.createError("Invalid commentId or replyId."));
    }

    // Validate the new reply text
    if (!replyText || replyText.trim() === "") {
      return res.status(400).json(utils.createError("Reply text is required and cannot be empty."));
    }

    // Find the comment that contains the reply
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json(utils.createError("Comment not found."));
    }

    // Locate the specific reply using the subdocument method
    const reply = comment.replies.id(replyId);
    if (!reply) {
      return res.status(404).json(utils.createError("Reply not found."));
    }

    // Update the reply text and optionally update the updatedAt timestamp
    reply.replyText = replyText;
    reply.updatedAt = new Date();

    // Save the updated comment document
    await comment.save();

    // Fetch the updated comment with populated user details for replies
    const updatedComment = await Comment.findById(commentId).populate({
      path: "replies.userId",
      select: "profileImage _id firstName lastName"
    });

    return res.status(200).json(utils.createSuccess(updatedComment));
  } catch (error) {
    console.error("Error editing reply:", error);
    return res.status(500).json(utils.createError(error.message || "Server error"));
  }
});


router.post('/post/addlikes', async (req, res) => {
  const { postId, userId, islike } = req.body;
  try {
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json(utils.createError('Post not found.'));
    }

    if (islike === "true") {
      post.postLikes.push(userId);
    }
    else if (islike === "false") {
      post.postLikes.pull(userId);
    }
    await post.save();

    res.status(200).json(utils.createSuccess(post));
  } catch (error) {
    console.error('Error adding like:', error);
    res.status(500).json(utils.createError('Server error'));
  }
})



router.post('/post/addviews', async (req, res) => {
  const { postId, userId } = req.body;
  try {
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json(utils.createError('Post not found.'));
    }
    if (post.postViews.includes(userId)) {
      return res.status(200).json(utils.createSuccess(post.postViews));
    }
    post.postViews.push(userId)
    await post.save();
    const postCount = post.postViews.length
    console.log(postCount)
    res.status(200).json(utils.createSuccess(postCount));
  } catch (error) {
    console.error('Error adding like:', error);
    res.status(500).json(utils.createError('Server error'));
  }
})


//get api
router.get('/reels/:categoriesId', async (req, res) => {
  try {
    const posts = await Post.find({ categories: req.params.categoriesId })
      .select('postTitle postContent postType postMedia postTag');
    return res.status(200).json(utils.createSuccess(posts));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
  }

})

//get api 
router.get('/reel/:id', async (req, res) => {
  try {
    const post = await Post.findOne({ _id: req.params.id })
      .select('postTitle postType postMedia postTag postLikes postComments postReplies');
    if (!post) {
      return res.status(404).json(utils.createError('Post not found.'));
    }
    return res.status(200).json(utils.createSuccess(post));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
  }
})

//get plans list
router.get('/plans', async (req, res) => {
  try {
    const plans = await Plan.find();
    return res.status(200).json(utils.createSuccess(plans));
  } catch (error) {
    console.error('Error fetching plans:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the plans.'));
  }
})


router.get('/news/featured', async (req, res) => {
  try {
    const featuredNews = await Post.find({ postType: 'news', postStatus: 'featured' })
      .select('postTitle postContent postMedia postTag postLikes postComments')
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json(utils.createSuccess(featuredNews));
  } catch (error) {
    console.error('Error fetching featured news:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the featured news.'));
  }
})

//get banners api
router.get('/banners', async (req, res) => {
  try {
    const banners = await Banner.find()
      .sort({ createdAt: -1 })
      .select('title bannerType description startDate endDate imageNavLink bannerImage bannerScreen bannerPosition bannerLocation bannerFor'); // Select only necessary fields

    if (!banners.length) {
      return res.status(200).json({
        status: 'success',
        message: 'No banners available.',
        data: [],
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Banners retrieved successfully.',
      data: banners,
    });
  } catch (error) {
    console.error('Error fetching banners:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while fetching banners.',
    });
  }
});



//api to get top 10 liked and most viewed post
router.get('/top-posts', async (req, res) => {
  try {
    console.log('Fetching top NEWS posts by views and likes...');

    // Fetch top 10 most viewed posts in 'NEWS' category
    const mostViewedPosts = await Post.find({ postCategory: 'NEWS' }) // Filter by NEWS category
      .sort({ 'postViews.length': -1 }) 
      .limit(10) // Get top 10 posts
      .select('postTitle postContent postViews postAuthor createdAt categories postType subscription')
      .populate('postAuthor', 'firstName lastName email') // Populate post author details
      .lean();

    // Add views count to each post
    mostViewedPosts.forEach(post => {
      post.viewsCount = post.postViews ? post.postViews.length : 0;
    });

    // Fetch top 10 most liked posts in 'NEWS' category
    const mostLikedPosts = await Post.find({ postCategory: 'NEWS' }) // Filter by NEWS category
      .sort({ 'postLikes.length': -1 }) 
      .limit(10) // Get top 10 posts
      .select('postTitle postContent postLikes postAuthor createdAt categories postType subscription')
      .populate('postAuthor', 'firstName lastName email') // Populate post author details
      .lean();

    // Add likes count to each post
    mostLikedPosts.forEach(post => {
      post.likesCount = post.postLikes ? post.postLikes.length : 0;
    });

    console.log('Top NEWS posts fetched successfully.');

    // Return the response with the top viewed and liked posts
    res.status(200).json({
      status: 'success',
      data: {
        mostViewedPosts,
        mostLikedPosts,
      },
    });
  } catch (error) {
    console.error('Error fetching top NEWS posts:', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred while fetching top NEWS posts.',
      error: error.message,
    });
  }
});


router.get('/get-businessList', async (req, res) => {
  try {
    const businesses = await Buisness.find();
    return res.status(200).json(utils.createSuccess(businesses));
  } catch (error) {
    console.error('Error fetching businesses:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching businesses.'));
  }
});


//count api for banner

router.post("/count", async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ message: "ID is required in the request body." });
    }

    // Find the banner with the matching id and increment the count by 1.
    const result = await Banner.findOneAndUpdate(
      { _id: id },
      { $inc: { count: 1 } },
      { new: true }
    );

    if (!result) {
      return res.status(404).json({ message: "Banner not found." });
    }

    res.json({ message: "Count incremented", totalCount: result.count });
  } catch (error) {
    console.error("Error incrementing count:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});



//this is new

router.get('/gallery', async (req, res) => {
  try {
    const galleryList = await Galary.find()
      .sort({ uploadedAt: -1 })
      .populate({
        path: 'comments',
        populate: [
          { path: 'userId', select: 'firstName lastName profileImage' },
          { path: 'replies.userId', select: 'firstName lastName profileImage' }, 
        ]
      })
      .lean();


    return res.status(200).json({
      status: 'success',
      data: galleryList
    });
  } catch (err) {
    console.error('Error fetching gallery list with comments:', err);
    return res.status(500).json({ message: 'Failed to fetch gallery list.' });
  }
});

router.get('/gallery-detail/:id', async (req, res) => {
  try {
    const imageId = req.params.id;

    const galleryImage = await Galary.findById(imageId);

    if (!galleryImage) {
      return res.status(404).json({
        status: 'error',
        message: 'Gallery image not found.'
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Gallery image fetched successfully.',
      data: galleryImage
    });
  } catch (error) {
    console.error('Error fetching gallery image by ID:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch gallery image.'
    });
  }
});





//this is new
router.post('/add-galaryComment', async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId, commentText } = req.body;
    
    const user = await User.findById(userId).select("_id firstName lastName profileImage");
    if (!user) {
      return res.status(400).json({ status: "error", message: "User not found" });
    } 

    const newComment = new Comment({
      postId,
      postType: 'Galary',
      userId,
      commentText
    });

    const post = await Galary.findById(postId);
    if (!post) {
      return res.status(400).json({ status: "error", message: "Post not found" });
    }

    await newComment.save();

    post.comments.push(newComment._id);
    await post.save();
    
    const taggedUsernames = commentText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];
    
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
              postId, 
              "Galary",
              "gallery",
              newComment.id
            );
          }
        }

    const populatedComment = await Comment.findById(newComment._id)
      .populate('userId', 'firstName lastName profileImage')
   

    return res.status(200).json({
      status: 'success',
      message: 'Comment added successfully',
      data: populatedComment
    }); 

  } catch (error) {
    console.error('Error adding comment:', error);
    return res.status(500).json({ message: 'Server error while adding comment.' });
  }
});



//edit galary's comment
router.put('/edit-galaryComment/:commentId', async (req, res) => {
  try {
    const userId = req.user.id;
    const { commentText } = req.body;
    const { commentId } = req.params;

    // Check if comment exists
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ status: "error", message: "Comment not found" });
    }

    // Only the user who created the comment can edit it
    if (comment.userId.toString() !== userId) {
      return res.status(403).json({ status: "error", message: "Unauthorized to edit this comment" });
    }

    // Update the comment text
    comment.commentText = commentText;
    await comment.save();

    // Re-populate user info if needed
    const updatedComment = await Comment.findById(commentId)
      .populate('userId', 'firstName lastName profileImage');

    return res.status(200).json({
      status: 'success',
      message: 'Comment updated successfully',
      data: updatedComment
    });

  } catch (error) {
    console.error('Error editing comment:', error);
    return res.status(500).json({ message: 'Server error while editing comment.' });
  }
});


//delete galary's comment
router.delete('/delete-galaryComment/:commentId', async (req, res) => {
  try {
    const userId = req.user.id;
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ status: 'error', message: 'Comment not found' });
    }

    // Ensure the logged-in user is the comment author
    if (comment.userId.toString() !== userId) {
      return res.status(403).json({ status: 'error', message: 'Unauthorized to delete this comment' });
    }

    // Remove comment ID from the corresponding Gallery document's comments array (optional)
    if (comment.postType === 'Galary') {
      await Galary.findByIdAndUpdate(comment.postId, {
        $pull: { comments: comment._id }
      });
    }

    // Delete the comment
    await Comment.findByIdAndDelete(commentId);

    return res.status(200).json({
      status: 'success',
      message: 'Comment deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting comment:', error);
    return res.status(500).json({ message: 'Server error while deleting comment.' });
  }
});


// //get all comments of perticular post
// router.get('/gallery/comments/:postId', async (req, res) => {
//   try {
//     const postId  = req.params.postId; 
//     console.log(`postId ${postId}`)

//     // Check if gallery post exists
//     const postExists = await Galary.findById(postId);
//     if (!postExists) {
//       return res.status(404).json({ status: "error", message: "Gallery post not found" });
//     }
 
//     // Fetch comments related to the post
//     const comments = await Comment.find({ postId, postType: 'Galary' })
//       .populate('userId', 'firstName lastName profileImage')
//       .populate('replies.userId', 'firstName lastName profileImage')  
//       .populate('taggedUsers', 'firstName lastName')
//       .sort({ createdAt: -1 });

//     return res.status(200).json({
//       status: 'success',
//       message: 'Comments fetched successfully',
//       data: comments
//     });

//   } catch (error) {
//     console.error('Error fetching comments:', error);
//     return res.status(500).json({ message: 'Server error while fetching comments.' });
//   }
// });


// router.get('/gallery/comments/:postId', async (req, res) => {
//   try {
//     const postId = req.params.postId;
//     console.log(`postId ${postId}`);

//     // Check if gallery post exists
//     const postExists = await Galary.findById(postId);
//     if (!postExists) {
//       return res.status(404).json({ status: "error", message: "Gallery post not found" });
//     }

//     // Fetch comments with user and reply user details including isAnonymous
//     let comments = await Comment.find({ postId, postType: 'Galary' })
//       .populate('userId', 'firstName lastName profileImage isAnonymous')
//       .populate('taggedUsers', 'firstName lastName')
//       .sort({ createdAt: -1 });

//     // Populate replies' userId manually and handle anonymizing
//     comments = await Promise.all(comments.map(async comment => {
//       const c = comment.toObject();

//       // Anonymize top-level commenter
//       c.userId = utils.anonymizeUser({ ...c.userId });

//       // Populate and anonymize replies (if any)
//       if (c.replies && c.replies.length > 0) {
//         const populatedReplies = await Promise.all(c.replies.map(async reply => {
//           const user = await User.findById(reply.userId).select('firstName lastName profileImage isAnonymous');
//           reply.userId = utils.anonymizeUser(user?.toObject() || {});
//           return reply;
//         }));
//         c.replies = populatedReplies;
//       }

//       return c;
//     }));

//     return res.status(200).json({
//       status: 'success',
//       message: 'Comments fetched successfully',
//       data: comments
//     });

//   } catch (error) {
//     console.error('Error fetching comments:', error);
//     return res.status(500).json({ message: 'Server error while fetching comments.' });
//   }
// });


router.get('/gallery/comments/:postId', async (req, res) => {
  try {
    const postId = req.params.postId;
    console.log(`postId ${postId}`);

    // Check if gallery post exists
    const postExists = await Galary.findById(postId);
    if (!postExists) {
      return res.status(404).json({ status: "error", message: "Gallery post not found" });
    }

    // Fetch comments with user and reply user details including isAnonymous
    let comments = await Comment.find({ postId, postType: 'Galary' })
      .populate('userId', 'firstName lastName profileImage isAnonymous')
      .populate('taggedUsers', 'firstName lastName')
      .sort({ createdAt: -1 });

    // Populate replies' userId manually and handle anonymizing
    comments = await Promise.all(comments.map(async comment => {
      const c = comment.toObject();

      // Anonymize top-level commenter
      c.userId = utils.anonymizeUser({ ...c.userId });

      // Populate and anonymize replies (if any)
      if (Array.isArray(c.replies) && c.replies.length > 0) {
        const populatedReplies = await Promise.all(c.replies.map(async reply => {
          const user = await User.findById(reply.userId).select('firstName lastName profileImage isAnonymous');
          reply.userId = utils.anonymizeUser(user?.toObject() || {});

          // Ensure reply.likes is an array of user ID strings
          if (Array.isArray(reply.likes)) {
            reply.likes = reply.likes
              .map(likeId => (typeof likeId === 'object' && likeId?._id ? likeId._id.toString() : likeId?.toString()))
              .filter(Boolean);
          } else {
            reply.likes = [];
          }

          return reply;
        }));
        c.replies = populatedReplies;
      }

      return c;
    }));

    return res.status(200).json({
      status: 'success',
      message: 'Comments fetched successfully',
      data: comments
    });

  } catch (error) {
    console.error('Error fetching comments:', error);
    return res.status(500).json({ message: 'Server error while fetching comments.' });
  }
});

 
//reply to galary's comment
router.post('/add-galaryReply', async (req, res) => {
  try {
    const userId = req.user.id;
    const { commentId, replyText } = req.body;
    
    const comment = await Comment.findById(commentId)
    .populate('userId', 'firstName lastName profileImage');
   
    if (!comment) {
      return res.status(400).json({ status: "error", message: "Comment not found" });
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
            "Galary",
            'gallery',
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
               "Galary",
               'gallery',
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
    console.error('Error adding reply:', error);
    return res.status(500).json({ message: 'Server error while adding reply.' });
  }
});


router.put('/edit-galaryReply', async (req, res) => {
  try {
    const userId = req.user.id;
    const { commentId, replyId, replyText } = req.body;

    const comment = await Comment.findById(commentId).populate('userId', 'firstName lastName profileImage');

    if (!comment) {
      return res.status(404).json({ status: "error", message: "Comment not found." });
    }
 
    // Find the reply
    const reply = comment.replies.id(replyId);
    if (!reply) {
      return res.status(404).json({ status: "error", message: "Reply not found." });
    }

    // Ensure the user editing is the owner of the reply
    if (reply.userId.toString() !== userId) {
      return res.status(403).json({ status: "error", message: "Unauthorized to edit this reply." });
    }

    // Update reply text
    reply.replyText = replyText;
    reply.createdAt = new Date(); // You can change this to an "updatedAt" field if needed

    await comment.save();

    return res.status(200).json({
      status: "success",
      message: "Reply updated successfully",
      data: {
        replyId: reply._id,
        commentId: comment._id,
        updatedReply: reply
      }
    });

  } catch (error) {
    console.error("Error editing reply:", error);
    return res.status(500).json({ message: "Server error while editing reply." });
  }
});


//delete reply
router.delete('/delete-reply-gallery/:commentId/:replyId', async (req, res) => {
  try {
       const { commentId, replyId } = req.params;

       if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
            return res.status(400).json({ status: "error", message: "Invalid commentId or replyId" });
       }

       const comment = await Comment.findById(commentId);
       if (!comment) {
            return res.status(404).json({ status: "error", message: "Comment not found" });
       }

       comment.replies.pull({ _id: replyId });
       await comment.save();
       await Notification.findOneAndDelete({commentId:replyId})
       return res.status(200).json({ status: "success", message: "Reply deleted successfully" });
  } catch (error) {
       console.error("Error deleting reply:", error);
       return res.status(500).json({ status: "error", message: "Internal Server Error", error: error.message });
  }
});


router.post('/add-galleryLike', async (req, res) => {
  try {
    const userId = req.user.id;
    let { postId, isLike } = req.body;
    console.log("isLike", isLike);
    if (isLike == 0) {
      isLike = false
    }else if(isLike == 1){
      isLike = true
    }

    if (typeof isLike !== "boolean") {
      return res.status(400).json({ status: "error", message: "isLike must be true or false" });
    }

    const post = await Galary.findById(postId);
    if (!post) {
      return res.status(404).json({ status: "error", message: "Gallery post not found" });
    }

    const update =
      isLike
        ? { $addToSet: { likes: userId }, $pull: { dislikes: userId } }
        : { $addToSet: { dislikes: userId }, $pull: { likes: userId } };

    await Galary.findByIdAndUpdate(postId, update);

    return res.status(200).json({
      status: "success",
      message: isLike ? "Like recorded" : "Dislike recorded",
    });

  } catch (error) {
    console.error('Error updating gallery like/dislike:', error);
    return res.status(500).json({ message: 'Server error while processing like/dislike.' });
  }
});



module.exports = router
