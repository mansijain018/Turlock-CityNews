const express = require('express')
const router = express.Router()
const mongoose = require('mongoose');
const Admin = require('../../../models/admin/admin')
const Galary = require('../../../models/admin/galary')
const PostCategory = require('../../../models/post/cateogries')
const Post = require('../../../models/post/post')
const Plan = require('../../../models/admin/plans')
const Subscription = require('../../../models/admin/baseSubscription')
const Buisness = require('../../../models/admin/buisness')
const {upload,getCloudFrontUrl} = require('../../../services/multer')
const utils = require('../../../utils')
const MediaCategory = require('../../../models/post/mediaCateogries')
const MediaFiles = require('../../../models/post/mediafiles')
const Banner = require('../../../models/admin/banner')
const User = require('../../../models/User/user')


// Route for adding categories
router.post('/addcategories', (req, res) => {
  upload.single('uploadImage')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: 'Error uploading image.' });
    }

    try {
      const { categoryType, categoryName, categoryStatus } = req.body;
      console.log(req.body);

      const existingCategory = await PostCategory.findOne({ categoryName });
      if (existingCategory) {
        return res.status(400).json(utils.createError('Category already exists.'));
      }

      const filePath = req.file ? req.file.location : null;

      console.log(filePath);

      const newCategory = new PostCategory({
        categoryType,
        categoryName,
        categoryThumbnail: filePath,
        categoryStatus,
        categoryCreatedBy: req.admin._id
      })


      await newCategory.save();

      return res.status(200).json(utils.createSuccess(newCategory));
    } catch (error) {
      console.error('Error adding category:', error);
      return res.status(500).json(utils.createError(error));
    }
  });
});

// GET API: Fetch category by ID
router.get('/categories/:id', async (req, res) => {
  const { id } = req.params;

  try {

    const category = await PostCategory.findById(id);

    if (!category) {
      return res
        .status(404)
        .json({ message: 'Category not found.' });
    }

    return res.status(200).json(utils.createSuccess(category));
  } catch (error) {
    console.error('Error fetching category by ID:', error);
    return res
      .status(500)
      .json(utils.createError(error));
  }
});


router.get('/cateogries', async (req, res) => {
  try {
    const categories = await PostCategory.find();
    return res.status(200).json(utils.createSuccess(categories));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the categories.'));
  }
});



// Delete a category by ID
router.delete('/categories/delete/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const category = await PostCategory.findByIdAndDelete(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found.' });
    }
    return res.status(200).json(utils.createSuccess(category));
  } catch (error) {
    console.error('Error deleting category by ID:', error);
    return res.status(500).json(utils.createError('An error occurred while deleting the category.'));
  }
});

//Update category by  Id

router.put('/updatecategories/:id', (req, res) => {
  upload.single('uploadImage')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: 'Error uploading image.' });
    }

    try {
      const { id } = req.params; // Extract ID from URL
      const { categoryType, categoryName, categoryDescription, categoryStatus } = req.body;

      // Prepare updated fields
      const updateData = {};
      if (categoryType) updateData.categoryType = categoryType;
      if (categoryName) updateData.categoryName = categoryName;
      if (categoryDescription) updateData.categoryDescription = categoryDescription;
      if (categoryStatus) updateData.categoryStatus = categoryStatus;

      // Add image path if a file was uploaded
      if (req.file) {
        updateData.categoryThumbnail = req.file.location;
      }

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json(utils.createError('No fields provided to update.'));
      }

      const updatedCategory = await PostCategory.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!updatedCategory) {
        return res.status(404).json(utils.createError('Category not found.'));
      }

      return res.status(200).json(utils.createSuccess(updatedCategory));
    } catch (error) {
      console.error('Error updating category:', error);
      return res.status(500).json(utils.createError('Error updating category.'));
    }
  });
});

// router.post('/addpost', upload.fields([
//   { name: 'commonUpload', maxCount: 1 },
//   { name: 'uploadImage', maxCount: 1 }
// ]), async (req, res) => {
//   try {
//     const {
//       categories,
//       postTitle,
//       postType,
//       postCategory,
//       subscription,
//       postTag,
//       postContent,
//       link,
//       title,
//       position,
//       location,
//       postArea,
//       ImageCaption
//     } = req.body;

//     const categoriesData = await PostCategory.findById(categories);

//     const uploadedFile = req.files['commonUpload'] ? req.files['commonUpload'][0] : null;
//     const thumbnailFile = req.files['uploadImage'] ? req.files['uploadImage'][0] : null;

//     let filePath = null;
//     let fileType = null;

//     // ✅ Handle main file upload (commonUpload)
//     if (uploadedFile) {
//       fileType = uploadedFile.mimetype.split("/")[0];

//       // Generate CloudFront URL
//       filePath = getCloudFrontUrl(uploadedFile.key);

//       if (fileType !== "image" && fileType !== "video") {
//         return res.status(400).json(utils.createError('Unsupported file type for main upload.'));
//       }
//     } else {
//       return res.status(400).json(utils.createError('No main file uploaded.'));
//     }

//     // ✅ Handle thumbnail upload (uploadImage)
//     let thumbnailPath = null;
//     if (thumbnailFile) {
//       const thumbnailType = thumbnailFile.mimetype.split("/")[0];
//       if (thumbnailType !== "image") {
//         return res.status(400).json(utils.createError('Thumbnail file must be an image.'));
//       }
//       // Generate CloudFront URL for thumbnail
//       thumbnailPath = getCloudFrontUrl(thumbnailFile.key);
//     }

//     // ✅ Create the new post
//     const newPost = new Post({
//       categories,
//       postTitle,
//       postType,
//       postCategory,
//       subscription,
//       postTag,
//       postMedia: filePath,
//       postThumbnail: thumbnailPath || null, 
//       postContent,
//       location,
//       position,
//       postArea,
//       ImageCaption,

//       externalLink: {
//         title: title || null,
//         link: link || null
//       },
//       addedByRole: 'Admin',
//       status: 'Approved',
//       postAuthor: req.admin._id
//     });
//     const savedPost = await newPost.save();

//     // ✅ Ignore notifications for "Live" post type
//     if (postType === "Live") {
//       console.log("Skipping notifications for Live posts.");
//       return res.status(200).json(utils.createSuccess(savedPost));
//     }

//     const usersToNotify = await User.find()
//       .populate('newsNotificationPrefer')
//       .select('playerId newsNotificationPrefer');

//     console.log('Users with preferences:', JSON.stringify(usersToNotify, null, 2));

//     const filteredUsers = usersToNotify.filter(user => {
//       if (user.newsNotificationPrefer) {
//         const isMatched = user.newsNotificationPrefer[postType] === true;
//         console.log(`User ID: ${user._id}, Matched: ${isMatched}`);
//         return isMatched;
//       }
//       return false;
//     });

//     console.log('Filtered Users:', filteredUsers);

//     if (filteredUsers.length > 0) {
//       const playerIds = filteredUsers.map(user => user.playerId).filter(Boolean);
//       const receiverIds = filteredUsers.map(user => user._id);

//       if (playerIds.length > 0) {
//         const notificationTitle = `New ${postType} Post Available!`;
//         const notificationMessage = `Check out our latest ${postType}: ${postTitle}`;

//         await utils.sendNotification(
//        req.admin._id,
//           'Admin',
//           receiverIds,
//           'User',
//           playerIds,
//           "New_Post",
//           notificationTitle,
//           notificationMessage,
//           newPost._id,
//           "post",
//           "news"
//         );
//       }
//     }

//     return res.status(200).json(utils.createSuccess(savedPost));

//   } catch (error) {
//     console.error('Error adding post:', error);
//     return res.status(500).json(utils.createError('An error occurred while adding the post.'));
//   }
// });

router.post('/addpost', upload.fields([
  { name: 'commonUpload', maxCount: 5 },
  { name: 'uploadImage', maxCount: 1 }
]), async (req, res) => {
  try {
    const {
      categories,
      postTitle,
      postType,
      postCategory,
      subscription,
      postTag,
      postContent,
      link,
      title,
      position,
      location,
      postArea,
    } = req.body;

    // Normalize image captions
    let commonImageCaptions = req.body.commonImageCaptions || [];
    if (!Array.isArray(commonImageCaptions)) {
      commonImageCaptions = [commonImageCaptions];
    }

    const uploadedFiles = req.files['commonUpload'] || [];
    const thumbnailFile = req.files['uploadImage'] ? req.files['uploadImage'][0] : null;

    // if (uploadedFiles.length === 0) {
    //   return res.status(400).json(utils.createError('Please upload at least one image.'));
    // }

    if (uploadedFiles.length > 5) {
      return res.status(400).json(utils.createError('You can upload up to 5 images only.'));
    }

    while (commonImageCaptions.length < uploadedFiles.length) {
      commonImageCaptions.push(null);
    }

    // ✅ Process postMedia array with file + caption
    const postMedia = uploadedFiles.map((file, index) => {
      const type = file.mimetype.split("/")[0];
      if (type !== "image" && type !== "video") {
        throw new Error('Unsupported file type for post media.');
      }
      return {
        url: getCloudFrontUrl(file.key),
        type,
        caption: commonImageCaptions[index] || null
      };
    });

    // ✅ Process thumbnail
    let thumbnailPath = null;
    if (thumbnailFile) {
      const thumbnailType = thumbnailFile.mimetype.split("/")[0];
      if (thumbnailType !== "image") {
        return res.status(400).json(utils.createError('Thumbnail file must be an image.'));
      }
      thumbnailPath = getCloudFrontUrl(thumbnailFile.key);
    }

    // ✅ Create new post
    const newPost = new Post({
      categories,
      postTitle,
      postType,
      postCategory,
      subscription,
      postTag,
      postMedia, // <-- now an array of media with captions
      postThumbnail: thumbnailPath || null,
      postContent,
      location,
      position,
      postArea,
      externalLink: {
        title: title || null,
        link: link || null
      },
      addedByRole: 'Admin',
      status: 'Approved',
      postAuthor: req.admin._id
    });

    const savedPost = await newPost.save();

    // ✅ Notifications
    if (postType !== "Live") {
      const usersToNotify = await User.find()
        .populate('newsNotificationPrefer')
        .select('playerId newsNotificationPrefer');

      const filteredUsers = usersToNotify.filter(user => {
        return user.newsNotificationPrefer?.[postType] === true;
      });

      if (filteredUsers.length > 0) {
        const playerIds = filteredUsers.map(user => user.playerId).filter(Boolean);
        const receiverIds = filteredUsers.map(user => user._id);

        if (playerIds.length > 0) {
          await utils.sendNotification(
            req.admin._id,
            'Admin',
            receiverIds,
            'User',
            playerIds,
            "New_Post",
            `New ${postType} Post Available!`,
            `Check out our latest ${postType}: ${postTitle}`,
            newPost._id,
            "post",
            "news"
          );
        }
      }
    }

    return res.status(200).json(utils.createSuccess(savedPost));

  } catch (error) {
    console.error('Error adding post:', error);
    return res.status(500).json(utils.createError('An error occurred while adding the post.'));
  }
});



// router.put('/updatepost/:id', upload.fields([
//   { name: 'commonUpload', maxCount: 1 },
//   { name: 'uploadImage', maxCount: 1 }
// ]), async (req, res) => {
//   try {
//     const postId = req.params.id;
//     const {
//       categories,
//       postTitle,
//       postType,
//       postCategory,
//       subscription,
//       postTag,
//       postContent,
//       link,
//       title,
//       position,
//       location,
//       postArea,
//       ImageCaption
//     } = req.body;

//     // Find the post by ID
//     const existingPost = await Post.findById(postId);
//     if (!existingPost) {
//       return res.status(404).json({ message: 'Post not found.' });
//     }

//     const updateData = {};

//     // Handle main file upload (commonUpload)
//     const uploadedFile = req.files['commonUpload'] ? req.files['commonUpload'][0] : null;
//     if (uploadedFile) {
//       const fileType = uploadedFile.mimetype.split("/")[0];
//       let filePath;

//       if (fileType === "image" || fileType === "video") {
//         filePath = getCloudFrontUrl(uploadedFile.key); // Use CloudFront URL
//       } else {
//         return res.status(400).json({ message: 'Unsupported file type for main upload.' });
//       }

//       if (existingPost.postMedia) {
//         try {
//           const fileKey = existingPost.postMedia.split(`${process.env.CLOUDFRONT_BASE_URL}/`)[1];
//           await utils.deleteFileFromS3(fileKey); // Deleting old file from S3
//         } catch (err) {
//           console.error('Error deleting old file from S3:', err);
//         }
//       }

//       updateData.postMedia = filePath;
//     }

//     // Handle thumbnail upload (uploadImage)
//     const thumbnailFile = req.files['uploadImage'] ? req.files['uploadImage'][0] : null;
//     if (thumbnailFile) {
//       const thumbnailType = thumbnailFile.mimetype.split("/")[0];
//       if (thumbnailType !== "image") {
//         return res.status(400).json({ message: 'Thumbnail file must be an image.' });
//       }

//       const thumbnailPath = getCloudFrontUrl(thumbnailFile.key); 

//       if (existingPost.postThumbnail) {
//         try {
//           const fileKey = existingPost.postThumbnail.split(`${process.env.CLOUDFRONT_BASE_URL}/`)[1];
//           console.log(fileKey);
//           await utils.deleteFileFromS3(fileKey); // Deleting old thumbnail from S3
//         } catch (err) {
//           console.error('Error deleting old thumbnail from S3:', err);
//         }
//       }

//       updateData.postThumbnail = thumbnailPath;
//     }

//     // Update other post fields
//     if (categories) updateData.categories = categories;
//     if (postTitle) updateData.postTitle = postTitle;
//     if (postType) updateData.postType = postType;
//     if (postCategory) updateData.postCategory = postCategory;
//     if (subscription) updateData.subscription = subscription;
//     if (postTag) updateData.postTag = postTag;
//     if (postContent) updateData.postContent = postContent;
//     if (position) updateData.position = position;
//     if (location) updateData.location = location;
//     if (postArea) updateData.postArea = postArea;
//     if (ImageCaption) updateData.ImageCaption = ImageCaption;

//     if (title || link) {
//       updateData.externalLink = {
//         title: title || existingPost.externalLink?.title || null,
//         link: link || existingPost.externalLink?.link || null,
//       };
//     }

//     updateData.status = 'Approved';

//     const updatedPost = await Post.findOneAndUpdate(
//       { _id: postId },
//       { $set: updateData },
//       { new: true }
//     );

//     return res.status(200).json({
//       status: 'success',
//       message: 'Post updated successfully',
//       data: updatedPost,
//     });

//   } catch (error) {
//     console.error('Error updating post:', error);
//     return res.status(500).json({ message: 'An error occurred while updating the post.' });
//   }
// });

router.put('/updatepost/:id', upload.fields([
  { name: 'commonUpload', maxCount: 5 },
  { name: 'uploadImage', maxCount: 1 }
]), async (req, res) => {
  try {
    const postId = req.params.id;
    const {
      categories,
      postTitle,
      postType,
      postCategory,
      subscription,
      postTag,
      postContent,
      link,
      title,
      position,
      location,
      postArea,
    } = req.body;

    let commonImageCaptions = req.body.commonImageCaptions || [];
    if (!Array.isArray(commonImageCaptions)) {
      commonImageCaptions = [commonImageCaptions];
    }

    const uploadedFiles = req.files['commonUpload'] || [];
    const thumbnailFile = req.files['uploadImage'] ? req.files['uploadImage'][0] : null;

    const existingPost = await Post.findById(postId);
    if (!existingPost) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const updateData = {};

    // ✅ Always replace old media if new media uploaded
    if (uploadedFiles.length > 0) {
      const existingMedia = existingPost.postMedia || [];
    
      const totalImages = existingMedia.length + uploadedFiles.length;
      if (totalImages > 5) {
        return res.status(400).json({ message: 'You can upload up to 5 images total including existing ones.' });
      }
    
      // Normalize captions
      while (commonImageCaptions.length < uploadedFiles.length) {
        commonImageCaptions.push(null);
      }
    
      const newMedia = uploadedFiles.map((file, index) => {
        const type = file.mimetype.split("/")[0];
        return {
          url: getCloudFrontUrl(file.key),
          type,
          caption: commonImageCaptions[index] || null,
        };
      });
    
      updateData.postMedia = [...existingMedia, ...newMedia];
    }

    // ✅ Replace thumbnail if new one is sent
    if (thumbnailFile) {
      const thumbnailType = thumbnailFile.mimetype.split("/")[0];
      if (thumbnailType !== "image") {
        return res.status(400).json({ message: 'Thumbnail file must be an image.' });
      }
      updateData.postThumbnail = getCloudFrontUrl(thumbnailFile.key);
    }

    // ✅ Update other fields
    if (categories) updateData.categories = categories;
    if (postTitle) updateData.postTitle = postTitle;
    if (postType) updateData.postType = postType;
    if (postCategory) updateData.postCategory = postCategory;
    if (subscription) updateData.subscription = subscription;
    if (postTag) updateData.postTag = postTag;
    if (postContent) updateData.postContent = postContent;
    if (position) updateData.position = position;
    if (location) updateData.location = location;
    if (postArea) updateData.postArea = postArea;

    if (title || link) {
      updateData.externalLink = {
        title: title || existingPost.externalLink?.title || null,
        link: link || existingPost.externalLink?.link || null,
      };
    }

    updateData.status = 'Approved';

    const updatedPost = await Post.findByIdAndUpdate(
      postId,
      { $set: updateData },
      { new: true }
    );

    return res.status(200).json({
      status: 'success',
      message: 'Post updated successfully',
      data: updatedPost,
    });

  } catch (error) {
    console.error('Error updating post:', error);
    return res.status(500).json({ message: 'An error occurred while updating the post.' });
  }
});



// DELETE /deletepostimage/:postId/:imageId
router.delete('/deletepostimage/:postId/:imageId', async (req, res) => {
  try {
    const { postId, imageId } = req.params;

    // Fetch the post by ID
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    // Find the index of the image to delete
    const imageIndex = post.postMedia.findIndex(media => media._id.toString() === imageId);
    if (imageIndex === -1) {
      return res.status(404).json({ message: 'Image not found in post.' });
    }

    // Extract the file key from the image URL
    const fileUrl = post.postMedia[imageIndex].url;
    const fileKey = fileUrl.split(`${process.env.CLOUDFRONT_BASE_URL}/`)[1];

    // Delete the file from S3
    try {
      await utils.deleteFileFromS3(fileKey);
    } catch (err) {
      console.error('Error deleting file from S3:', err);
      // Proceed even if S3 deletion fails
    }

    // Remove the image from the postMedia array
    post.postMedia.splice(imageIndex, 1);
    await post.save();

    return res.status(200).json({status: 'success', message: 'Image deleted successfully.' });
  } catch (error) {
    console.error('Error deleting image:', error);
    return res.status(500).json({ message: 'An error occurred while deleting the image.' });
  }
});


router.get('/getpost', async (req, res) => {
  try {
    const posts = await Post.find({ postType: { $nin: ["REELS", "reels"] }, addedByRole: 'Admin' })
      .populate({
        path: 'categories',
        select: 'categoryName categoryType'
      })

    const data = posts.map(post => {
      const likes = post.postLikes.length;
      const comments = post.postComments.length;
      const views = post.postViews.length;
      return { ...post.toJSON(), likes, comments, views };
    });

    return res.status(200).json(utils.createSuccess(data));

  } catch (error) {
    console.error('Error fetching posts:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the posts.'));
  }
});

// Get by id

router.get('/getpost/:id', async (req, res) => {
  try {
    const { id } = req.params;


    if (!id) {
      return res.status(400).json({ message: 'Post ID is required.' });
    }

    // Fetch the post by ID
    const post = await Post.findById(id)
      .populate('categories', 'categoryType categoryName')
      .populate('postAuthor', 'name email');


    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    // Return the post data
    return res.status(200).json(utils.createSuccess(post));
  } catch (error) {
    console.error('Error fetching post by ID:', error);
    return res
      .status(500).json(utils.createError('An error occurred while fetching the posts.'));
  }
});


// get post on the basis of ID
router.get('/posts/category/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;


    if (!categoryId) {
      return res.status(400).json(utils.createError('Category ID is required.'));
    }
    const posts = await Post.find({ categories: categoryId })
      .sort({ createdAt: -1 }); // Sort by newest first

    // Check if posts exist
    if (!posts || posts.length === 0) {
      return res.status(200).json(utils.createSuccess([]));
    }

    // Return success response
    return res.status(200).json(utils.createSuccess(posts));
  } catch (error) {
    console.error('Error fetching posts by category:', error.message, error.stack);
    return res.status(500).json(utils.createError('An error occurred while fetching posts.'));
  }
});


router.delete('/deletepost/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: 'Post ID is required.' });
    }

    const deletedPost = await Post.findByIdAndDelete(id);

    if (!deletedPost) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    // ✅ Delete related notifications (cast ID explicitly)
    const deleteResult = await Notification.deleteMany({ postId: new mongoose.Types.ObjectId(id) });
    console.log(`${deleteResult.deletedCount} notifications deleted for post ${id}`);

    return res.status(200).json(utils.createSuccess('Post deleted successfully.'));
  } catch (error) {
    console.error('Error deleting post by ID:', error);
    return res.status(500).json(utils.createError('An error occurred while deleting the post.'));
  }
});


//baseSubs

router.post('/baseSubscription', async (req, res) => {
  try {
    const { planType, price, monthlyPrice, features, startDate, status } = req.body;

    console.log('Received body:', req.body);

    // Validate required fields
    if (!planType || !price || !features || !status) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const subscription = new Subscription({
      planType,
      price,
      monthlyPrice,
      features,
      startDate: startDate || new Date(),
      status
    });

    await subscription.save();

    res.status(201).json({
      status: 'success',
      message: 'Subscription created successfully',
      subscription
    });
  } catch (error) {
    console.error('Error creating subscription:', error.message);
    res.status(500).json({ error: 'Failed to create subscription' });
  }
});


router.delete('/deleteSubscription/:id', async (req, res) => {
  try {
    const { id } = req.params; // Extract subscription ID from URL params

    // Find and delete the subscription by ID
    const deletedSubscription = await Subscription.findByIdAndDelete(id);

    if (!deletedSubscription) {
      return res.status(404).json({
        status: 'error',
        message: 'Subscription not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Subscription deleted successfully',
      deletedSubscription,
    });
  } catch (error) {
    console.error('Error deleting subscription:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete subscription',
    });
  }
});

// api to get base Subs by id

router.get('/getbaseSubscription', async (req, res) => {
  try {

    const subscriptions = await Subscription.find();

    if (!subscriptions.length) {
      return res.status(404).json({ error: 'No subscriptions found' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Subscriptions retrieved successfully',
      subscriptions,
    });
  } catch (error) {
    console.error('Error fetching subscriptions:', error);
    res.status(500).json({ error: 'Failed to retrieve subscriptions' });
  }
});


// api to update Subs by id

router.put('/updateSubscription/:id', async (req, res) => {
  try {
    const { id } = req.params; // Extract subscription ID from URL params
    const { planType, price, monthlyPrice, features, startDate, status } = req.body;

    // Prepare the update data object, update only the fields provided in the request body
    const updateData = {};

    if (planType) updateData.planType = planType;
    if (price) updateData.price = price;
    if (monthlyPrice) updateData.monthlyPrice = monthlyPrice;
    if (features) updateData.features = features;
    if (startDate) updateData.startDate = new Date(startDate); // Ensure it's a date format
    if (status) updateData.status = status;

    // If no fields were provided to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'No fields to update provided.',
      });
    }

    // Find the subscription by ID and update only the fields that were provided
    const updatedSubscription = await Subscription.findByIdAndUpdate(id, updateData, {
      new: true, // Return the updated document
      runValidators: true, // Validate the updated fields
    });

    // If the subscription was not found
    if (!updatedSubscription) {
      return res.status(404).json({
        status: 'error',
        message: 'Subscription not found.',
      });
    }

    // Return the updated subscription data
    return res.status(200).json({
      status: 'success',
      message: 'Subscription updated successfully',
      subscription: updatedSubscription,
    });
  } catch (error) {
    console.error('Error updating subscription:', error.message);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update subscription',
    });
  }
});

router.post('/plans', async (req, res) => {
  try {
    // Destructure the required fields from the request body
    const {
      planName,
      description,
      price,
      duration,
      features,
      imageLimit,
      additionalFeatures,
      isFree,
      isRecurring
    } = req.body;

    const newPlan = new Plan({
      planName,
      description,
      price,
      duration,
      features,
      imageLimit,
      additionalFeatures: {
        listingContactForm: additionalFeatures?.listingContactForm || false,
        googleMapsSupport: additionalFeatures?.googleMapsSupport || false,
        ratingsSupport: additionalFeatures?.ratingsSupport || false,
        fileAttachment: additionalFeatures?.fileAttachment || false
      },
      isFree,
      isRecurring,
      createdBy: req.admin._id
    });

    const savedPlan = await newPlan.save();

    return res.status(201).json(utils.createSuccess(savedPlan));
  } catch (error) {
    console.error('Error adding plan:', error);
    return res.status(500).json(utils.createError('An error occurred while adding the plan.'));
  }
});


// Update an existing plan
router.put('/plans/:planId', async (req, res) => {
  try {
    const { planId } = req.params;
    const {
      planName,
      description,
      price,
      duration,
      features,
      imageLimit,
      additionalFeatures,
      isFree,
      isRecurring
    } = req.body;

    // Find the plan by planId
    const plan = await Plan.findById(planId);
    if (!plan) {
      return res.status(404).json(utils.createError('Plan not found.'));
    }

    // Update the plan with new values
    plan.planName = planName || plan.planName;
    plan.description = description || plan.description;
    plan.price = price || plan.price;
    plan.duration = duration || plan.duration;
    plan.features = features || plan.features;
    plan.imageLimit = imageLimit || plan.imageLimit;
    plan.additionalFeatures = {
      listingContactForm: additionalFeatures?.listingContactForm ?? plan.additionalFeatures.listingContactForm,
      googleMapsSupport: additionalFeatures?.googleMapsSupport ?? plan.additionalFeatures.googleMapsSupport,
      ratingsSupport: additionalFeatures?.ratingsSupport ?? plan.additionalFeatures.ratingsSupport,
      fileAttachment: additionalFeatures?.fileAttachment ?? plan.additionalFeatures.fileAttachment
    };
    plan.isFree = isFree ?? plan.isFree;
    plan.isRecurring = isRecurring ?? plan.isRecurring;
    plan.updatedAt = Date.now();  // Update the timestamp

    // Save the updated plan
    const updatedPlan = await plan.save();

    // Return success response
    return res.status(200).json(utils.createSuccess(updatedPlan));
  } catch (error) {
    console.error('Error updating plan:', error);
    return res.status(500).json(utils.createError('An error occurred while updating the plan.'));
  }
});


//get Planby id
router.get('/plans', async (req, res) => {
  try {
    const plans = await Plan.find();
    return res.status(200).json(utils.createSuccess(plans));
  } catch (error) {
    console.error('Error fetching plans:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the plans.'));
  }
})


router.get('/plan/:planId', async (req, res) => {
  try {

    const { planId } = req.params;

    const plan = await Plan.findById(planId);

    if (!plan) {
      return res.status(404).json(utils.createError('Plan not found.'));
    }
    // Return the plan details
    return res.status(200).json(utils.createSuccess(plan));
  } catch (error) {
    console.error('Error fetching plan:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the plan.'));
  }
});

//del planby id 
router.delete('/plansDel/:id', async (req, res) => {
  try {
    // Extract the plan ID from the request parameters
    const { id } = req.params;

    // Find the plan by ID and delete it
    const deletedPlan = await Plan.findByIdAndDelete(id);

    // If no plan is found with the given ID, return a 404 error
    if (!deletedPlan) {
      return res.status(404).json(utils.createError('Plan not found.'));
    }

    // Return a success response with the deleted plan
    return res.status(200).json(utils.createSuccess(deletedPlan));
  } catch (error) {
    console.error('Error deleting plan:', error);
    return res.status(500).json(utils.createError('An error occurred while deleting the plan.'));
  }
});

router.post('/buisness', async (req, res) => {
  try {
    const { businessName } = req.body;

    const newBusiness = new Buisness({
      businessName,
      businessCreatedBy: req.admin._id
    });

    const savedBusiness = await newBusiness.save();
    return res.status(201).json(utils.createSuccess(savedBusiness));
  } catch (error) {
    console.error('Error adding business:', error);
    return res.status(500).json(utils.createError('An error occurred while adding the business.'));
  }

})


router.post('/advanced-search', async (req, res) => {
  try {
    const { title, category, subscriptionType, startDate, endDate, categoriesId } = req.body;

    // Initialize the query object
    const query = {};

    // Apply the categoriesId filter if provided (e.g., for Reels)
    if (categoriesId) {
      query.categories = categoriesId; // Assuming 'categories' is the field for category IDs
    }

    // Apply title filter (case-insensitive search)
    if (title) {
      query.postTitle = { $regex: title, $options: 'i' };
    }

    // Apply category filter
    if (category) {
      query.postCategory = category; // Assuming 'postCategory' contains the type of the post
    }

    // Apply subscriptionType filter
    if (subscriptionType) {
      query.subscription = subscriptionType; // Match the subscription type
    }

    // Apply date range filter
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    console.log('Constructed Query:', query); // Log query for debugging

    // Fetch posts based on the query and populate categories
    const posts = await Post.find(query)
      .populate('categories', 'categoryName') // Populate categoryName field from categories
      .sort({ createdAt: -1 }); // Sort posts by newest first

    // Count the total number of matching posts
    const postCount = await Post.countDocuments(query);

    // Send the filtered posts and count as response
    return res.status(200).json({
      status: "success",
      success: true,
      data: {
        posts,
        postCount,
      },
    });
  } catch (error) {
    console.error('Error during advanced search:', error);
    return res.status(500).json({
      status: 500,
      error: 'An error occurred while performing the advanced search.',
    });
  }
});


router.post('/advanced-searchCategory', async (req, res) => {
  try {
    const { categoryName, categoryStatus, startDate, endDate } = req.body;

    // Initialize an empty query object
    const query = {};


    if (categoryName) {
      query.categoryName = { $regex: categoryName, $options: 'i' };
    }


    if (categoryStatus) {
      query.categoryStatus = categoryStatus; // Match the given status
    }

    // Apply `startDate` and `endDate` filter
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate), // Greater than or equal to start date
        $lte: new Date(endDate),   // Less than or equal to end date
      };
    }



    // Fetch categories based on the query
    const categories = await PostCategory.find(query).sort({ createdAt: -1 }); // Sort by newest first

    // Count the total number of matching categories
    const categoryCount = await PostCategory.countDocuments(query);

    // Send response
    return res.status(200).json({
      status: "success",
      success: true,
      data: {
        categories,
        categoryCount,

      },
    });



  } catch (error) {
    console.error('Error during advanced search:', error);
    return res.status(500).json({
      status: 500,
      error: 'An error occurred while performing the advanced search.',
    });
  }
});


// add media cateogries api 
router.post('/addMediaCategory', async (req, res) => {
  try {
    const { categoryName } = req.body;

    // one categories by a unique name 
    const existingCategory = await MediaCategory.findOne({ categoryName });
    if (existingCategory) {
      return res.status(400).json(utils.createError('Category with this name already exists.'));
    }

    const newMediaCategory = new MediaCategory({
      categoryName,
      categoryCreatedBy: req.admin._id
    });

    const savedMediaCategory = await newMediaCategory.save();
    return res.status(201).json(utils.createSuccess(savedMediaCategory));
  } catch (error) {
    console.error('Error adding media category:', error);
    return res.status(500).json(utils.createError('An error occurred while adding the media category.'));
  }
})

router.get('/getMediaCategory-list', async (req, res) => {
  try {
    const mediaCategories = await MediaCategory.find();
    return res.status(200).json(utils.createSuccess(mediaCategories));
  } catch (error) {
    console.error('Error fetching media categories:', error);
    return res.status(500).json(utils.createError('An error occurred while fetching the media categories.'));
  }
})

// add media files that is photos in their cateogries 
router.post('/addMediaFiles', upload.single('commonUpload'), async (req, res) => {
  try {
    const { mediaFileCategory } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    if (!mediaFileCategory) {
      return res.status(400).json({ error: 'Media file category is required.' });
    }

    const fileType = req.file.mimetype.split("/")[0];
    let filePath;

    // Determine the file path based on file type
    if (fileType === "image") {
      filePath = `uploads/uploadImage/${req.file.filename}`;
    } else if (fileType === "video") {
      filePath = `uploads/videos/${req.file.filename}`;
    } else {
      return res.status(400).json(utils.createError('Unsupported file type.'));
    }


    const newMediaFile = new MediaFiles({
      mediaFile: filePath,
      mediaFileCategory,
      mediaFileCreatedBy: req.admin._id, // Assuming req.admin._id is valid
    });

    // Save the media file to the database
    const savedMediaFile = await newMediaFile.save();
    return res.status(201).json(utils.createSuccess(savedMediaFile));
  } catch (error) {
    console.error('Error adding media file:', error);
    return res.status(500).json(utils.createError('An error occurred while adding the media file.'));
  }
});


// Get categories-based list of uploaded media
router.get('/getMediaFiles-list', async (req, res) => {
  try {

    const { mediaFileCategory } = req.query;

    if (!mediaFileCategory) {
      return res.status(400).json(utils.createError('mediaFileCategory is required.'));
    }

    const mediaFiles = await MediaFiles.find({ mediaFileCategory })
      .select('mediaFile createdAt');

    return res.status(200).json(utils.createSuccess(mediaFiles));
  } catch (error) {
    console.error('Error fetching media files:', error);
    return res
      .status(500)
      .json(utils.createError('An error occurred while fetching the media files.'));
  }
});


// POST Route
// router.post('/banners', upload.single('commonUpload'), async (req, res) => {
//   try {
//     const { title, bannerType, description, startDate, endDate, imageNavLink, bannerLocation, bannerPosition, bannerScreen } = req.body;

//     if (!title || !bannerType || !startDate || !endDate || !imageNavLink || !req.file) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'All fields are required, including the image.',
//       });
//     }
//     const filePath = req.file ? req.file.location : null;
//     const newBanner = new Banner({
//       title,
//       bannerType,
//       description,
//       startDate,
//       endDate,
//       imageNavLink,
//       bannerLocation,
//       bannerPosition,
//       bannerScreen,
//       bannerImage: filePath,
//     });

//     const savedBanner = await newBanner.save();

//     return res.status(200).json({
//       status: 'success',
//       message: 'Banner created successfully.',
//       data: savedBanner,
//     });
//   } catch (error) {
//     console.error('Error creating banner:', error);
//     return res.status(500).json({
//       status: 'error',
//       message: 'An error occurred while creating the banner.',
//     });
//   }
// });

// POST Route
router.post('/banners', upload.single('commonUpload'), async (req, res) => {
  try {
    const { title, bannerType, description, startDate, endDate, imageNavLink, bannerLocation, bannerPosition, bannerScreen, bannerFor } = req.body;

    // If all fields are present, process the image file path
    //const filePath = req.file ? req.file.location : null;

  
    let filePath = null;
    if (req.file) {
      filePath = getCloudFrontUrl(req.file.key); // Convert S3 key to CloudFront URL
    }

    // Create the banner object
    const newBanner = new Banner({
      title,
      bannerType,
      description,
      startDate,
      endDate,
      imageNavLink,
      bannerLocation,
      bannerPosition,
      bannerScreen,
      bannerImage: filePath,
      bannerFor
    });

    // Save the banner to the database
    const savedBanner = await newBanner.save();

    // Respond with success message
    return res.status(200).json({
      status: 'success',
      message: 'Banner created successfully.',
      data: savedBanner,
    });
  } catch (error) {
    console.error('Error creating banner:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while creating the banner.',
    });
  }
});

//Get banner list
router.get('/get-banners', async (req, res) => {
  try {

    const banners = await Banner.find()
      .sort({ createdAt: -1 })
      .select('title bannerType description startDate endDate imageNavLink bannerImage bannerLocation bannerPosition bannerScreen count bannerFor ');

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


//delete banner by id
router.delete('/delete-banner/:id', async (req, res) => {
  try {
    const bannerId = req.params.id;

    const deletedBanner = await Banner.findByIdAndDelete(bannerId);

    if (!deletedBanner) {
      return res.status(404).json({
        status: 'error',
        message: 'Banner not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Banner deleted successfully.',
      data: deletedBanner,
    });
  } catch (error) {
    console.error('Error deleting banner:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while deleting the banner.',
    });
  }
})

//update banner api
router.put('/update-banner/:id', upload.single('commonUpload'), async (req, res) => {
  try {
    const bannerId = req.params.id;
    const { title, bannerType, description, startDate, endDate, imageNavLink, bannerLocation, bannerPosition, bannerScreen, bannerFor } = req.body;
    const filePath = req.file ? req.file.location : null;
    const updatedBanner = await Banner.findByIdAndUpdate(
      bannerId,
      {
        title,
        bannerType,
        description,
        startDate,
        endDate,
        imageNavLink,
        bannerLocation,
        bannerPosition,
        bannerScreen,
        bannerFor,
        ...(req.file && { bannerImage: filePath }),
      },
      { new: true }
    );

    if (!updatedBanner) {
      return res.status(404).json({
        status: 'error',
        message: 'Banner not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Banner updated successfully.',
      data: updatedBanner,
    });
  } catch (error) {
    console.error('Error updating banner:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while updating the banner.',
    });
  }
})

//get banner by id
router.get('/get-banner/:id', async (req, res) => {
  try {
    const bannerId = req.params.id;

    const banner = await Banner.findById(bannerId);

    if (!banner) {
      return res.status(404).json({
        status: 'error',
        message: 'Banner not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Banner retrieved successfully.',
      data: banner,
    });
  } catch (error) {
    console.error('Error fetching banner:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while fetching the banner.',
    });
  }
})


// POST API for advanced search
router.post('/banner-advanced-search', async (req, res) => {
  try {
    const { title, bannerType, startDate, endDate } = req.body;

    // Build the query object dynamically based on provided fields
    const query = {};

    if (title) {
      query.title = { $regex: title, $options: 'i' }; // Case-insensitive search
    }

    if (bannerType) {
      query.bannerType = bannerType;
    }

    if (startDate && endDate) {
      query.startDate = { $gte: new Date(startDate) };
      query.endDate = { $lte: new Date(endDate) };
    } else if (startDate) {
      query.startDate = { $gte: new Date(startDate) };
    } else if (endDate) {
      query.endDate = { $lte: new Date(endDate) };
    }

    // Execute the query
    const results = await Banner.find(query);

    if (results.length === 0) {
      return res.status(200).json({
        status: 'success',
        message: 'No banners found matching the search criteria.',
        data: [],
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Banners retrieved successfully.',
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




// GET subscription by ID with subscriber count and subscription details
router.get('/user-subscribed-list/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch Subscription Details
    const subscriptionDetails = await Subscription.findById(id);
    if (!subscriptionDetails) {
      return res.status(404).json({ message: 'Subscription not found.' });
    }

    // Fetch Subscribed Users
    const subscribedUserList = await User.find({ subscriptionPlan: id })
      .select('firstName lastName email profileImage phoneNumber subscriptionPlan createdAt subscriptionStartDate subscriptionEndDate');

    const subscriberCount = await User.countDocuments({ subscriptionPlan: id });

    // Combine Response Data
    const responseData = {
      subscriptionDetails,
      subscriberCount,
      subscribedUserList,
    };

    res.status(200).json(utils.createSuccess(responseData));
  } catch (error) {
    console.error('Error fetching subscription:', error); // Log the error for debugging
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});



router.post('/galary', upload.single('commonUpload'), async (req, res) => {
  try {
    const id = req.admin.id
    const file = req.file;
    const caption = req.body.caption

    if (!file) {
      return res.status(400).json({ message: 'No image uploaded.' });
    }

    const fileType = file.mimetype.split("/")[0];
    if (fileType !== 'image') {
      return res.status(400).json({ message: 'Only image files are allowed.' });
    }

    const imageUrl = getCloudFrontUrl(file.key);

    // ✅ Save to DB
    const galleryImage = new Galary({
      url: imageUrl,
      type: fileType,
      uploadedBy:id,
      caption: caption
    });

    await galleryImage.save();

    return res.status(200).json({
      status: 'success',
      message: 'Image uploaded to gallery successfully.',
      data: galleryImage
    });
  } catch (error) {
    console.error('Error uploading gallery image:', error);
    return res.status(500).json({ message: 'Failed to upload image.' });
  }
});


router.get('/galary', async (req, res) => {
  try {
    const galleryImages = await Galary.find().sort({ uploadedAt: -1 });

    return res.status(200).json({
      status: 'success',
      message: 'Gallery images fetched successfully.',
      data: galleryImages
    });
  } catch (error) {
    console.error('Error fetching gallery images:', error);
    return res.status(500).json({ message: 'Failed to fetch gallery images.' });
  }
});

// DELETE /galary/:id
router.delete('/galary/:id', async (req, res) => {
  try {
    const id = req.params.id;

    // Optional: Check if image exists before deletion
    const image = await Galary.findById(id);
    if (!image) {
      return res.status(404).json({ message: 'Image not found.' });
    }

    // Delete from DB
    await Galary.findByIdAndDelete(id);

    return res.status(200).json({
      status: 'success',
      message: 'Image deleted successfully.',
      data: { id }
    });
  } catch (error) {
    console.error('Error deleting gallery image:', error);
    return res.status(500).json({ message: 'Failed to delete image.' });
  }
});


module.exports = router;


