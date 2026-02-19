const express = require('express')
const router = express.Router()
const mongoose = require('mongoose')
const utils = require('../../../utils')
const { upload, getCloudFrontUrl } = require('../../../services/multer')
const forumPost = require('../../../models/admin/forum'); // Import schema



router.post('/', upload.single('commonUpload'), async (req, res) => {
     try {
          const { Participant, Title, Description, startDate } = req.body;

          //const filePath = req.file ? req.file.location : null;
          
          let filePath = null;
          if (req.file) {
               filePath = getCloudFrontUrl(req.file.key); 
          }

          if (!filePath) {
               return res.status(400).json({ message: 'File upload failed.' });
          }

          const newForumPost = new forumPost({  // Renamed to avoid conflict
               Participant,
               Title,
               Description,
               startDate: startDate || Date.now(),
               profileImage: filePath,
               postCategory: 'FORUM',
               addedBy: req.user?._id,
          });

          await newForumPost.save();

          return res.status(200).json({ status: 'success', data: newForumPost });
     } catch (error) {
          console.error('Error posting forum:', error);
          return res.status(500).json({ message: 'Error posting forum.' });
     }
});

// update api 

router.put('/update-forum/:id', upload.single('commonUpload'), async (req, res) => {
     try {
          const forumPostId = req.params.id; // Get the ID from the route
          const { Participant, Title, Description, startDate } = req.body;


          //const filePath = req.file ? req.file.location : null; // Check if a new file was uploaded

          let filePath = null;
          if (req.file) {
               filePath = getCloudFrontUrl(req.file.key);
          }


          // Build the update object
          const updatedData = {
               ...(Participant && { Participant }),
               ...(Title && { Title }),
               ...(Description && { Description }),
               ...(startDate && { startDate }),
               ...(filePath && { profileImage: filePath }), // Only update profileImage if a new file is uploaded
          };

          // Update the forum post by ID
          const updatedForumPost = await forumPost.findByIdAndUpdate(forumPostId, updatedData, {
               new: true, // Return the updated document
          });

          if (!updatedForumPost) {
               return res.status(404).json({ message: 'Forum post not found.' });
          }

          return res.status(200).json({ status: 'success', data: updatedForumPost });
     } catch (error) {
          console.error('Error updating forum post:', error);
          return res.status(500).json({ message: 'Error updating forum post.' });
     }
});

// GET API to retrieve forum posts
// router.get('/get-forum', async (req, res) => {
//      try {
//           // Retrieve all forum posts from the database
//           const forumPosts = await forumPost.find()
//           .sort({ createdAt: -1 });
          

//           // If no forum posts are found, return success with an empty array
//           if (!forumPosts || forumPosts.length === 0) {
//                return res.status(200).json(utils.createSuccess([]));
//           }


//           // Send the list of forum posts
//           return res.status(200).json({
//                status: 'success',
//                data: forumPosts
//           });
//      } catch (error) {
//           console.error('Error retrieving forum posts:', error);
//           return res.status(500).json({ message: 'Error retrieving forum posts.' });
//      }
// });

router.get('/get-forum', async (req, res) => {
     try {
          const page = parseInt(req.query.page) > 0 ? parseInt(req.query.page) : 1;
          const limit = parseInt(req.query.limit) > 0 ? parseInt(req.query.limit) : 10;
          const skip = (page - 1) * limit;

          console.log(`📦 page=${page}, limit=${limit}, skip=${skip}`);

          // Get total count for pagination
          const totalForumPosts = await forumPost.countDocuments();

          // Paginated data
          const forumPosts = await forumPost.find()
               .sort({ createdAt: -1 })
               .skip(skip)
               .limit(limit);

          // Return response
          return res.status(200).json({
               status: 'success',
               currentPage: page,
               totalPages: Math.ceil(totalForumPosts / limit),
               totalItems: totalForumPosts,
               data: forumPosts
          });

     } catch (error) {
          console.error('Error retrieving forum posts:', error);
          return res.status(500).json({ message: 'Error retrieving forum posts.' });
     }
});

   


router.delete('/delete-forum/:id', async (req, res) => {
     try {
          const { id } = req.params
          console.log(id);
          const data = await forumPost.findByIdAndDelete(id)


          return res.status(200).json(utils.createSuccess(data));
     } catch (error) {
          console.log(error);

          return res.status(500).json(utils.createError('Internal Server Error', error));
     }
});


router.post('/advance-searchforum ', async (req, res) => {
     try {
          const { Participant, Title, Description, startDate, startDateFrom, startDateTo } = req.query;

          // Build the search query dynamically
          const query = {};

          if (Participant) {
               query.Participant = { $regex: Participant, $options: 'i' }; // Case-insensitive match
          }

          if (Title) {
               query.Title = { $regex: Title, $options: 'i' }; // Case-insensitive match
          }

          if (Description) {
               query.Description = { $regex: Description, $options: 'i' }; // Case-insensitive match
          }

          if (startDate) {
               query.startDate = new Date(startDate); // Exact match for a specific start date
          } else if (startDateFrom || startDateTo) {
               query.startDate = {};
               if (startDateFrom) query.startDate.$gte = new Date(startDateFrom); // Start date range
               if (startDateTo) query.startDate.$lte = new Date(startDateTo); // End date range
          }

          // Execute the query
          const forumPosts = await forumPost.find(query);

          if (forumPosts.length === 0) {
               return res.status(404).json({ status: 'error', message: 'No matching forum posts found.' });
          }

          return res.status(200).json({ status: 'success', data: forumPosts });
     } catch (error) {
          console.error('Error searching forum posts:', error);
          return res.status(500).json({ status: 'error', message: 'Error searching forum posts.' });
     }
});

// related forum api

router.get('/related-forums/:participant/:id', async (req, res) => {
     try {
          const { participant, id } = req.params;

          // Find all forum posts excluding the current one and matching the same Participant
          const relatedForumPosts = await forumPost.find({ _id: { $ne: id }, Participant: participant })
               .sort({ createdAt: -1 })
               .populate({
                    path: 'addedBy', // Populate the user who added the post
                    select: 'firstName lastName',
               })
               .populate({
                    path: 'postComments', // Populate comments and their replies
                    populate: [
                         {
                              path: 'userId',
                              select: 'firstName lastName profileImage',
                         },
                         {
                              path: 'replies',
                              populate: {
                                   path: 'userId',
                                   select: 'firstName lastName',
                              },
                         },
                    ],
               });

          if (!relatedForumPosts || relatedForumPosts.length === 0) {
               return res.status(404).json({ status: "error", message: "No related forum posts found." });
          }

          return res.status(200).json({ status: "success", data: relatedForumPosts });
     } catch (error) {
          console.error('Error fetching related forums:', error);
          return res.status(500).json({ status: "error", message: "An error occurred while fetching related forum posts." });
     }
});




module.exports = router;