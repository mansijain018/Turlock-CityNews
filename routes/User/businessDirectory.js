const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const multer = require('multer');
const BusinessDirectory = require('../../models/admin/businessDirectory');
const UserPlan = require('../../models/admin/UserPlan');
const { upload, getCloudFrontUrl } = require('../../services/multer')
const utils = require('../../utils')
const Bookmark = require('../../models/User/bookmark')
const Admin =  require('../../models/admin/admin');
const { sendNotification } = require('../../utils');
const Notification = require('../../models/notification/notification');

// POST API with Image Upload
router.post('/business-directory', upload.single('profileImage'), async (req, res) => {
  try {
    const { category, title, description, website, phone, address } = req.body;
    const profileImage = req.file ? req.file.location : null;

    if (!category || !title) {
      return res.status(400).json({ message: 'Category and title are required.' });
    }

    const newListing = new BusinessDirectory({
      category,
      title,
      description,
      website,
      phone,
      address,
      profileImage
    });

    await newListing.save();

    // FETCH ALL ADMINS (assuming they have a playerId)
    const admins = await Admin.find({ playerId: { $exists: true, $ne: null } });

    const adminPlayerIds = admins.map(admin => admin.playerId).filter(id => id);

    // Check if any playerIds are available
    if (adminPlayerIds.length > 0) {
      const notificationTitle = "New Business Listing Created";
      const notificationMessage = `A new business titled "${title}" has been added.`;

      await utils.sendNotification({
        sender: req.user._id,
        senderType: "User",
        receiver: admins.map(admin => admin._id),  // Send list of admin IDs
        receiverType: "Admin",                     // Keep as Admin
        playerId: adminPlayerIds,                  // Pass array of playerIds here
        notificationType: "BusinessDirectoryCreated",
        title: notificationTitle,
        message: notificationMessage,
        postId: newListing.id,
        postType: "BusinessDirectory",
        categoryType: "BusinessDirectory",
        commentId: null,
        image: null,
        importantMsg: false
      });
    }

    res.status(200).json({
      status: "success",
      message: 'Listing added successfully.',
      data: newListing,
    });

  } catch (error) {
    console.error('Error adding listing:', error);
    res.status(500).json({ message: 'Error adding listing.' });
  }
});

router.get('/get-listing/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Validate if the id is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid ID format.' });
    }

    // Find the listing by ID
    const data = await BusinessDirectory.findById(id)
      .sort({ createdAt: -1 })

      ;


    // If no listing found, return an error message
    if (!data) {
      return res.status(404).json({ message: 'Listing not found.' });
    }

    // Return the listing data in the response
    return res.status(200).json({ status: "success", data });
  } catch (error) {
    console.error('Error fetching listing:', error);
    return res.status(500).json({ message: 'Error fetching listing.' });
  }
});

router.get('/gett-listing/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid ID format.' });
    }

    // Fetch the listing
    const data = await UserPlan.findById(id).lean(); // use .lean() for plain JS object
    if (!data) {
      return res.status(404).json({ message: 'Listing not found.' });
    }

    // Fetch who bookmarked this listing
    const bookmarks = await Bookmark.find({
      itemId: id,
      itemType: 'UserPlan'
    }).select('addedBy -_id');

    const savedBy = bookmarks.map(b => b.addedBy);

    // Respond with data and savedBy info
    return res.status(200).json(utils.createSuccess({ ...data, savedBy }));
  } catch (error) {
    console.error('Error fetching listing:', error);
    return res.status(500).json({ message: 'Error fetching listing.' });
  }
});

// router.get('/get-all-listings', async (req, res) => {
//   try {
//     const listings = await UserPlan.find()
//       .populate('businessdirectorieId')
//       .populate('planId')
//       .populate({ path: 'createdBy', model: 'User' }); // or 'Admin' dynamically if needed

//     return res.status(200).json(utils.createSuccess(listings));
//   } catch (error) {
//     console.error('Error fetching listings:', error);
//     return res.status(500).json({ message: 'Error fetching listings.' });
//   }
// });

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

// router.get('/get-business-directory', async (req, res) => {
//   try {
//     // Fetch all business directories and count associated listings
//     const listings = await BusinessDirectory.aggregate([
//       {
//         $lookup: {
//           from: 'userplans', // Collection name for UserPlan model
//           localField: '_id',
//           foreignField: 'businessdirectorieId',
//           as: 'filledForms',
//         }
//       },
//       {
//         $addFields: {
//           filledFormsCount: { $size: '$filledForms' } // Count number of filled forms
//         }
//       },
//       {
//         $project: {
//           _id: 1,
//           title: 1,
//           postMedia: 1,
//           createdAt: 1,
//           filledFormsCount: 1
//         }
//       }
//     ]);

//     // If no listings found
//     if (listings.length === 0) {
//       return res.status(404).json({
//         status: "error",
//         message: "No listings found."
//       });
//     }

//     // Return the listings with count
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
    // Aggregate business directories with a lookup filtering only Approved listings
    const listings = await BusinessDirectory.aggregate([
      {
        $lookup: {
          from: 'userplans', // Collection name for UserPlan model
          let: { bd_id: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$businessdirectorieId", "$$bd_id"] },
                    { $eq: ["$status", "Approved"] }
                  ]
                }
              }
            }
          ],
          as: 'filledForms'
        }
      },
      {
        $addFields: {
          filledFormsCount: { $size: '$filledForms' } // Count only Approved listings
        }
      },
      {
        $project: {
          _id: 1,
          title: 1,
          postMedia: 1,
          createdAt: 1,
          filledFormsCount: 1
        }
      }
    ]);

    // If no listings found
    if (listings.length === 0) {
      return res.status(200).json({
        status: "success",
        message: "No listings found."
      });
    }

    // Return the listings with the approved listings count
    res.status(200).json({
      status: "success",
      data: listings,
    });
  } catch (error) {
    console.error('Error fetching listings:', error);
    res.status(500).json({ status: "error", message: 'Error fetching listings.' });
  }
});



router.post('/listing-info', upload.array('commonUpload', 10), async (req, res) => {
  console.log("Uploaded Files:--------------------------------->", req.files);
  try {
    const { businessdirectorieId, planId, zipCode, shortDescription, description, phone, address } = req.body;

    const images = req.files.map(file => file.location);
    console.log("--------------------->", req.body);
    console.log("-------------:", req.user._id);

    // Create a new listing
    const newListing = new UserPlan({
      businessdirectorieId,
      planId,
      zipCode,
      shortDescription,
      description,
      phone,
      address,
      images,
      status: "Pending",
      createdByModel: 'User',
      createdBy: req.user._id,

    });

    const savedListing = await newListing.save();
    const admins = await Admin.find({ playerId: { $exists: true, $ne: null } });
    const adminPlayerIds = admins.map(admin => admin.playerId).filter(id => id);

    if (adminPlayerIds.length > 0) {
      const notificationTitle = "New Listing Info Submitted";
      const notificationMessage = `User has submitted listing info for business.`;

      const notificationDoc = new Notification({
        senderType: "User",
        sender: req.user._id,
        receiverType: "Admin",
        receivers: admins.map(admin => ({ receiver: admin._id })),
        notificationType: "ListingInfoSubmitted",
        title: notificationTitle,
        message: notificationMessage,
        status: "sent",
        postId: newListing.id,
        postType: "UserPlan",
        categoryType: "UserPlan",
      });

      try {
        const savedNotification = await notificationDoc.save();
        console.log("✅ Notification saved to DB", savedNotification);
      } catch (saveErr) {
        console.error("❌ Error saving notification to DB:", saveErr);
      }

      await sendNotification({
        sender: req.user._id,
        senderType: "User",
        receiver: admins.map(a => a._id),
        receiverType: "Admin",
        playerId: adminPlayerIds,
        notificationType: "ListingInfoSubmitted",
        title: notificationTitle,
        message: notificationMessage,
        categoryType: "UserPlan",
        postType: "UserPlan",
        postId: newListing.id,
        commentId: null,
        image: null,
        importantMsg: false
      });

    }

    return res.status(201).json({
      status: 'success',
      message: 'Listing created successfully.',
      data: savedListing,
    });

  } catch (error) {
    console.error('Error creating listing:', error);
    return res.status(500).json({
      status: 'error',
      message: `An error occurred while creating the listing: ${error.message}`
    });
  }

});




router.get('/listing-infos/:businessdirectorieId', async (req, res) => {
  try {
    const { businessdirectorieId } = req.params;

    // Validate business directory ID
    if (!mongoose.Types.ObjectId.isValid(businessdirectorieId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid business directory ID' });
    }

    // Fetch listings with only required fields
    const listings = await UserPlan.find({ businessdirectorieId, status: 'Approved' })
      .sort({ createdAt: -1 })
      .select('_id businessdirectorieId images shortDescription') // Select only required fields
      .populate('planId', '_id') // Populate only necessary fields from planId (if needed)
      .lean(); // Convert Mongoose documents to plain objects

    const count = listings.length; // Get the count of listings



    // Check if listings exist
    if (count === 0) {
      return res.status(200).json({ status: 'success', data: [], });
    }

    return res.status(200).json({
      status: 'success',
      count,  // Number of forms filled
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

// router.get('/listing-infos/:businessdirectorieId', async (req, res) => {
//   try {
//     const { businessdirectorieId } = req.params;

//     // Validate ObjectId
//     if (!mongoose.Types.ObjectId.isValid(businessdirectorieId)) {
//       return res.status(400).json({ status: 'error', message: 'Invalid business directory ID' });
//     }

//     // Fetch all approved listings for the given business directory
//     const listings = await UserPlan.find({ businessdirectorieId, status: 'Approved' })
//       .sort({ createdAt: -1 })
//       .populate('planId', '_id') // Optional: include more plan details if needed
//       .populate('createdBy', 'name email') // Populate createdBy with name/email if needed
//       .populate('savedBy', 'name email') // Populate savedBy users (array)
//       .lean(); // Convert to plain JS object

//     const count = listings.length;

//     return res.status(200).json({
//       status: 'success',
//       count,
//       data: listings,
//     });

//   } catch (error) {
//     console.error('Error fetching listings:', error);
//     return res.status(500).json({
//       status: 'error',
//       message: 'An error occurred while fetching the listings.',
//     });
//   }
// });


//get listing filled by user by there formId

// router.get('/listing-info/:businessdirectorieId/:formId', async (req, res) => {
//   try {
//     const { businessdirectorieId, formId } = req.params;

//     // Validate IDs
//     if (!mongoose.Types.ObjectId.isValid(businessdirectorieId) || !mongoose.Types.ObjectId.isValid(formId)) {
//       return res.status(400).json({ status: 'error', message: 'Invalid business directory ID or form ID' });
//     }



//     // Fetch form data with bookmark info
//     const userPlan = await UserPlan.findOne({
//       _id: formId,
//       businessdirectorieId
//     })
//       .populate('planId')
//       .populate({
//         path: 'createdBy',
//         select: 'firstName lastName email profileImage'
//       })
//       // .populate({
//       //   path: 'savedBy', // Populate savedBy users
//       //   select: '_id firstName lastName'
//       // })
//       .lean();

//     if (!userPlan) {
//       return res.status(200).json({ status: 'success', data: [] });
//     }

//     // Extract just the user IDs who saved/bookmarked this listing
//     const savedByIds = userPlan.savedBy?.map(user => user._id) || [];

//     return res.status(200).json({
//       status: 'success',
//       data: {
//         ...userPlan,
//         savedBy: savedByIds
//       },
//     });

//   } catch (error) {
//     console.error('Error fetching listing info:', error);
//     return res.status(500).json({
//       status: 'error',
//       message: 'An error occurred while fetching the listing info.',
//     });
//   }
// });

router.get('/listing-info/:businessdirectorieId/:formId', async (req, res) => {
  try {
    const { businessdirectorieId, formId } = req.params;

    // Validate ObjectIds
    if (!mongoose.Types.ObjectId.isValid(businessdirectorieId) || !mongoose.Types.ObjectId.isValid(formId)) {
      return res.status(400).json({ status: 'error', message: 'Invalid business directory ID or form ID' });
    }

    // Fetch form data and populate references
    const userPlan = await UserPlan.findOne({
      _id: formId,
      businessdirectorieId
    })
      .populate('planId')
      .populate({
        path: 'createdBy',
        select: 'firstName lastName email profileImage'
      })
      .lean(); // Returns plain object

    if (!userPlan) {
      return res.status(404).json({
        status: 'error',
        message: 'Listing not found.'
      });
    }

    // Fetch all bookmarks for this formId
    const bookmarks = await Bookmark.find({ itemId: formId, itemType: 'UserPlan' }).select('userId -_id');
    const savedBy = bookmarks.map(b => b.userId); // Extract userIds

    // Append to response
    userPlan.savedBy = savedBy;

    return res.status(200).json({
      status: 'success',
      data: userPlan
    });

  } catch (error) {
    console.error('Error fetching listing info:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while fetching the listing info.',
    });
  }
});



router.get('/sameUser-listings/:id', async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    // Fetch listings created by the current user
    const listings = await UserPlan.find({
      createdBy: userId,
      businessdirectorieId: id
    });

    return res.status(200).json({ status: 'success', message: 'Listings fetched successfully.', data: listings });
  } catch (error) {
    console.error('Error fetching listings:', error);
    return res.status(500).json({ status: 'error', message: `An error occurred while fetching listings: ${error.message}` });
  }
});

module.exports = router;





