const express = require('express')
const router = express.Router()
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const user = require('../../../models/User/user');
const Admin = require('../../../models/admin/admin')
const Radius = require('../../../models/admin/Radius')
const cryptoJs = require('crypto-js')
const utils = require('../../../utils')
const { upload, getCloudFrontUrl } = require('../../../services/multer')
const jwt = require('jsonwebtoken')
const config = require('../../../config')
const app = express();
app.use(bodyParser.json());

router.post('/signup', async (req, res) => {
  const { firstName, lastName, email, phone, password } = req.body;

  try {
    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      return res.status(400).send(utils.createError('Email already exists, please use another one'));
    }

    const newUser = new Admin({
      firstName,
      lastName,
      email,
      phone,
      password: String(cryptoJs.SHA512(password)) // Consider using bcrypt for password hashing
    });

    await newUser.save();

    const payload = {
      id: newUser._id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      type: 'Admin',
    };

    const token = jwt.sign(payload, config.secret);

    return res.status(201).send(utils.createSuccess({
      token,
      id: newUser._id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
    }));
  } catch (error) {
    console.error('Error during signup:', error);
    return res.status(500).send(utils.createError('Internal server error'));
  }
});


router.post('/signin', async (req, res) => {
  const { email, password, playerId } = req.body; // Accept playerId from request

  try {
    const hashedPassword = String(cryptoJs.SHA512(password)); // Keep this logic the same

    const user = await Admin.findOne({ email, password: hashedPassword });

    if (!user) {
      return res.status(401).send(utils.createError('Invalid email or password'));
    }

    // ✅ Update playerId if provided
    if (playerId && user.playerId !== playerId) {
      await Admin.findByIdAndUpdate(user._id, { playerId });
    }

    const payload = {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      type: 'Admin',
    };

    const token = jwt.sign(payload, config.secret);

    return res.status(200).send(utils.createSuccess({
      token,
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      playerId, // Return playerId in response (optional)
    }));
  } catch (error) {
    console.error('Error during signin:', error);
    return res.status(500).send(utils.createError('Internal server error'));
  }
});



//to delete the user 
router.delete('/:id', async (request, response) => {
  const { id } = request.params
  const employee = await Admin.findOne({ _id: id })
  employee.deleted = true
  await employee.save()
  response.send(utils.createSuccess('done'))
})

//to change the password
router.patch('/password/:id', async (request, response) => {
  const { id } = request.params
  const { password } = request.body
  const user = await Admin.findOne({ _id: id })
  user.password = String(cryptoJs.SHA512(password))
  await user.save()
  response.send(utils.createSuccess('done'))
})



router.patch('/password', async (request, response) => {
  const { password } = request.body
  const employee = await Admin.findOne({ _id: request.employee._id })
  employee.password = String(cryptoJs.SHA512(password))
  await employee.save()
  response.send(utils.createSuccess('done'))
})

// Admin route to fetch users
// router.get('/users', async (req, res) => {
//   try {
//     const users = await user.find({}, 'firstName lastName email phone profileImage updatedAt createdAt subscriptionEndDate subscriptionStartDate subscriptionPlan'); // Fetch user details

//     res.status(200).send(utils.createSuccess({ users }));
//   } catch (error) {
//     console.error('Error fetching users:', error.message);
//     res.status(500).send(utils.createError('Internal Server Error'));
//   }
// });

router.get('/users', async (req, res) => {
  try {
    const users = await user.find(
      {},
      'firstName lastName email phone profileImage updatedAt createdAt subscriptionEndDate subscriptionStartDate subscriptionPlan status'
    ).populate({
      path: 'subscriptionPlan', // the field in the user model that stores the plan reference
      select: 'planName planType description price duration features imageLimit additionalFeatures isFree isRecurring createdAt updatedAt' // select the fields you need from the plan document
    });

    res.status(200).send(utils.createSuccess({ users }));
  } catch (error) {
    console.error('Error fetching users:', error.message);
    res.status(500).send(utils.createError('Internal Server Error'));
  }
});


router.delete('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID format
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).send(utils.createError('Invalid user ID'));
    }

    // Attempt to delete the user
    const deletedUser = await user.findByIdAndDelete(id);

    if (!deletedUser) {
      return res.status(404).send(utils.createError('User not found'));
    }

    res.status(200).send(utils.createSuccess({ message: 'User deleted successfully' }));
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).send(utils.createError('Internal Server Error'));
  }
});



//AdvanceSearch
router.post('/users-advanced-search', async (req, res) => {
  try {
    const { keyword } = req.body;

    if (!keyword || keyword.trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'Search keyword is required',
      });
    }

    const regex = new RegExp(keyword.trim(), 'i'); // case-insensitive match

    const results = await user.aggregate([
      {
        $match: {
          $or: [
            { username: regex },
            { email: regex },
            { phone: regex },
            { firstName: regex },
            { lastName: regex },
          ],
        },
      },
      // ❌ Removed $project — it was limiting returned fields
    ]);

    if (results.length === 0) {
      return res.status(200).json({
        status: 'success',
        message: 'No users found matching the search keyword.',
        data: [],
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Users retrieved successfully.',
      data: results,
    });
  } catch (error) {
    console.error('Error performing keyword search:', error);
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while performing the search.',
    });
  }
});

//get user's details

router.get('/userdetails/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Validate the user ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).send(
        utils.createError('Invalid user ID format')
      );
    }

    // Find the user by ID and populate subscription details
    const userData = await user.findById(id)
      .populate({
        path: 'subscriptionPlan',
        select: 'planType price',
      })
      .select('-password'); // Exclude password field

    if (!userData) {
      return res.status(404).send(
        utils.createError('user data not found')
      );
    }


    res.status(200).send(
      utils.createSuccess({
        id: userData._id,
        firstName: userData.firstName,
        lastName: userData.lastName,
        email: userData.email,
        phone: userData.phone,
        profileImage: userData.profileImage,
        subscriptionPlan: userData.subscriptionPlan || null,
        subscriptionStartDate: userData.subscriptionStartDate || null,
        subscriptionEndDate: userData.subscriptionEndDate || null,
        createdAt: userData.createdAt,
        updatedAt: userData.updatedAt,
      })
    );
  } catch (error) {
    console.error('Error fetching user details:', error.message);
    res.status(500).send(
      utils.createError('An error occurred while fetching user details')
    );
  }
});


// POST API to update notification settings
router.post("/prefer-notifications", async (req, res) => {
  const admin = req.admin._id;
  const { pushNotifications } = req.body;

  if (typeof pushNotifications !== "boolean" || !admin) {
    return res.status(400).json({ error: "Invalid input data." });
  }

  try {
    const updatedPreference = await Admin.findOneAndUpdate(
      { _id: admin },
      { pushNotifications },
      { new: true, upsert: true }
    );

    res.status(200).json({
      message: "Notification preference updated successfully.",
      data: updatedPreference,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error while updating preferences." });
  }
});


router.get("/prefer-notifications", async (req, res) => {
  const admin = req.admin._id;
  try {
    const data = await Admin.findOne({ _id: admin });
    res.status(200).json(utils.createSuccess(data));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error while updating preferences." });
  }
});


// POST API FOR ADMIN'S RADIUS

// router.post('/adminsRadius', async (req, res) => {
//   try {
//     const { title, description, parameters } = req.body;
//     const admin = req.admin._id;

//     if (!title || !description || !Array.isArray(parameters)) {
//       return res.status(400).json({ status: 'error', message: 'All fields are required and parameters must be an array of arrays.' });
//     }

//     // Optional: Validate that each item in parameters is an array
//     const isValid = parameters.every(item => Array.isArray(item));
//     if (!isValid) {
//       return res.status(400).json({ status: 'error', message: 'Parameters must be an array of arrays.' });
//     }

//     const newRadius = new Radius({ title, description, parameters , createdBy: admin});
//     await newRadius.save();

//     return res.status(201).json({ status: 'success', message: 'Post created successfully', data: newRadius });
//   } catch (error) {
//     console.error('Error creating post:', error);
//     return res.status(500).json({ status: 'error', message: 'Internal server error' });
//   }
// });


// router.post('/adminsRadius', upload.single('commonUpload'), async (req, res) => {
//   try {
//     const { title, description, parameters } = req.body;
//     const admin = req.admin._id;

//     if (!title || !description || !Array.isArray(parameters)) {
//       return res.status(400).json({ status: 'error', message: 'All fields are required and parameters must be an array of arrays.' });
//     }

//     // Optional: Validate that each item in parameters is an array
//     const isValid = parameters.every(item => Array.isArray(item));
//     if (!isValid) {
//       return res.status(400).json({ status: 'error', message: 'Parameters must be an array of arrays.' });
//     }

//    let postMedia = null;
//     if (req.file) {
//       postMedia = getCloudFrontUrl(req.file.key);
//     }

//     const newRadius = new Radius({ title, description, parameters , createdBy: admin});
//     await newRadius.save();

//     return res.status(201).json({ status: 'success', message: 'Post created successfully', data: newRadius });
//   } catch (error) {
//     console.error('Error creating post:', error);
//     return res.status(500).json({ status: 'error', message: 'Internal server error' });
//   }
// });

router.post('/adminsRadius', upload.single('commonUpload'), async (req, res) => {
  try {
    const { title, description } = req.body;
    const admin = req.admin._id;

    // if (!title || !description || !req.body.parameters) {
    //   return res.status(400).json({ status: 'error', message: 'All fields are required.' });
    // }

    let parameters = JSON.parse(req.body.parameters);
    if (!Array.isArray(parameters) || !parameters.every(p => Array.isArray(p) && p.every(coord => coord.lat && coord.lng))) {
      return res.status(400).json({ status: 'error', message: 'Parameters must be an array of arrays of objects with lat/lng.' });
    }

    let postMedia = null;
    if (req.file) {
      postMedia = getCloudFrontUrl(req.file.key);
    }

    const newRadius = new Radius({
      title,
      description,
      parameters,
      createdBy: admin,
      postMedia: postMedia
    });

    await newRadius.save();

    return res.status(201).json({
      status: 'success',
      message: 'Radius post created successfully',
      data: newRadius
    });

  } catch (error) {
    console.error('Error creating post:', error);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});


router.get('/adminsRadius', async (req, res) => {
  try {
    const admin = await Radius.find();

    return res.status(200).json({
      status: 'success',
      message: 'Posts retrieved successfully',
      data: admin
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});



router.delete('/adminsRadius/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deletedRadius = await Radius.findByIdAndDelete(id);

    if (!deletedRadius) {
      return res.status(404).json({
        status: 'error',
        message: 'Post not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Post deleted successfully',
      data: deletedRadius,
    });
  } catch (error) {
    console.error('Error deleting post:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error',
    });
  }
});




// delet radius api 

// router.put('/adminsRadius/:id', async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { title, description, parameters } = req.body;

//     const updatedRadius = await Radius.findByIdAndUpdate(
//       id,
//       {
//         ...(title && { title }),
//         ...(description && { description }),
//         ...(parameters && { parameters }),
//       },
//       { new: true } 
//     );

//     if (!updatedRadius) {
//       return res.status(404).json({
//         status: 'error',
//         message: 'Post not found',
//       });
//     }

//     return res.status(200).json({
//       status: 'success',
//       message: 'Post updated successfully',
//       data: updatedRadius,
//     });
//   } catch (error) {
//     console.error('Error updating post:', error);
//     return res.status(500).json({
//       status: 'error',
//       message: 'Internal server error',
//     });
//   }
// });


router.put('/adminsRadius/:id', upload.single('commonUpload'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description } = req.body;

    let parameters;
    if (req.body.parameters) {
      try {
        parameters = JSON.parse(req.body.parameters);
        if (
          !Array.isArray(parameters) ||
          !parameters.every(p => Array.isArray(p) && p.every(coord => coord.lat && coord.lng))
        ) {
          return res.status(400).json({
            status: 'error',
            message: 'Parameters must be an array of arrays of objects with lat/lng.'
          });
        }
      } catch (err) {
        return res.status(400).json({ status: 'error', message: 'Invalid JSON in parameters field.' });
      }
    }

    let postMedia;
    if (req.file) {
      postMedia = getCloudFrontUrl(req.file.key);
    }

    const updateData = {
      ...(title && { title }),
      ...(description && { description }),
      ...(parameters && { parameters }),
      ...(postMedia && { postMedia })
    };

    const updatedRadius = await Radius.findByIdAndUpdate(id, updateData, { new: true });

    if (!updatedRadius) {
      return res.status(404).json({
        status: 'error',
        message: 'Post not found'
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Radius post updated successfully',
      data: updatedRadius
    });
  } catch (error) {
    console.error('Error updating radius post:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});


// Admin toggles user account status
router.patch('/user-status/:userId', async (req, res) => {
  try {
    const { status } = req.body;
    const { userId } = req.params;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Use "active" or "inactive".' });
    }

    const updatedUser = await user.findByIdAndUpdate(
      userId,
      { status },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      message: `User status updated to ${status}`,
      user: updatedUser
    });

  } catch (error) {
    console.error('Error updating user status:', error);
    res.status(500).json({ message: 'Failed to update user status', error: error.message });
  }
});


router.post('/register-user', async (req, res) => {
  try {
    const { email, username, firstname, lastname, phone } = req.body;

    // Check if user exists
    const existingUser = await user.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists.' });
    }

    // Generate password and hash it using SHA512
    const plainPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = String(cryptoJs.SHA512(plainPassword));

    // Save user
    const newUser = new user({
      email,
      username,
      firstname,
      lastname,
      phone,
      password: hashedPassword,
      status: 'active' // Optional: default status
    });

    await newUser.save();

    // Send email with credentials
    const subject = "Your Account Has Been Created";
    const text = `An admin has created your account.

Login Credentials:
Email: ${email}
Password: ${plainPassword}`;

    const html = `
      <p>Hello ${firstname || 'User'},</p>
      <p>An admin has created your account.</p>
      <p><strong>Login Credentials:</strong></p>
      <ul>
        <li><strong>Email:</strong> ${email}</li>
        <li><strong>Password:</strong> ${plainPassword}</li>
      </ul>
      <p>We recommend you log in and change your password.</p>
    `;

    await utils.sendEmail(email, subject, text, html);

    res.status(201).json({ message: 'User created and email sent.' });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error.' });
  }
});






module.exports = router;