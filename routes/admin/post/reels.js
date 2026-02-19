const express = require('express')
const router = express.Router()
const Admin = require('../../../models/admin/admin')
const PostCategory = require('../../../models/post/cateogries')
const  Post = require('../../../models/post/post')
const multer = require('multer')
const { upload, getCloudFrontUrl } = require('../../../services/multer')
const utils = require('../../../utils')

// Route for adding categories
router.post('/', (req, res) => {
  upload.single('uploadVideo')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: 'Error uploading image.' });
    }

    try {
      const { postType, categoryName, categoryDescription, categoryStatus } = req.body;     
        
      if (!postType || !categoryName || !categoryDescription || !categoryStatus) {
        return res.status(400).json(utils.createError( 'All required fields must be provided.' ));
      }

      // Check if the category already exists
      const existingCategory = await PostCategory.findOne({ categoryName });
      if (existingCategory) {
        return res.status(400).json(utils.createError('Category already exists.'));
      }

     
    

      let uploadVideo = null
      if (req.file) {
        user.uploadVideo = getCloudFrontUrl(req.file.key)
      }

    console.log(filePath);
    
      const newCategory = new PostCategory({
        categoryType,
        categoryName,
        categoryDescription,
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



module.exports = router;
