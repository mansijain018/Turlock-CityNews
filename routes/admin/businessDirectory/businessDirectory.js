const express = require('express');
const router = express.Router();
const BusinessDirectory = require('../../../models/admin/businessDirectory'); // Import schema
const { upload, getCloudFrontUrl } = require('../../../services/multer')
const utils = require('../../../utils')
const UserPlan = require('../../../models/admin/UserPlan');
const plans = require('../../../models/admin/plans');



//api to create business-directory by admin
router.post('/business-directory', upload.single('commonUpload'), async (req, res) => {
  try {
    const { title, postMedia } = req.body;

    const filePath = req.file ? req.file.location : null;

    const data = await BusinessDirectory.create({
      title,
      postMedia: filePath,
      addedBy: req.admin._id,
    });

    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ message: 'An error occurred.' });
  }
});

//update business-directory
router.put('/update-business-directory/:id', upload.single('commonUpload'), async (req, res) => {
  try {
    const { title } = req.body;

    // Retrieve the file's URL from req.file (if provided)
    const filePath = req.file ? req.file.location : null;

    // Find the BusinessDirectory entry by ID and update it
    const data = await BusinessDirectory.findByIdAndUpdate(
      req.params.id,
      {
        title,           // Update the title
        postMedia: filePath || undefined, // Update the postMedia (if new file is uploaded)
      },
      { new: true } // This option returns the updated document
    );

    if (!data) {
      return res.status(404).json({ message: 'Business Directory not found' });
    }

    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.error('Error updating Business Directory:', error);
    return res.status(500).json({ message: 'An error occurred while updating the entry.', error: error.message });
  }
});


//get user's listing Info by id

router.get('/get-listing/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = await BusinessDirectory.findById(id); // Corrected method name

    if (!data) {
      return res.status(404).json({ message: 'Listing not found.' });
    }

    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.error('Error fetching listing:', error);
    return res.status(500).json({ message: 'Error fetching listing.' });
  }
});


//get all user's listing-Infos
router.get('/listing-info', async (req, res) => {
  try {

    const listings = await UserPlan.find().populate('businessdirectorieId').populate('planId').lean();

    // If no listings found
    if (!listings || listings.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'No listings found.',
      });
    }

    // Return the listings data
    return res.status(200).json({
      status: 'success',
      data: listings,
    });
  } catch (error) {
    console.error('Error fetching listings:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while fetching the listings.',
    });
  }
});

//delete User's listing api
router.delete('/listing-info/:id', async (req, res) => {
  try {
    const listingId = req.params.id;
    const listing = await UserPlan.findById(listingId);
    if (!listing) {
      return res.status(404).json({ status: "error", message: 'Listing not found.' });
    }
    await UserPlan.findByIdAndDelete(listingId);

    return res.status(200).json({
      status: "success",
      message: 'Listing deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting listing:', error);
    return res.status(500).json({
      status: "error",
      message: `An error occurred while deleting the listing: ${error.message}`,
    });
  }
});


//get business-directory
// router.get('/get-business-directory', async (req, res) => {
//   try {
//     // Fetch all business directory listings
//     const listings = await BusinessDirectory.find();

//     // If no listings found
//     if (listings.length === 0) {
//       return res.status(404).json({
//         status: "error",
//         message: "No listings found."
//       });
//     }

//     // Return the listings
//     res.status(200).json({
//       status: "success",
//       data: listings,
//     });
//   } catch (error) {
//     console.error('Error fetching listings:', error);
//     res.status(500).json({ status: "error", message: 'Error fetching listings.' });
//   }
// });


router.get('/get-business-directory', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page)) || 1;
    const limit = Math.max(1, parseInt(req.query.limit)) || 10;
    const skip = (page - 1) * limit;

    console.log(`👉 page=${page}, limit=${limit}, skip=${skip}`);

    const totalListings = await BusinessDirectory.countDocuments();

    const listings = await BusinessDirectory.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    console.log(`✅ Fetched ${listings.length} listings`);

    const totalPages = Math.ceil(totalListings / limit);

    res.status(200).json({
      status: "success",
      currentPage: page,
      totalPages,
      totalListings,
      data: listings,
    });
  } catch (error) {
    console.error('❌ Error:', error);
    res.status(500).json({ status: "error", message: "Something went wrong." });
  }
});





//delete business directory by business directoryID

router.delete('/delete-business-directory/:id', async (req, res) => {
  try {

    const data = await BusinessDirectory.findByIdAndDelete(req.params.id);

    if (!data) {
      return res.status(404).json({ message: 'Business Directory not found' });
    }

    // Optionally delete the associated file from S3
    if (data.postMedia) {
      try {
        const s3 = new AWS.S3();
        const params = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: data.postMedia.split('/').pop(),
        };
        await s3.deleteObject(params).promise();
        console.log('File deleted from S3');
      } catch (s3Error) {
        console.error('Error deleting file from S3:', s3Error);
        // Continue without failing the entire request.
      }
    }

    return res.status(200).json({ status: "success", message: 'Business Directory entry deleted successfully' });
  } catch (error) {
    console.error('Error deleting Business Directory:', error);
    return res.status(500).json({ message: 'An error occurred while deleting the entry.' });
  }
});


router.patch('/status/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: "Invalid status. Allowed values: 'Approved' or 'Rejected'." });
    }

    if (status === 'Rejected' && (!reason || reason.trim() === '')) {
      return res.status(400).json({ message: "Rejection reason is required when status is 'Rejected'." });
    }

    const business = await UserPlan.findById(id)
      .populate({
        path: 'createdBy',
        select: '_id firstName lastName profileImage playerId'
      });

    if (!business) {
      return res.status(404).json({ message: 'Business listing not found.' });
    }

    if (!business.createdBy) {
      return res.status(400).json({ message: 'CreatedBy user not found for this listing.' });
    }

    business.status = status;
    business.rejectionReason = status === 'Rejected' ? reason : null;

    await business.save();

    let notificationMessage = `Your business listing has been ${status.toLowerCase()}.`;
    if (status === 'Rejected') {
      notificationMessage += ` Reason: ${reason}`;
    }
    console.log("------>hahahhah", business.createdBy.playerId)

    if (business.createdBy.playerId) {
      console.log("------>I got call", business.createdBy.playerId)

      await utils.sendNotification(
        req.admin._id,
        'Admin',
        business.createdBy._id,
        'User',
        [business.createdBy.playerId],
        'business_listing',
        'Business Listing Status Update',
        notificationMessage,
      );
    }

    return res.status(200).json(utils.createSuccess({
      message: `Business listing ${status.toLowerCase()} successfully.`,
      data: business
    }));
  } catch (error) {
    console.error('🔥 Error updating business listing status:', error);
    return res.status(500).json({ message: 'An error occurred while updating the listing status.' });
  }
});



// GET: Search UserListing by title
router.post('/Advance-search', async (req, res) => {
  try {
    const { title } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Title is required for search." });
    }

    // Case-insensitive search by title
    const businesses = await BusinessDirectory.find({ title: { $regex: title, $options: 'i' } });

    return res.status(200).json({ status: "success", data: businesses });
  } catch (error) {
    console.error('Error in business search:', error);
    return res.status(500).json({ message: 'An error occurred while searching for businesses.' });
  }
});


//advance search for plans
router.post('/Advance-search-plans', async (req, res) => {
  try {
    const { planName } = req.body;

    if (!planName) {
      return res.status(400).json({ message: "Title is required for search." });
    }

    const plan = await plans.find({
      planName: { $regex: planName.trim(), $options: 'i' } // Case-insensitive match
    });

    if (plan.length === 0) {
      return res.status(404).json({ message: "No plans found with this title." });
    }

    return res.status(200).json({ status: "success", data: plan });
  } catch (error) {
    console.error('Error in plans search:', error);
    return res.status(500).json({ message: 'An error occurred while searching for plans.' });
  }
});

//advance search for plans
router.post('/Advance-search-listing', async (req, res) => {
  try {
    const { shortDescription } = req.body;

    if (!shortDescription) {
      return res.status(400).json({ message: "shortDescription is required for search." });
    }

    // Case-insensitive search by title
    const userplans = await UserPlan.find({ shortDescription: { $regex: shortDescription.trim(), $options: 'i' } });

    return res.status(200).json({ status: "success", data: userplans });
  } catch (error) {
    console.error('Error in business search:', error);
    return res.status(500).json({ message: 'An error occurred while searching for shortDescription.' });
  }
});



module.exports = router;