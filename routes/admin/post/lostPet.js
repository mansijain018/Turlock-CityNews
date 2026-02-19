const express = require('express')
const router = express.Router()
const mongoose = require('mongoose');
const utils = require('../../../utils')
const Lostpet = require('../../../models/User/lostpet')
const {upload,getCloudFrontUrl} = require('../../../services/multer')




router.get('/get-lostPet/:cateogriesId', async (req, res) => {
  try {
    const { cateogriesId } = req.params
    const data = await Lostpet.find({ categories: cateogriesId })
      .populate('addedBy', 'firstName lastName')
      .populate('postComments', 'commentText createdAt');
    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.log(error);
    return res.status(500).json(utils.createError('Internal Server Error', error));
  }
});


router.delete('/delete-lostPet/:id', async (req, res) => {
  try {
    const { id } = req.params
    const data = await Lostpet.findByIdAndDelete(id)
      .populate('addedBy', 'firstName lastName')

    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.log(error);

    return res.status(500).json(utils.createError('Internal Server Error', error));
  }
});

router.post('/lostPet-advanced-search/:categoriesId', async (req, res) => {
  try {
    const { applicantName, phoneNumber, email, startDate, endDate } = req.body;
    const { categoriesId } = req.params;

    // Build the query object
    const query = {};


    if (applicantName) {
      query.applicantName = { $regex: new RegExp(applicantName, 'i') }; // Case-insensitive search
    }


    if (phoneNumber) {
      query.phoneNumber = { $regex: new RegExp(phoneNumber.replace(/\D/g, ''), 'g') };
    }

    if (email) {
      query.email = { $regex: new RegExp(email.replace(/[-+.^:,]/g, ''), 'i') };
    }


    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }


    const data = await Lostpet.find({ categories: categoriesId, ...query })
      .sort({ createdAt: -1 });


    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {

    console.error(error);
    return res.status(500).json(utils.createError('Internal Server Error', error));
  }
});


// post api for Lost-pet

// router.post('/add-lostPet', upload.single('commonUpload'), async (req, res) => {
//   try {
//     const { categories, applicantName, email, phoneNumber, postContent, postMedia, title } = req.body;

//     // Function to generate a 6-digit random ID
//     const generateRandomId = () => {
//       return Math.floor(100000 + Math.random() * 900000).toString();
//     };

//     // Generate the random 6-digit ID
//     const randomId = generateRandomId();
//     console.log('Generated Random ID:', randomId);

//     // Use CloudFront URL instead of direct S3 URL
//     //const filePath = req.file ? getCloudFrontUrl(req.file.key) : null;
    
    
//     let filePath = null;
//     if (req.file) {
//       filePath = getCloudFrontUrl(req.file.key); 
//     }




//     const data = await Lostpet.create({
//       lostPetId: randomId,
//       categories,
//       applicantName,
//       title,
//       email,
//       phoneNumber,
//       postContent,
//       status: 'Approved',
//       postMedia: filePath,
//       addedBy: req.admin._id,
//       addedByType: 'Admin'
//     });

//     return res.status(200).json(utils.createSuccess(data));
//   } catch (error) {
//     console.error('Error adding lost pet:', error);
//     return res.status(500).json({ message: 'An error occurred while adding the lost pet.' });
//   }
// });


router.post('/add-lostPet', upload.single('commonUpload'), async (req, res) => {
  try {
    const { categories, applicantName, email, phoneNumber, postContent, postMedia, title } = req.body;

    const generateRandomId = () => Math.floor(100000 + Math.random() * 900000).toString();
    const randomId = generateRandomId();

    let filePath = null;
    if (req.file) {
      filePath = getCloudFrontUrl(req.file.key);
    }

    const data = await Lostpet.create({
      lostPetId: randomId,
      categories,
      applicantName,
      title,
      email,
      phoneNumber,
      postContent,
      status: 'Approved',
      postMedia: filePath,
      addedBy: req.admin._id,
      addedByType: 'Admin'
    });

    // Fetch the populated categoryName
    const populatedData = await Lostpet.findById(data._id).populate('categories', 'categoryName');

    const postType = populatedData?.categories?.categoryName || 'unknown';

    return res.status(200).json({
      status: 'success',
      message: `Successfully added ${postType}`,
      postType,
      data: populatedData
    });

  } catch (error) {
    console.error('Error adding lost pet or obituaries:', error);
    return res.status(500).json({ message: 'An error occurred while adding the post.' });
  }
});


//get lost-pet by id

router.get('/lostpet-detail/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Find the post by ID
    const post = await Lostpet.findById(id)
      .populate('addedBy', 'firstName lastName')

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    return res.status(200).json(utils.createSuccess(post));
  } catch (error) {
    console.error('Error fetching the post:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the post.' });
  }
});



// Update Lost Pet Post by ID

// router.put('/update-lostPet/:id', upload.single('commonUpload'), async (req, res) => {
//     try {
//         const { id } = req.params;
//         const { categories, applicantName, email, phoneNumber, postContent } = req.body;

//         const post = await Lostpet.findById(id);
//         if (!post) {
//             return res.status(404).json({ message: 'Post not found' });
//         }

//         // If a new file is uploaded, delete the old one and upload the new file
//         let filePath = post.postMedia;
//         if (req.file) {
//             await utils.deleteFile(post.postMedia); // Delete old file
//             filePath = await utils.commonUpload(req.file, 'images'); // Upload new file
//         }

//         // Update the post with new values
//         post.categories = categories || post.categories;
//         post.applicantName = applicantName || post.applicantName;
//         post.email = email || post.email;
//         post.phoneNumber = phoneNumber || post.phoneNumber;
//         post.postContent = postContent || post.postContent;
//         post.postMedia = filePath;

//         // Save the updated post
//         const updatedPost = await post.save();

//         return res.status(200).json(utils.createSuccess(updatedPost));
//     } catch (error) {
//         console.error('Error updating the post:', error);
//         return res.status(500).json({ message: 'An error occurred while updating the post.' });
//     }
// });


router.put('/update-lostPet/:id', upload.single('commonUpload'), async (req, res) => {
  try {
    const { id } = req.params;
    const { categories, applicantName, email, phoneNumber, postContent, title } = req.body;

    // Find the existing post
    const post = await Lostpet.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    let filePath = post.postMedia;
    if (req.file) {
      console.log('Uploaded file:', req.file);

      if (post.postMedia && typeof utils.deleteFile === 'function') {
        try {
          const fileKey = post.postMedia.split(`${process.env.CLOUDFRONT_BASE_URL}/`)[1];
          await utils.deleteFileFromS3(fileKey); // Delete old file from S3
        } catch (err) {
          console.error('Error deleting old file:', err);
        }
      }

      // Update the filePath to the new file's CloudFront URL
      filePath = getCloudFrontUrl(req.file.key);
      console.log('New file path:', filePath);
    }

    // Update other fields
    post.categories = categories || post.categories;
    post.applicantName = applicantName || post.applicantName;
    post.email = email || post.email;
    post.phoneNumber = phoneNumber || post.phoneNumber;
    post.postContent = postContent || post.postContent;
    post.postMedia = filePath; 
    post.title = title || post.title;

    console.log('Post before saving:', post);

    // Save the updated post
    const updatedPost = await post.save();
    console.log('Post after saving:', updatedPost);

    return res.status(200).json(utils.createSuccess(updatedPost));
  } catch (error) {
    console.error('Error updating the post:', error);
    return res.status(500).json({ message: 'An error occurred while updating the post.' });
  }
});



router.patch('/status/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason, approveFor} = req.body; 


    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: "Invalid status. Allowed values: 'Approved' or 'Rejected'." });
    }

    if (status === 'Rejected' && (!reason || reason.trim() === '')) {
      return res.status(400).json({ message: "Rejection reason is required when status is 'Rejected'." });
    }


    // ✅ Find the lost pet report by ID
    const lostPet = await Lostpet.findById(id).populate({
      path: "addedBy",
      select: "_id firstName lastName playerId",
    });

    if (!lostPet) {
      return res.status(404).json({ message: 'Lost pet report not found.' });
    }

    // ✅ Update status & rejection reason
    lostPet.status = status;
    if (status === 'Rejected') {
      lostPet.rejectionReason = reason; // ✅ Save rejection reason
    } else {
      lostPet.rejectionReason = null; 
    }

    await lostPet.save(); 

   if(approveFor === 'lostpet'){
    if (lostPet.addedBy.playerId) {
      const notificationTitle = `Lost Pet Report ${status}`;
      const notificationMessage = status === 'Approved'
        ? "Your lost pet report has been approved and is now visible to others."
        : `Your lost pet report has been rejected. Reason: ${reason}`;

      await utils.sendNotification(
        req.admin._id, 
        "Admin",
        lostPet.addedBy._id, 
        "User",
        [lostPet.addedBy.playerId],
        "LostPet_Status", 
        notificationTitle,
        notificationMessage,
        lostPet._id, 
        "lostpet",
        "lostpet",
      );
    }
    return res.status(200).json(utils.createSuccess({
      message: `Lost pet report ${status.toLowerCase()} successfully.`,
      data: lostPet
    }));
    }else{

      if (lostPet.addedBy.playerId) {
        const notificationTitle = `Obituaries Report ${status}`;
        const notificationMessage = status === 'Approved'
          ? "Your Obituaries report has been approved and is now visible to others."
          : `Your Obituaries report has been rejected. Reason: ${reason}`;
  
        await utils.sendNotification(
          req.admin._id, 
          "Admin",
          lostPet.addedBy._id, 
          "User",
          [lostPet.addedBy.playerId],
          "Obituaries_Status", 
          notificationTitle,
          notificationMessage,
          lostPet._id, 
          "lostpet",
          "obituaries",
        );
      }
      return res.status(200).json(utils.createSuccess({
        message: `Obituaries report ${status.toLowerCase()} successfully.`,
        data: lostPet
      }));

   }
   
 
  } catch (error) {
    console.error('Error updating lost pet report status:', error);
    return res.status(500).json({ message: 'An error occurred while updating the report status.' });
  }
});






module.exports = router;

