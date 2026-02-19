const express = require('express')
const router = express.Router()
require('dotenv').config()
const Reporter = require('../../models/Reporter/reporters.js')
const utils = require('../../utils')
const PostCategory = require('../../models/post/cateogries.js')
const News = require('../../models/post/post.js')
const { upload, getCloudFrontUrl } = require('../../services/multer.js')

router.post(
  "/",
  upload.fields([{ name: "commonUpload", maxCount: 1 }]),
  async (req, res) => {
    try {
      const { postTitle, subscription, postContent, postType, postTag, ImageCaption } = req.body;
      console.log(req.body);

      const categoriesData = await PostCategory.find();
      console.log("Categories Data:", categoriesData);

      const newsCategory = categoriesData.filter(
        (category) => category.categoryType === "news"
      );

      const newsCategoryIds = newsCategory.map((category) => category._id);
      console.log("News Category IDs:", newsCategoryIds);

      const uploadedFile = req.files["commonUpload"]
        ? req.files["commonUpload"][0]
        : null;

      let filePath = null;
      if (uploadedFile) {
        const fileType = uploadedFile.mimetype.split("/")[0];
        if (fileType === "image" || fileType === "video") {
          filePath = getCloudFrontUrl(uploadedFile.key);
        }
      }

      console.log(filePath)

      // Create new post
      const newPost = new News({
        postTitle,
        postContent,
        postType,
        subscription,
        ImageCaption,
        postTag,
        postMedia: {
          url: filePath,
          type: uploadedFile?.mimetype.split("/")[0] || "image"
        },
        categories: newsCategoryIds,
        addedByRole: "Reporter",
        status: "Pending",
        postAuthor: req.reporter._id,
      });


      const savedPost = await newPost.save();
      return res.status(201).json(utils.createSuccess(savedPost));
    } catch (error) {
      return res.status(500).json(utils.createError(error.message));
    }
  }
);

router.get('/', async (req, res) => {
  try {
    const news = await News.find({ addedByRole: "Reporter", postAuthor: req.reporter._id, status: "Approved" });

    return res.status(200).json(utils.createSuccess(news));
  } catch (error) {
    return res.status(500).json(utils.createError(error.message));
  }
});

router.get('/pending-rejected', async (req, res) => {
  try {
    const news = await News.find({ addedByRole: "Reporter", postAuthor: req.reporter._id, status: { $in: ["Pending", "Rejected"] } });

    return res.status(200).json(utils.createSuccess(news));
  } catch (error) {
    return res.status(500).json(utils.createError(error.message));
  }
});

// Get news by ID
router.get('/:id', async (req, res) => {
  try {
    const news = await News.findById(req.params.id);
    return res.status(200).json(utils.createSuccess(news));
  } catch (error) {
    return res.status(500).json(utils.createError(error.message));
  }
});

module.exports = router;  














