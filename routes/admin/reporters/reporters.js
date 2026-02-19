const express = require('express')
const router = express.Router()
const Admin = require('../../../models/admin/admin')
const Post = require('../../../models/post/post')
const multer = require('multer')
const { upload } = require('../../../services/multer')
const utils = require('../../../utils')
const Reporter = require('../../../models/Reporter/reporters')
const News = require('../../../models/post/post.js')



router.get('/all', async (req, res) => {
  try {
    const reporters = await Reporter.find({ deleted: false, isRegisterVerified: true });
    res.send(utils.createSuccess(reporters));
  } catch (error) {
    console.error(error);
    res.status(500).send(utils.createError('Internal Server Error'));
  }
});


router.post('/search', async (req, res) => {
  try {
    const { searchText } = req.body;

    if (!searchText) {
      return res.status(400).send(utils.createError('Search text is required'));
    }

    const reporters = await Reporter.find({
      $or: [
        { fullName: { $regex: searchText, $options: 'i' } },
        { email: { $regex: searchText, $options: 'i' } },
        { phone: { $regex: searchText, $options: 'i' } },
        { ssnNumber: { $regex: searchText, $options: 'i' } }
      ]
    });

    res.send(utils.createSuccess(reporters));
  } catch (error) {
    console.error(error);
    res.status(500).send(utils.createError('Internal Server Error'));
  }
});


router.post('/update-status', async (req, res) => {
  try {
    const { userId, status } = req.body;

    if (!userId || !status) {
      return res.status(400).send(utils.createError('User ID and status are required'));
    }

    const user = await Reporter.findById(userId);
    if (!user) {
      return res.status(404).send(utils.createError('User not found'));
    }

    user.status = status; // Status can be 'Approved' or 'Rejected'
    await user.save();
    await utils.sendNotification(


    )

    res.send(utils.createSuccess('Reporter Profile status updated successfully'));
  } catch (error) {
    console.error(error);
    res.status(500).send(utils.createError('Internal Server Error'));
  }
});


//delete api

router.delete('/delete/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;

    const user = await Reporter.findOneAndUpdate(
      {
        _id: userId
      },
      {
        $set: {
          deleted: true
        }
      },
      {
        new: true
      }
    );
    if (!user) {
      return res.status(404).send(utils.createError('User not found'));
    }

    //   await user.remove();
    res.send(utils.createSuccess('Reporter Profile deleted successfully'));
  } catch (error) {
    console.error(error);
    res.status(500).send(utils.createError('Internal Server Error'));
  }
});



router.get('/news-list', async (req, res) => {
  try {
    const news = await News.find({ addedByRole: "Reporter" })
      .populate({
        path: 'postCategory',
        select: '_id categoryName'
      })
    return res.status(200).json(utils.createSuccess(news));
  } catch (error) {
    return res.status(500).json(utils.createError(error.message));
  }
});

//re
router.patch('/reporter-status/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, postArea, postLocation, postPosition, reason } = req.body;

    console.log("Received request to update reporter:", { id, status, postArea, postLocation, postPosition, reason });

    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: "Invalid status. Allowed values: 'Pending', 'Approved', 'Rejected'." });
    }

    if (status === 'Rejected' && (!reason || reason.trim() === '')) {
      return res.status(400).json({ message: "Rejection reason is required when status is 'Rejected'." });
    }

    const news = await News.findById(id);
    if (!news) {
      return res.status(404).json({ message: 'News report not found.' });
    }

    news.status = status;
    if (status === 'Rejected') {
      news.rejectionReason = reason;
    } else {
      news.rejectionReason = null; // ✅ Clear reason if status changes
    }

    if (postArea) news.postArea = postArea;
    if (postLocation) news.location = postLocation;
    if (postPosition) news.position = postPosition;

    await news.save();

    await utils.sendNotification(


    )

    return res.status(200).json({
      status: "success",
      message: `News report ${status.toLowerCase()} successfully.`,
      data: news
    });
  } catch (error) {
    console.error('Error updating news report status:', error);
    return res.status(500).json({ message: 'An error occurred while updating the report status.' });
  }
});

//api to delete posts created by reporter
router.delete("/:id", async (req, res) => {
  try {
    const postId = req.params.id;

    // Find the post by ID
    const post = await News.findById(postId);
    if (!post) {
      return res.status(404).json(utils.createError("Post not found."));
    }

    // If there's an associated media file, delete it from S3
    if (post.postMedia) {
      try {
        // Extract the file key from the file URL using your S3_BUCKET_BASE_URL environment variable
        const fileKey = post.postMedia.split(`${process.env.S3_BUCKET_BASE_URL}/`)[1];
        await utils.deleteFileFromS3(fileKey);
      } catch (err) {
        console.error("Error deleting file from S3:", err);
        // Optionally, you can decide to proceed even if file deletion fails
      }
    }

    // Delete the post document from the database
    await News.findByIdAndDelete(postId);

    return res.status(200).json(utils.createSuccess("Post deleted successfully."));
  } catch (error) {
    console.error("Error deleting post:", error);
    return res.status(500).json(utils.createError(error.message || "An error occurred while deleting the post."));
  }
});


//advance search to find posts 

router.post("/search-posts", async (req, res) => {
  try {
    // Extract 'q' from the request body
    const { q } = req.body;

    if (!q || q.trim() === "") {
      return res.status(400).json({
        status: "error",
        message: "Search text is required"
      });
    }

    // Create a case-insensitive regex
    const searchRegex = new RegExp(q, "i");

    // Build the query using $or to search across multiple fields
    const query = {
      $or: [
        { postTitle: { $regex: searchRegex } },
      ],
    };

    // Find documents matching the query
    const results = await News.find(query)
      .sort({ createdAt: -1 })
      .populate({
        path: "postAuthor",
        select: "firstName lastName",
      });

    if (!results.length) {
      return res.status(200).json({
        status: "success",
        message: "No matching posts found.",
        data: [],
      });
    }

    return res.status(200).json({
      status: "success",
      data: results,
    });
  } catch (error) {
    console.error("Error in search:", error);
    return res.status(500).json({
      status: "error",
      message: "An error occurred while searching.",
      error: error.message,
    });
  }
});


module.exports = router;
