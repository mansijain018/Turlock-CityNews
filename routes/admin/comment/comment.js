const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const utils = require('../../../utils')
const Comment = require('../../../models/post/comment')
const Lostpet = require('../../../models/User/lostpet')
// ✅ Register all possible postType models
require('../../../models/post/post');          // for 'post'
require('../../../models/User/lostpet');       // for 'lostpet'
require('../../../models/admin/forum');    // for 'ForumPost'
require('../../../models/admin/galary');       // for 'Galary'


router.get('/get-comments', async (req, res) => {
  try {
    // Fetch all comments and populate post and user details
    const comments = await Comment.find()
      .populate('postId', 'postTitle postContent postType postThumbnail status subscription postMedia') 
      .populate('userId', '_id firstName lastName email profileImage') // Include user details (id, name, email)
      .sort({ createdAt: -1 });
    
   // Check for any comments where the associated post doesn't exist
    for (const comment of comments) {
      if (comment.postId === null) {
        await Comment.deleteOne({ _id: comment._id });
      }
    }

    if (!comments.length) {
      return res.status(200).json({
        status: 'success',
        message: 'No comments available.', 
        data: [],
      });
    }

    // Return the comments in the response
    return res.status(200).json({
      status: 'success',
      message: 'Comments retrieved successfully.',
      data: comments,
    });
  } catch (error) {
    console.error('Error fetching comments:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while fetching comments.',
    });
  }
});


router.get('/comments/:id', async (req, res) => {
  const commentId = req.params.id;

  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    return res.status(400).json({ status: 'error', message: 'Invalid comment ID' });
  }

  try {
    const comment = await Comment.findById(commentId);

    if (!comment) {
      return res.status(404).json({ status: 'error', message: 'Comment not found' });
    }

    // ✅ Defensive check to avoid unknown postType like "model"
    const validPostTypes = ['post', 'lostpet', 'ForumPost', 'Galary'];
    if (!validPostTypes.includes(comment.postType)) {
      return res.status(400).json({ status: 'error', message: `Invalid postType: ${comment.postType}` });
    }

    // ✅ Now populate safely
    await comment.populate('postId');

    return res.status(200).json({
      status: 'success',
      data: comment
    });
  } catch (error) {
    console.error('Error fetching comment:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Server error while fetching comment'
    });
  }
});


router.delete('/delete-comment/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log('Comment ID:', id);

    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid Comment ID.',
      });
    }

    const comment = await Comment.findById(id);
    console.log('Found Comment:', comment);
    if (!comment) {
      return res.status(404).json({
        status: 'error',
        message: 'Comment not found.',
      });
    }

    // Find associated post and remove reference
    const post = await Lostpet.findOne({ postComments: id });
    console.log('Associated Post:', post);
    if (post) {
      post.postComments = post.postComments.filter(
        (commentId) => commentId.toString() !== id
      );
      await post.save();
    }

    // Delete the comment
    const deletedComment = await Comment.findByIdAndDelete(id);
    console.log('Deleted Comment:', deletedComment);

    return res.status(200).json({
      status: 'success',
      message: 'Comment deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting comment:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while deleting the comment.',
    });
  }
});


// comment advance search

router.post('/comment-advanced-search', async (req, res) => {
  try {
    const { comment, userName, startDate, endDate } = req.body;

    const matchStage = {};

    // Match comments based on text and date range
    if (comment) {
      matchStage.commentText = { $regex: comment, $options: 'i' };
    }

    if (startDate && endDate) {
      matchStage.createdAt = { $gte: new Date(startDate), $lte: new Date(endDate) };
    } else if (startDate) {
      matchStage.createdAt = { $gte: new Date(startDate) };
    } else if (endDate) {
      matchStage.createdAt = { $lte: new Date(endDate) };
    }

    const pipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: 'posts', // Lookup posts collection
          localField: 'postId', // Match the postId field in the comments collection
          foreignField: '_id', // Match the _id field in the posts collection
          as: 'postDetails',
        },
      },
      { $unwind: { path: '$postDetails', preserveNullAndEmptyArrays: true } }, // Unwind post details
      {
        $lookup: {
          from: 'users', // Lookup users collection
          localField: 'userId', // Match the userId field in the comments collection
          foreignField: '_id', // Match the _id field in the users collection
          as: 'userDetails',
        },
      },
      { $unwind: { path: '$userDetails', preserveNullAndEmptyArrays: true } }, // Unwind user details
      {
        $project: {
          _id: 1,
          commentText: 1,
          createdAt: 1,
          updatedAt: 1,
          replies: 1,
          postId: {
            _id: '$postDetails._id',
            postTitle: '$postDetails.postTitle',
            postType: '$postDetails.postType',
            subscription: {
              $ifNull: ['$postDetails.subscription', 'undefined'],
            },
            postThumbnail: '$postDetails.postThumbnail',
            postContent: '$postDetails.postContent',
          },
          userId: {
            _id: '$userDetails._id',
            firstName: '$userDetails.firstName',
            lastName: '$userDetails.lastName',
            email: '$userDetails.email',
            profileImage: '$userDetails.profileImage', 
          },
        },
      },
    ];

    const results = await Comment.aggregate(pipeline);

    return res.status(200).json({
      status: 'success',
      message: 'Comments retrieved successfully.',
      data: results,
    });
  } catch (error) {
    console.error('Error performing advanced search:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while performing the search.',
    });
  }
});


router.patch('/delete-comment/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;

    if (!req.admin) {
      return res.status(403).json({ status: 'error', message: 'Unauthorized' });
    }

    const updated = await Comment.findByIdAndUpdate(
      commentId,
      { isDeleted: true, deletedBy: 'admin', commentText: 'Comment deleted by TNC' },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ status: 'error', message: 'Comment not found' });
    }

    return res.status(200).json({ status: 'success', message: 'Comment marked as deleted by TNC' });
  } catch (error) {
    console.error('Error soft-deleting comment:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to delete comment' });
  }
});



module.exports = router;

