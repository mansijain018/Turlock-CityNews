const express = require('express')
const router = express.Router()
const utils = require('../../utils')
const {upload,getCloudFrontUrl} = require('../../services/multer')
const obituaries = require('../../models/User/obituaries')



router.post('/obituaries',upload.single('commonUpload'), async (req,res) => {
    try {
        const {categories,applicantName, email, phoneNumber, postContent, postMedia} = req.body
        const filePath = req.file ? req.file.location : null;
        
        const data = await obituaries.create({
            categories,
            applicantName,
            email,
            phoneNumber,
            postContent,
            postMedia : filePath,
            addedBy : req.user._id
        })
        return res.status(200).json(utils.createSuccess(data));   
    } catch (error) {
        console.error('Error fetching categories:', error);
        return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
    } 
   
})

module.exports = router
