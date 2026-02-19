const express = require('express')
const router = express.Router()
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../../models/User/user')
const utils = require('../../utils')
const jwt = require('jsonwebtoken')
const forumPost = require('../../models/admin/forum'); // Import schema
const Comment = require('../../models/post/comment')
const Notification = require('../../models/notification/notification');
const comment = require('../../models/post/comment');
const CommentReport = require('../../models/User/CommentReport');



// GET API to retrieve forum posts
// router.get('/get-forum', async (req, res) => {
//      try {
//           // Retrieve all forum posts from the database
//           const forumPosts = await forumPost.find();



//           if (!forumPosts.length) {
//                return res.status(404).json({ message: 'No forum posts found.' });
//           }

//           // Add categoryName: "FORUM" to each post
//           const formattedPosts = forumPosts.map(post => ({
//                ...post.toObject(), // Convert Mongoose document to plain object
//                categoryName: "FORUM"
//           }));

//           return res.status(200).json(utils.createSuccess(formattedPosts));
//      } catch (error) {
//           console.error('Error retrieving forum posts:', error);
//           return res.status(500).json({ message: 'Error retrieving forum posts.' });
//      }
// });

// router.get('/get-forum', async (req, res) => {
//      try {
//           // Fetch all forum posts
//           const forumPosts = await forumPost.find();

//           if (!forumPosts || forumPosts.length === 0) {
//                return res.status(404).json({ message: 'No forum posts found.' });
//           }


//           const forumPostIds = forumPosts.map(post => post._id);
//           const commentCounts = await Comment.aggregate([
//                {
//                     $match: {
//                          postType: 'ForumPost',
//                          postId: { $in: forumPostIds }
//                     }
//                },
//                {
//                     $group: {
//                          _id: '$postId',
//                          count: { $sum: 1 }
//                     }
//                }
//           ]);

//           // Convert comment counts into a lookup object
//           const commentCountMap = {};
//           commentCounts.forEach(({ _id, count }) => {
//                commentCountMap[_id.toString()] = count;
//           });

//           // Format response with categoryName and commentCount
//           const formattedPosts = forumPosts.map(post => ({
//                ...post.toObject(),
//                categoryName: "FORUM",
//                commentCount: commentCountMap[post._id.toString()] || 0, // Default to 0 if no comments found
//           }));

//           return res.status(200).json(utils.createSuccess(formattedPosts));
//      } catch (error) {
//           console.error('Error retrieving forum posts:', error);
//           return res.status(500).json({
//                message: 'Error retrieving forum posts.',
//                error: error.message, // Log actual error
//           });
//      }
// });


router.get('/get-forum', async (req, res) => {
     try {
          // Fetch all forum posts
          const forumPosts = await forumPost.find();

          // If no forum posts are found, return success with an empty array
          if (!forumPosts || forumPosts.length === 0) {
               return res.status(200).json(utils.createSuccess([]));
          }

          const forumPostIds = forumPosts.map(post => post._id);
          const commentCounts = await Comment.aggregate([
               {
                    $match: {
                         postType: 'ForumPost',
                         postId: { $in: forumPostIds }
                    }
               },
               {
                    $group: {
                         _id: '$postId',
                         count: { $sum: 1 }
                    }
               }
          ]);

          // Convert comment counts into a lookup object
          const commentCountMap = {};
          commentCounts.forEach(({ _id, count }) => {
               commentCountMap[_id.toString()] = count;
          });

          // Format response with categoryName and commentCount
          const formattedPosts = forumPosts.map(post => ({
               ...post.toObject(),
               categoryName: "FORUM",
               commentCount: commentCountMap[post._id.toString()] || 0, // Default to 0 if no comments found
          }));

          return res.status(200).json(utils.createSuccess(formattedPosts));
     } catch (error) {
          console.error('Error retrieving forum posts:', error);
          return res.status(500).json({
               message: 'Error retrieving forum posts.',
               error: error.message, // Log actual error
          });
     }
});

// GET API to fetch forum post by ID
router.get('/get-forum-details/:id', async (req, res) => {
     try {
          const { id } = req.params;
          console.log("I got call")

          //Find forum post by ID
          const post = await forumPost.findById(id)

          return res.status(200).json(utils.createSuccess(post));
     } catch (error) {
          console.error('Error fetching forum post:', error);
          return res.status(500).json({ message: 'Error fetching forum post.' });
     }
});

// router.post('/add-comment-forum', async (req, res) => {
//      const { postId, userId, commentText } = req.body;

//      try {
//           // Validate ObjectId format
//           if (!mongoose.Types.ObjectId.isValid(postId) || !mongoose.Types.ObjectId.isValid(userId)) {
//                return res.status(400).json({ status: "error", message: "Invalid postId or userId" });
//           }

//           // Check if post exists and populate addedBy details
//           const post = await forumPost.findById(postId)
//                .populate({
//                     path: 'addedBy',
//                     select: '_id firstName lastName playerId'
//                });

//           if (!post) {
//                return res.status(404).json({ status: "error", message: "Post not found" });
//           }

//           // Check if user exists
//           const user = await User.findById(userId).select("_id firstName lastName profileImage");
//           if (!user) {
//                return res.status(404).json({ status: "error", message: "User not found" });
//           }

//           // Create new comment
//           const newComment = new Comment({
//                postId,
//                userId,
//                commentText,
//                postType: 'ForumPost'
//           });
//           await newComment.save();

//           // 🛠️ Ensure postComments array exists
//           if (!Array.isArray(post.postComments)) {
//                post.postComments = [];
//           }

//           // Add comment to post
//           post.postComments.push(newComment._id);
//           await post.save();

//           // 📢 **Send Notification to Post Owner**
//           const postOwner = post.addedBy;
//           if (postOwner && postOwner.playerId) {
//                const notificationMessage = `${user.firstName} ${user.lastName} commented on your forum post.`;

//                await utils.sendNotification(
//                     userId, // Sender (Commenter)
//                     "User", // Sender Type
//                     postOwner._id, // Receiver (Post Owner)
//                     "User", // Receiver Type (assuming post owner is a User)
//                     postOwner.playerId, // ✅ Player ID of the Post Owner
//                     "New_Comment", // Notification Type
//                     "New Comment on Your Forum Post", // Notification Title
//                     notificationMessage // Notification Message
//                );
//           }

//           // Populate user details
//           const populatedComment = await Comment.findById(newComment._id)
//                .populate('userId', 'profileImage _id email firstName lastName');

//           return res.status(200).json({ status: "success", comment: populatedComment });
//      } catch (error) {
//           console.error('Error adding comment:', error);
//           return res.status(500).json({ status: "error", message: error.message || "Internal Server Error" });
//      }
// });


// Add comment to post
// router.post('/add-comment-forum', async (req, res) => {
//      const { postId, userId, commentText, commentFor } = req.body;

//      try {
//           // Validate ObjectId format
//           if (!mongoose.Types.ObjectId.isValid(postId) || !mongoose.Types.ObjectId.isValid(userId)) {
//                return res.status(400).json({ status: "error", message: "Invalid postId or userId" });
//           }

//           // Check if post exists
//           const post = await forumPost.findById(postId);
//           if (!post) {
//                return res.status(404).json({ status: "error", message: "Post not found" });
//           }

//           // Check if user exists
//           const user = await User.findById(userId);
//           if (!user) {
//                return res.status(404).json({ status: "error", message: "User not found" });

//           }

//           // Create new comment
//           const newComment = new Comment({
//                postId,
//                userId,
//                commentText,
//                postType: 'ForumPost',        
//           });
//           await newComment.save();

//           // 🛠️ Ensure postComments array exists
//           if (!Array.isArray(post.postComments)) {
//                post.postComments = [];
//           }

//           // Add comment to post
//           post.postComments.push(newComment._id);
//           await post.save();

//           const taggedUsernames = commentText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];

//           console.log(taggedUsernames)
//           const taggedUsers = await User.find({ username: { $in: taggedUsernames } }).select("_id playerId");

//            //send -notification to taged user
//           for (const taggedUser of taggedUsers) {
//            if (taggedUser.playerId) {
//             await utils.sendNotification(
//              userId,
//              "User",
//              taggedUser._id,
//              "User",
//              [taggedUser.playerId],
//              "Mention_Tag",
//              "You were mentioned in a comment",
//              `${user.firstName} mentioned you in a comment.`,
//              postId,
//              "ForumPost",
//              commentFor,
//              newComment._id             
//              );
//             }
//           }
//           // Populate user details
//           const populatedComment = await Comment.findById(newComment._id)
//                .populate('userId', 'profileImage _id email firstName lastName');

//           res.status(200).json({ status: "success", comment: populatedComment });
//      } catch (error) {
//           console.error('Error adding comment:', error);
//           res.status(500).json({ status: "error", message: error.message || "Internal Server Error" });
//      }
// });

router.post('/add-comment-forum', async (req, res) => {
     const { postId, userId, commentText, commentFor } = req.body;

     try {
          if (!mongoose.Types.ObjectId.isValid(postId) || !mongoose.Types.ObjectId.isValid(userId)) {
               return res.status(400).json({ status: "error", message: "Invalid postId or userId" });
          }

          const post = await forumPost.findById(postId);
          if (!post) {
               return res.status(404).json({ status: "error", message: "Post not found" });
          }

          const user = await User.findById(userId);
          if (!user) {
               return res.status(404).json({ status: "error", message: "User not found" });
          }

          // ✅ Create comment
          const newComment = new Comment({
               postId,
               userId,
               commentText,
               postType: 'ForumPost',
          });
          await newComment.save();

          if (!Array.isArray(post.postComments)) {
               post.postComments = [];
          }

          post.postComments.push(newComment._id);
          await post.save();

          // ✅ Handle tagged users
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
                         "ForumPost",
                         commentFor,
                         newComment._id
                    );
               }
          }

          // ✅ Populate user and mask if anonymous
          const populatedComment = await Comment.findById(newComment._id)
               .populate('userId', 'profileImage _id email firstName lastName isAnonymous');

          const commentObj = populatedComment.toObject();
          commentObj.userId = utils.anonymizeUser(commentObj.userId);

          res.status(200).json({ status: "success", comment: commentObj });
     } catch (error) {
          console.error('Error adding comment:', error);
          res.status(500).json({ status: "error", message: error.message || "Internal Server Error" });
     }
});




//edit comment
router.put('/edit-comment/:commentId', async (req, res) => {
     try {
          const { commentId } = req.params;
          const { commentText } = req.body;

          // Validate commentId format
          if (!mongoose.Types.ObjectId.isValid(commentId)) {
               return res.status(400).json({ status: "error", message: "Invalid commentId" });
          }

          // Find the comment to be edited
          const comment = await Comment.findById(commentId);
          if (!comment) {
               return res.status(404).json({ status: "error", message: "Comment not found" });
          }

          // Update the comment text
          comment.commentText = commentText;
          await comment.save();

          // Populate user details for response
          const populatedComment = await Comment.findById(comment._id)
               .populate('userId', 'profileImage _id email firstName lastName');

          return res.status(200).json({ status: "success", comment: populatedComment });
     } catch (error) {
          console.error('Error editing comment:', error);
          return res.status(500).json({ status: "error", message: error.message || "Internal Server Error" });
     }
});

//delete Comment
router.delete('/delete-comment/:commentId', async (req, res) => {
     try {
          const { commentId } = req.params;

          // Validate commentId format
          if (!mongoose.Types.ObjectId.isValid(commentId)) {
               return res.status(400).json({ status: "error", message: "Invalid commentId" });
          }

          // Find the comment to be deleted
          const comment = await Comment.findById(commentId);
          if (!comment) {
               return res.status(404).json({ status: "error", message: "Comment not found" });
          }

          if (comment.postType === 'ForumPost') {
               await forumPost.updateOne(
                    { _id: comment.postId },
                    { $pull: { postComments: comment._id } }
               );
          }
          const replyIds = comment.replies.map(reply => reply._id);
          // Delete the comment from the database
          await comment.deleteOne();

          await Notification.deleteMany({
               $or: [
                    { commentId },
                    { commentId: { $in: replyIds } }
               ]
          });


          return res.status(200).json({ status: "success", message: "Comment deleted successfully" });
     } catch (error) {
          console.error('Error deleting comment:', error);
          return res.status(500).json({ status: "error", message: error.message || "Internal Server Error" });
     }
});


// router.get('/get-comments-forum/:postId', async (req, res) => {
//      const { postId } = req.params;

//      try {
//           // Validate postId format
//           if (!mongoose.Types.ObjectId.isValid(postId)) {
//                return res.status(400).json({ status: "error", message: "Invalid postId" });
//           }

//           // Check if the post exists
//           const post = await forumPost.findById(postId);
//           if (!post) {
//                return res.status(404).json({ status: "error", message: "Post not found" });
//           }

//           // Get comments related to the post
//           const comments = await Comment.find({ postId })
//                .populate('userId', 'profileImage _id firstName lastName') // Populate user details
//                .sort({ createdAt: -1 }); // Sort by newest first

//           res.status(200).json({ status: "success", comments });
//      } catch (error) {
//           console.error('Error fetching comments:', error);
//           res.status(500).json({ status: "error", message: error.message || "Internal Server Error" });
//      }
// });


// router.get('/get-comments-forum/:postId', async (req, res) => {
//      const { postId } = req.params;

//      try {
//           if (!mongoose.Types.ObjectId.isValid(postId)) {
//                return res.status(400).json({ status: "error", message: "Invalid postId" });
//           }

//           const post = await forumPost.findById(postId);
//           if (!post) {
//                return res.status(404).json({ status: "error", message: "Post not found" });
//           }

//           const comments = await Comment.find({ postId, parentComment: null }) // Fetch only top-level comments
//                .populate('userId', 'profileImage _id firstName lastName')
//                .populate({
//                     path: 'replies',
//                     populate: {
//                          path: 'userId',
//                          select: 'profileImage _id firstName lastName'
//                     },
//                     options: { sort: { createdAt: -1 } } // Sort replies newest first
//                })
//                .sort({ createdAt: -1 });

//           res.status(200).json({ status: "success", comments });
//      } catch (error) {
//           console.error('Error fetching comments:', error);
//           res.status(500).json({ status: "error", message: "Internal Server Error" });
//      }
// });

// router.get('/get-comments-forum/:postId', async (req, res) => {
//      const { postId } = req.params;

//      try {
//           if (!mongoose.Types.ObjectId.isValid(postId)) {
//                return res.status(400).json({ status: "error", message: "Invalid postId" });
//           }

//           const post = await forumPost.findById(postId);
//           if (!post) {
//                return res.status(404).json({ status: "error", message: "Post not found" });
//           }

//           let comments = await Comment.find({ postId, parentComment: null })
//                .populate('userId', 'profileImage _id firstName lastName email isAnonymous')
//                .populate({
//                     path: 'replies',
//                     populate: {
//                          path: 'userId',
//                          select: 'profileImage _id firstName lastName email isAnonymous'
//                     },
//                     options: { sort: { createdAt: -1 } }
//                })
//                .sort({ createdAt: -1 });

//           // Convert and mask anonymous user data
//           comments = comments.map(comment => {
//                const c = typeof comment.toObject === 'function' ? comment.toObject() : comment;

//                // Mask main comment's user
//                c.userId = utils.anonymizeUser(c.userId);

//                // Mask each reply's user
//                c.replies = c.replies.map(reply => {
//                     const r = typeof reply.toObject === 'function' ? reply.toObject() : reply;
//                     r.userId = utils.anonymizeUser(r.userId);
//                     return r;
//                });

//                return c;
//           });

//           res.status(200).json({ status: "success", comments });
//      } catch (error) {
//           console.error('Error fetching comments:', error);
//           res.status(500).json({ status: "error", message: "Internal Server Error" });
//      }
// });


// router.get('/get-comments-forum/:postId', async (req, res) => {
//      const { postId } = req.params;

//      try {
//           if (!mongoose.Types.ObjectId.isValid(postId)) {
//                return res.status(400).json({ status: "error", message: "Invalid postId" });
//           }

//           const post = await forumPost.findById(postId);
//           if (!post) {
//                return res.status(404).json({ status: "error", message: "Post not found" });
//           }

//           let comments = await Comment.find({ postId, parentComment: null })
//                .populate('userId', 'profileImage _id firstName lastName email isAnonymous')
//                .populate({
//                     path: 'replies',
//                     populate: [
//                          {
//                               path: 'userId',
//                               select: 'profileImage _id firstName lastName email isAnonymous'
//                          },
//                          {
//                               path: 'likes',
//                               select: '_id'
//                          }
//                     ],
//                     options: { sort: { createdAt: -1 } }
//                })
//                .sort({ createdAt: -1 });

//           comments = comments.map(comment => {
//                const c = typeof comment.toObject === 'function' ? comment.toObject() : comment;

//                // Mask main comment's user
//                c.userId = utils.anonymizeUser(c.userId);

//                // Normalize replies
//                c.replies = c.replies.map(reply => {
//                     const r = typeof reply.toObject === 'function' ? reply.toObject() : reply;

//                     // Add this: make sure `likes` exists and is a clean array of strings
//                     if (Array.isArray(r.likes)) {
//                          r.likes = r.likes.map(likeId => (typeof likeId === 'object' && likeId._id ? likeId._id.toString() : likeId?.toString())).filter(Boolean);
//                     } else {
//                          r.likes = [];
//                     }

//                     // Mask reply user
//                     r.userId = utils.anonymizeUser(r.userId);

//                     return r;
//                });

//                return c;
//                   });
        
//           res.status(200).json({ status: "success", comments });
//      } catch (error) {
//           console.error('Error fetching comments:', error);
//           res.status(500).json({ status: "error", message: "Internal Server Error" });
//      }
// });
   
router.get('/get-comments-forum/:postId', async (req, res) => {
     const { postId } = req.params;
     const userId = req.user?._id;
     console.log("User ID from token:", req.user?._id);


     try {
          if (!mongoose.Types.ObjectId.isValid(postId)) {
               return res.status(400).json({ status: "error", message: "Invalid postId" });
          }

          const post = await forumPost.findById(postId);
          if (!post) {
               return res.status(404).json({ status: "error", message: "Post not found" });
          }

          let comments = await Comment.find({
               postId,
               parentComment: null,
               hiddenForUsers: { $ne: userId } // Hide comments reported by this user
          })
               .populate('userId', 'profileImage _id firstName lastName email isAnonymous')
               .populate({
                    path: 'replies',
                    populate: [
                         {
                              path: 'userId',
                              select: 'profileImage _id firstName lastName email isAnonymous'
                         },
                         {
                              path: 'likes',
                              select: '_id'
                         }
                    ],
                    options: { sort: { createdAt: -1 } }
               })
               .sort({ createdAt: -1 });

          // 🔥 Filter replies manually to hide any reply also hidden for this user
          comments = comments.map(comment => {
               const c = typeof comment.toObject === 'function' ? comment.toObject() : comment;

               c.userId = utils.anonymizeUser(c.userId);

               c.replies = (c.replies || []).filter(reply => {
                    return !(reply.hiddenForUsers || []).some(uid => uid.toString() === userId.toString());
               }).map(reply => {
                    const r = typeof reply.toObject === 'function' ? reply.toObject() : reply;

                    r.likes = Array.isArray(r.likes)
                         ? r.likes.map(like => like?._id?.toString() || like?.toString())
                         : [];

                    r.userId = utils.anonymizeUser(r.userId);
                    return r;
               });

               return c;
          });

          return res.status(200).json({ status: "success", comments });

     } catch (error) {
          console.error("Error fetching comments:", error);
          return res.status(500).json({ status: "error", message: "Internal Server Error" });
     }
});
   
   
   
   



//add reply
// router.post('/add-reply-forum', async (req, res) => {
//      const { commentId, userId, replyText } = req.body;

//      if (!replyText || replyText.trim() === "") {
//           return res.status(400).json({ status: "error", message: "Reply text is required." });
//      }

//      try {
//           // Validate ObjectId format
//           if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(userId)) {
//                return res.status(400).json({ status: "error", message: "Invalid commentId or userId" });
//           }

//           // Check if comment exists
//           const comment = await Comment.findById(commentId);
//           if (!comment) {
//                return res.status(404).json({ status: "error", message: "Comment not found" });
//           }

//           // Check if user exists
//           const user = await User.findById(userId);
//           if (!user) {
//                return res.status(404).json({ status: "error", message: "User not found" });
//           }

//           // Create a new reply
//           const newReply = new Comment({
//                postId: comment.postId,
//                userId: userId,
//                commentText: replyText,
//           });

//           await newReply.save();

//           // Ensure replies array exists
//           if (!Array.isArray(comment.replies)) {
//                comment.replies = [];
//           }

//           // Add reply to comment
//           comment.replies.push(newReply._id);
//           await comment.save();

//           // Populate user details in the reply
//           const populatedReply = await Comment.findById(newReply._id)
//                .populate('userId', 'profileImage _id firstName lastName');

//           res.status(201).json({ status: "success", reply: populatedReply });
//      } catch (error) {
//           console.error('Error adding reply:', error);
//           res.status(500).json({ status: "error", message: "Internal Server Error" });
//      }
// });

router.post("/add-reply-forum", async (req, res) => {
     const { commentId, userId, replyText, commentFor } = req.body;

     if (!replyText || replyText.trim() === "") {
          return res.status(400).json({ status: "error", message: "Reply text is required." });
     }

     try {
          if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(userId)) {
               return res.status(400).json({ status: "error", message: "Invalid commentId or userId" });
          }


          const comment = await Comment.findById(commentId).populate({
               path: "userId",
               select: "_id firstName lastName playerId",
          });

          if (!comment) {
               return res.status(404).json({ status: "error", message: "Comment not found" });
          }

          const user = await User.findById(userId);
          if (!user) {
               return res.status(404).json({ status: "error", message: "User not found" });
          }


          const reply = {
               userId,
               replyText,
          };

          comment.replies.push(reply);
          await comment.save();

          await comment.populate({
               path: "replies.userId",
               select: "firstName lastName email profileImage",
          });

          // Get the latest reply ID
          const latestReply = comment.replies[comment.replies.length - 1];

          // **Send Notification to Comment Owner**
          if (comment.userId.playerId) {
               console.log("Sending notification...");

               const playerIds = Array.isArray(comment.userId.playerId)
                    ? comment.userId.playerId
                    : [comment.userId.playerId]; // Ensure it's an array
               const custom_Message = `${user.firstName} replied to your comment: "${replyText}"`;

               await utils.sendNotification(
                    userId,
                    "User",
                    comment.userId._id,
                    "User",
                    playerIds,
                    "New_Reply",
                    "New Reply on Your Comment",
                    custom_Message,
                    comment.postId,
                    "ForumPost",
                    commentFor,
                    latestReply._id
               );
          } else {
               console.log("User does not have a OneSignal player ID. Notification not sent.");
          }

          // **Handle Tagged Users in Reply**
          const taggedUsernames = replyText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];
          console.log(taggedUsernames);

          const taggedUsers = await User.find({ username: { $in: taggedUsernames } }).select("_id playerId");

          // **Send Notification to Tagged Users**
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
                         "ForumPost",
                         commentFor,
                         latestReply._id
                    );
               }
          }

          res.status(200).json({
               status: "success",
               reply: latestReply,
          });
     } catch (error) {
          console.error("Error adding reply:", error);
          res.status(500).json({ status: "error", message: "Internal Server Error", error: error.message });
     }
});

//edit Reply 
router.put('/edit-reply-forum/:commentId/:replyId', async (req, res) => {
     try {
          const { commentId, replyId } = req.params;
          const { replyText } = req.body;

          // Validate required replyText
          if (!replyText || replyText.trim() === "") {
               return res.status(400).json({ status: "error", message: "Reply text is required." });
          }

          // Validate ObjectId formats
          if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
               return res.status(400).json({ status: "error", message: "Invalid commentId or replyId" });
          }

          // Find the comment document
          const comment = await Comment.findById(commentId);
          if (!comment) {
               return res.status(404).json({ status: "error", message: "Comment not found" });
          }

          // Find the specific reply subdocument by its _id
          const reply = comment.replies.id(replyId);
          if (!reply) {
               return res.status(404).json({ status: "error", message: "Reply not found" });
          }

          // Update the replyText
          reply.replyText = replyText;
          await comment.save();

          return res.status(200).json({ status: "success", message: "Reply updated successfully", reply });
     } catch (error) {
          console.error("Error editing reply:", error);
          return res.status(500).json({ status: "error", message: "Internal Server Error", error: error.message });
     }
});

//delete reply
router.delete('/delete-reply-forum/:commentId/:replyId', async (req, res) => {
     try {
          const { commentId, replyId } = req.params;

          // Validate ObjectId formats
          if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
               return res.status(400).json({ status: "error", message: "Invalid commentId or replyId" });
          }

          // Find the comment document
          const comment = await Comment.findById(commentId);
          if (!comment) {
               return res.status(404).json({ status: "error", message: "Comment not found" });
          }

          // Remove the reply from the replies array using pull()
          comment.replies.pull({ _id: replyId });
          await comment.save();
          await Notification.findOneAndDelete({ commentId: replyId })
          return res.status(200).json({ status: "success", message: "Reply deleted successfully" });
     } catch (error) {
          console.error("Error deleting reply:", error);
          return res.status(500).json({ status: "error", message: "Internal Server Error", error: error.message });
     }
});



//reply of reply

router.post('/reply-to-reply', async (req, res) => {
     const { parentCommentId, userId, replyText } = req.body;

     if (!replyText || replyText.trim() === "") {
          return res.status(400).json({ status: "error", message: "Reply text is required." });
     }

     try {
          // Validate ObjectId format
          if (!mongoose.Types.ObjectId.isValid(parentCommentId) || !mongoose.Types.ObjectId.isValid(userId)) {
               return res.status(400).json({ status: "error", message: "Invalid parentCommentId or userId" });
          }

          // Check if the parent comment exists
          const parentComment = await Comment.findById(parentCommentId);
          if (!parentComment) {
               return res.status(404).json({ status: "error", message: "Parent comment not found" });
          }

          // Check if user exists
          const user = await User.findById(userId);
          if (!user) {
               return res.status(404).json({ status: "error", message: "User not found" });
          }

          // Create a new reply
          const newReply = new Comment({
               postId: parentComment.postId,
               userId: userId,
               commentText: replyText,
               parentComment: parentCommentId
          });

          await newReply.save();

          // Ensure replies array exists
          if (!Array.isArray(parentComment.replies)) {
               parentComment.replies = [];
          }

          // Add reply to parent comment's replies array
          parentComment.replies.push(newReply._id);
          await parentComment.save();


          const taggedUsernames = replyText.match(/@([a-zA-Z0-9._]+)/g)?.map(name => name.substring(1)) || [];

          console.log(taggedUsernames)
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
                         `${user.firstName} mentioned you in a comment.`
                    );
               }
          }

          // Populate user details in the reply
          const populatedReply = await Comment.findById(newReply._id)
               .populate('userId', 'profileImage _id firstName lastName');

          res.status(201).json({ status: "success", reply: populatedReply });
     } catch (error) {
          console.error('Error adding nested reply:', error);
          res.status(500).json({ status: "error", message: "Internal Server Error" });
     }
});

// POST /user/forum/toggle-like-comment
router.post('/toggle-like-comment', async (req, res) => {
     const { commentId } = req.body;
     const userId = req.user?._id;

     try {
          if (!mongoose.Types.ObjectId.isValid(commentId)) {
               return res.status(400).json({ status: 'error', message: 'Invalid commentId' });
          }

          const comment = await Comment.findById(commentId);
          if (!comment) {
               return res.status(404).json({ status: 'error', message: 'Comment not found' });
          }
 
          
          const index = comment.likes.indexOf(userId);

          let action;
          if (index === -1) {
               comment.likes.push(userId);
               action = 'liked';
          } else {
               comment.likes.splice(index, 1);
               action = 'unliked';
          }

          await comment.save();

     

          res.status(200).json({
               status: 'success',
               message: `Comment ${action} successfully`,
               totalLikes: comment.likes.length,
          
          });
     } catch (err) {
          console.error('Toggle like error:', err);
          res.status(500).json({ status: 'error', message: 'Internal Server Error' });
     }
});



router.post('/toggle-like-reply', async (req, res) => {
     const { commentId, replyId } = req.body;
     const userId = req.user?._id;

     if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
          return res.status(400).json({ status: 'error', message: 'Invalid commentId or replyId' });
     }

     try {
          const comment = await Comment.findById(commentId);
          if (!comment) {
               return res.status(404).json({ status: 'error', message: 'Comment not found' });
          }

          // Find the reply by its _id inside the embedded replies array
          const reply = comment.replies.id(replyId);
          if (!reply) {
               return res.status(404).json({ status: 'error', message: 'Reply not found inside comment' });
          }

          if (!reply.likes) {
               reply.likes = [];
          }

          const index = reply.likes.indexOf(userId);
          let action;
          if (index === -1) {
               reply.likes.push(userId);
               action = 'liked';
          } else {
               reply.likes.splice(index, 1);
               action = 'unliked';
          }

          await comment.save();

          comment.markModified('replies'); // 👈 Important

          return res.status(200).json({
               status: 'success',
               message: `Reply ${action} successfully`,
               totalLikes: reply.likes.length,
               likes: reply.likes
               
          });
     } catch (err) {
          console.error('Toggle like on reply error:', err);
          return res.status(500).json({ status: 'error', message: 'Internal Server Error' });
     }
});


module.exports = router;