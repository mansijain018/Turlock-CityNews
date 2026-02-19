const express = require('express')
const router = express.Router()
require('dotenv').config();
const turf = require('@turf/turf');
const inside = require('point-in-polygon');
const User = require('../../models/User/user')
const Radius = require('../../models/admin/Radius')
const path = require('path');
const fs = require('fs');
const handlebars = require('handlebars')
const cryptoJs = require('crypto-js')
const utils = require('../../utils')
const jwt = require('jsonwebtoken')
const config = require('../../config')
const { upload, getCloudFrontUrl } = require('../../services/multer')
const Otp = require('../../models/User/otpVerification')



// const admin =
router.post('/check-username', async (req, res) => {
  try {
    const { username } = req.body;

    if (!username) {
      return res.status(400).send(utils.createError('Please provide a username.'));
    }

    const existingUser = await User.findOne({ username });

    if (existingUser) {
      return res.status(200).send(utils.createSuccess({ exists: true, message: 'This username is not available. Try another one.' }));
    } else {
      return res.status(200).send(utils.createSuccess({ exists: false, message: 'Great choice! This username is available.' }));
    }
  } catch (error) {
    console.error('Error checking username:', error);
    res.status(500).send(utils.createError('Something went wrong. Please try again.'));
  }
});

router.post("/send-otp", async (req, res) => {
  try {
    const { email, countryCode, phone } = req.body;
    if (!email && !phone) {
      return res.status(400).send(utils.createError("Email or phone is required."));
    }

    let otp = Math.floor(1000 + Math.random() * 9000);
    let encryptedOtp = cryptoJs.SHA512(otp.toString()).toString();
    let otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

    if (email) {
      const templatePath = path.join(__dirname, "templates", "otpTemplate.hbs");
      const source = fs.readFileSync(templatePath, "utf-8");
      const template = handlebars.compile(source);
      const htmlContent = template({ otp });
      const textContent = `Your OTP for TurlockCityNews verification is ${otp}.`;

      await utils.sendEmail(email, "OTP Verification", textContent, htmlContent);
      await Otp.findOneAndUpdate(
        { email },
        { otp: encryptedOtp, expiresAt: otpExpiry },
        { upsert: true, new: true }
      );

      return res.status(200).send(utils.createSuccess("OTP sent successfully to email.", { Otp }));
    } else if (phone) {
      let phoneWithCountryCode = countryCode + phone;
      utils.sendSMS(phoneWithCountryCode, `Your OTP for TurlockCityNews verification is ${otp}. This code is valid for 5 minutes.`);

      await Otp.findOneAndUpdate(
        { phone },
        { otp: encryptedOtp, expiresAt: otpExpiry },
        { upsert: true, new: true }
      );

      return res.status(200).send(utils.createSuccess(`OTP sent successfully to phone ${otp}.`));
    }
  } catch (error) {
    console.error("Error sending OTP:", error);
    return res.status(500).send(utils.createError("Failed to send OTP."));
  }
});

// router.post("/send-otp", async (req, res) => {

//   try {
//     const { email, countryCode, phone } = req.body;

//     if (!email && !phone) {
//       return res.status(400).json({
//         status: "error",
//         message: "Email or phone is required."
//       });
//     }

//     const otp = Math.floor(1000 + Math.random() * 9000);
//     const encryptedOtp = cryptoJs.SHA512(otp.toString()).toString();
//     const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

//     if (email) {
//       const templatePath = path.join(__dirname, "templates", "otpTemplate.hbs");
//       const source = fs.readFileSync(templatePath, "utf-8");
//       const template = handlebars.compile(source);
//       const htmlContent = template({ otp });
//       const textContent = `Your OTP for TurlockCityNews verification is ${otp}.`;

//       await utils.sendEmail(email, "OTP Verification", textContent, htmlContent);
//       await Otp.findOneAndUpdate(
//         { email },
//         { otp: encryptedOtp, expiresAt: otpExpiry },
//         { upsert: true, new: true }
//       );

//       return res.status(200).json({
//         status: "success",
//         message: "OTP sent successfully to email.",
//         otp
//       });
//     }

//     if (phone) {
//       const phoneWithCountryCode = countryCode + phone;

//       utils.sendSMS(phoneWithCountryCode, `Your OTP for TurlockCityNews verification is ${otp}. This code is valid for 5 minutes.`);

//       await Otp.findOneAndUpdate(
//         { phone },
//         { otp: encryptedOtp, expiresAt: otpExpiry },
//         { upsert: true, new: true }
//       );

//       return res.status(200).json({
//         status: "success",
//         message: "OTP sent successfully to phone.",
//         Otp
//       });
//     }

//   } catch (error) {
//     console.error("Error sending OTP:", error);
//     return res.status(500).json({
//       status: "error",
//       message: "Failed to send OTP."
//     });
//   }
// });


router.post("/verify-otp", async (req, res) => {
  try {
    const { email, phone, otp } = req.body;
    if (!otp) {
      return res.status(400).send(utils.createError("OTP is required."));
    }
    if (!email && !phone) {
      return res.status(400).send(utils.createError("Email or phone is required."));
    }

    let query = email ? { email } : { phone };
    let otpRecord = await Otp.findOne(query);

    if (!otpRecord) {
      return res.status(400).send(utils.createError("OTP not found."));
    }

    if (new Date() > otpRecord.expiresAt) {
      return res.status(400).send(utils.createError("OTP has expired. Please request a new one."));
    }

    let encryptedInputOtp = cryptoJs.SHA512(otp.toString()).toString();
    if (encryptedInputOtp !== otpRecord.otp) {
      return res.status(400).send(utils.createError("Invalid OTP."));
    }

    await Otp.deleteOne(query);

    return res.status(200).send(utils.createSuccess("OTP verified successfully."));
  } catch (error) {
    console.error("Error verifying OTP:", error);
    return res.status(500).send(utils.createError("Failed to verify OTP."));
  }
});

router.post('/signup', async (request, response) => {
  try {
    const { username, email, password, phone, firstName, lastName, streetName, zipCode, playerId } = request.body;

    // Check if the email is already registered
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return response.status(400).send(utils.createError('Email already exists, please use another one'));
    }


    // Create new user
    const newUser = new User({
      username,
      email,
      phone,
      firstName,
      lastName,
      streetName,
      zipCode,
      password: String(cryptoJs.SHA512(password)),
      playerId,
      isAnonymous: false,
    });
    await newUser.save();

    // Generate JWT token
    const payload = {
      id: newUser._id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      type: 'User',
    };
    const token = jwt.sign(payload, config.secret);


    const templatePath = path.join(__dirname, 'templates', 'registerTemplate.hbs');
    const source = fs.readFileSync(templatePath, 'utf-8');
    const template = handlebars.compile(source);


    const htmlContent = template({
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      username: newUser.username,
    });


    const textContent = `Welcome to Turlock News!

Dear ${newUser.firstName} ${newUser.lastName},

We are thrilled to have you as part of the Turlock News community! 🚀 Stay informed with the latest and most reliable news updates.

Your journey with us starts now!

Your account has been created successfully! 🚀

Your username: ${newUser.username}

Visit your dashboard: https://turlockcitynewspaper.com

If you have any questions, feel free to reach out to us at support@turlock-news.com.

Best regards,  
Team Turlock-News`;


    await utils.sendEmail(newUser.email, 'Welcome to Turlock News', textContent, htmlContent);

    // Respond with success
    response.status(200).send(utils.createSuccess({
      token,
      id: newUser._id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
      playerId: newUser.playerId,
      subscriptionPlan: newUser.subscriptionPlan,
      isAnonymous: newUser.isAnonymous, // Optional: expose in response
    }));
  } catch (error) {
    console.error('Signup error:', error);
    response.status(500).send(utils.createError('An error occurred during registration.'));
  }
});




//social Login
// router.post('/socialLogin', async (request, response) => {
//   const { identityToken } = request.body

// })

router.post('/social-signUp', async (request, response) => {
  const { username, firstName, lastName, email, phone, profileImage, isSocial, socialToken, socialType, playerId, streetName, zipCode } = request.body;


  const existingUser = await User.findOne({ email });

  if (existingUser) {
    const payload = {
      id: existingUser._id,
      firstName: existingUser.firstName,
      lastName: existingUser.lastName,
      type: 'User',
    };

    const token = jwt.sign(payload, config.secret);

    return response.status(200).send(utils.createSuccess({
      token,
      id: existingUser._id,
      firstName: existingUser.firstName,
      lastName: existingUser.lastName,
      email: existingUser.email,
      stripeCustomerID: existingUser.stripeCustomerID || '',
      isSocial: existingUser.isSocial,
      playerId: existingUser.playerId,
    }));
  }

  const newUser = new User()
  newUser.username = username
  newUser.firstName = firstName
  newUser.lastName = lastName
  newUser.email = email
  newUser.phone = phone
  newUser.profileImage = profileImage
  newUser.stripeCustomerID = "  " || ''
  newUser.isSocial = isSocial
  newUser.socialToken = socialToken
  newUser.socialType = socialType
  newUser.playerId = playerId
  newUser.streetName = streetName
  newUser.zipCode = zipCode

  await newUser.save();

  const payload = {
    id: newUser._id,
    firstName: newUser.firstName,
    lastName: newUser.lastName,
    type: 'User',
  }

  const token = jwt.sign(payload, config.secret)

  const templatePath = path.join(__dirname, 'templates', 'registerTemplate.hbs');
  const source = fs.readFileSync(templatePath, 'utf-8');
  const template = handlebars.compile(source);


  const htmlContent = template({
    firstName: newUser.firstName,
    lastName: newUser.lastName,
  });


  const textContent = `Welcome to Turlock News!

Dear ${newUser.firstName} ${newUser.lastName},

We are thrilled to have you as part of the Turlock News community! 🚀 Stay informed with the latest and most reliable news updates.

Your journey with us starts now!

Visit your dashboard: https://yourwebsite.com/login

If you have any questions, feel free to reach out to us at support@turlock-news.com.

Best regards,  
Team Turlock-News`;


  await utils.sendEmail(newUser.email, 'Welcome to Turlock News', textContent, htmlContent);


  response.status(200).send(utils.createSuccess({
    token,
    id: newUser._id,
    firstName: newUser.firstName,
    lastName: newUser.lastName,
    username: newUser.username,
    phone: newUser.phone,
    email: newUser.email,
    isSocial: newUser.isSocial,
    playerId: newUser.playerId,
    profileImage: newUser.profileImage,
    streetName: newUser.streetName,
    zipCode: newUser.zipCode,
    stripeCustomerID: newUser.stripeCustomerID,
  }))
})

// check - social signup
router.post('/check-social-signUp', async (request, response) => {
  const { email, socialType } = request.body;

  if (!email) {
    return response.status(400).send(utils.createError('Email is required'));
  }

  try {
    const user = await User.findOne({ email });

    if (user && user.isSocial && user.socialType === socialType) {
      return response.status(200).send(utils.createSuccess({
        exists: true,
      }));
    }

    return response.status(200).send(utils.createSuccess({ exists: false }));
  } catch (error) {
    console.error('Error checking social signup:', error);
    return response.status(500).send(utils.createError('Something went wrong'));
  }
});


// Simple email validation function
function validateEmail(email) {
  // Basic regex for email validation (you can adjust this as needed)
  const re = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@(([^<>()[\]\\.,;:\s@"]+\.)+[^<>()[\]\\.,;:\s@"]{2,})$/i;
  return re.test(String(email).toLowerCase());
}



router.post("/subscribe", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !validateEmail(email)) {
      return res.status(400).json({ status: "error", message: "Invalid email address." });
    }

    // Load and compile Handlebars template
    const templatePath = path.join(__dirname, "templates", "emailTemplateSubscribe.hbs");
    const source = fs.readFileSync(templatePath, "utf-8");
    const template = handlebars.compile(source);

    const htmlContent = template({
      webAppLink: "[https://turlockcitynewspaper.com/home/]",
      mobileAppLinks: "[Download on App Store] | [Get it on Google Play]",
      logoLinks: 'https://www.turlockcitynews.com/wp-content/uploads/2021/04/Untitled-design-4-768x432.png'
    });

    await utils.sendEmail(
      email,
      "Welcome to Turlock City News!",
      "Welcome Email",
      htmlContent
    );

    return res.status(200).json({
      status: "success",
      message: "Subscription successful! A confirmation email has been sent.",
    });
  } catch (error) {
    console.error("Error in subscription:", error);
    return res.status(500).json({
      status: "error",
      message: "An error occurred while processing your subscription.",
      error: error.message,
    });
  }
});


// router.get('/user-profile', async (request, response) => {
//   try {
//     // Extract the user ID from the authenticated token
//     const userId = request.user.id;

//     // Find the user in the database by ID
//     const user = await User.findById(userId)
//       .populate({
//         path: 'subscriptionPlan',
//         select: 'planType price ',
//       })
//       .select('-password');

//     if (!user) {
//       return response.status(400).send(
//         utils.createError('User not found')
//       );
//     }
//     response.status(200).send(
//       utils.createSuccess({
//         id: user._id,
//         firstName: user.firstName,
//         lastName: user.lastName,
//         email: user.email,
//         phone: user.phone,
//         profileImage: user.profileImage,
//         subscriptionPlan: user.subscriptionPlan || null
//       })
//     );
//   } catch (error) {
//     console.error('Error fetching user profile:', error);
//     response.status(500).send(
//       utils.createError('An error occurred while fetching the user profile')
//     );
//   }
// });


router.get('/user-profile', async (req, res) => {
  try {
    // Extract the user ID from the authenticated token
    const userId = req.user.id;

    // Find the user in the database by ID
    const user = await User.findById(userId)
      .populate({
        path: 'subscriptionPlan',
        select: 'planType price',
      })
      .select('-password'); // Exclude password field

    if (!user) {
      return res.status(400).send(
        utils.createError('User not found')
      );
    }

    // Send response with user profile and pushNotifications preference
    res.status(200).send(
      utils.createSuccess({
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email,
        phone: user.phone,
        streetName: user.streetName,
        zipCode: user.zipCode,
        profileImage: user.profileImage,
        subscriptionPlan: user.subscriptionPlan || null,
        pushNotifications: user.pushNotifications,
        isAnonymous: user.isAnonymous,

      })
    );
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).send(
      utils.createError('An error occurred while fetching the user profile')
    );
  }
});



//update profile 

router.put('/update-profile', async (request, response) => {
  try {

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return response.status(401).json({
        status: "error",
        message: "Unauthorized: Token is missing or invalid",
      });
    }
    const token = authHeader.split(' ')[1];
    let decodedToken;
    try {
      decodedToken = jwt.verify(token, config.secret);
    } catch (err) {
      return response.status(401).json({
        status: "error",
        message: "Unauthorized: Invalid token",
      });
    }
    const userId = decodedToken.id;

    const { firstName, lastName, email, phone, password, streetName, zipCode } = request.body;
    console.log('------------------->', request.body)
    if (email) {
      const existingUser = await User.findOne({ email });
      if (existingUser && existingUser._id.toString() !== userId) {
        return response.status(400).json({
          status: "error",
          message: "Email already exists, please use another one",
        });
      }
    }

    // Hash the password if it's being updated
    const hashedPassword = password ? String(cryptoJs.SHA512(password)) : undefined;

    // Update user details using findByIdAndUpdate
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(email && { email }),
        ...(phone && { phone }),
        ...(streetName && { streetName }),
        ...(zipCode && { zipCode }),
        ...(password && { password: hashedPassword }),
      },
      { new: true, runValidators: true } // Return updated doc and validate fields
    ).select('-password'); // Exclude password from the response

    if (!updatedUser) {
      return response.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    // Send the updated user details in the response
    response.status(200).json({
      status: "success",
      data: {
        id: updatedUser._id,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        email: updatedUser.email,
        phone: updatedUser.phone,
        streetName: updatedUser.streetName,
        zipCode: updatedUser.zipCode,
      },
    });
  } catch (error) {
    console.error('Error updating user profile:', error.message);
    response.status(500).json({
      status: "error",
      message: "An error occurred while updating the profile",
    });
  }
});

// user Sigin
router.post('/signin', async (request, response) => {
  try {
    const { email, password, playerId } = request.body;
    console.log('------------------->', request.body)

    // Validate input
    if (!email || !password) {
      return response.status(400).json({
        status: "error",
        message: "Email and password are required.",
      });
    }

    // Find user by email
    const user = await User.findOneAndUpdate({ email },
      {
        $set: {
          playerId: playerId
        },
      },
      { new: true }
    ).populate('subscriptionPlan');

    if (!user) {
      return response.status(401).json({
        status: "error",
        message: "Invalid email or password.",
      });
    }

    // ❗ Add this check
    if (user.status === 'inactive') {
      return response.status(403).json({
        status: "error",
        message: "Your account is deactivated. Please contact support."
      });
    }

    // Verify password
    const hashedPassword = String(cryptoJs.SHA512(password));
    if (hashedPassword !== user.password) {
      return response.status(401).json({
        status: "error",
        message: "Invalid email or password.",
      });
    }
    // ❗ Add this check
    if (user.status === 'inactive') {
      return res.status(403).json({ message: 'Your account is deactivated. Please contact support.' });
    }

    // Generate token
    const payload = {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      type: 'User',
    };
    const token = jwt.sign(payload, config.secret);

    // Send response with token
    return response.status(200).json({
      status: "success",
      data: {
        token,
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        stripeCustomerID: user.stripeCustomerID,
        isSubscribed: user.isSubscribed,
        subscriptionPlan: user.subscriptionPlan,
        subscriptionStartDate: user.subscriptionStartDate,
        subscriptionEndDate: user.subscriptionEndDate,
        playerId: user.playerId,
      },
    });
  } catch (error) {
    console.error("Error during sign-in:", error);
    return response.status(500).json({
      status: "error",
      message: "An error occurred while signing in.",
    });
  }
});


router.delete('/:id', async (request, response) => {
  const { id } = request.params
  const employee = await User.findOne({ _id: id })
  employee.deleted = true
  await employee.save()
  response.send(utils.createSuccess('done'))
})

router.patch('/password/:id', async (request, response) => {
  const { id } = request.params
  const { password } = request.body
  const employee = await User.findOne({ _id: id })
  employee.password = String(cryptoJs.SHA512(password))
  await employee.save()
  response.send(utils.createSuccess('done'))
})

router.get('/', async (request, response) => {
  const employees = await User.find({ deleted: false }).populate(

    'title'
  )
  response.send(utils.createSuccess(employees))
})

router.patch('/password', async (request, response) => {
  const { password } = request.body
  const employee = await User.findOne({ _id: request.employee._id })
  employee.password = String(cryptoJs.SHA512(password))
  await employee.save()
  response.send(utils.createSuccess('done'))
})

//set profile image to admin
router.put('/profileImage', upload.single('profileImage'), async (req, res) => {
  try {
    const id = req.user._id;
    let profileImage = null;

    if (req.file) {
      profileImage = getCloudFrontUrl(req.file.key);
    }
    const data = await User.findOneAndUpdate(
      { _id: id },
      {
        profileImage
      }
    )
    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ message: 'An error occurred while fetching the categories.' });
  }
})

router.patch('/updateProfile', upload.single('profileImage'), async (req, res) => {
  try {
    const { firstName, lastName, email, facebookAccount, googleAccount, streetName, zipCode, } = req.body;
    const id = req.user._id;

    // Get the file path generated by multer-s3
    //const filePath = req.file.location;

    let profileImage = null;

    // ✅ If a file is uploaded, generate CloudFront URL
    if (req.file) {
      profileImage = getCloudFrontUrl(req.file.key);
    }

    // Update user profile in the database with the new profile image URL
    const data = await User.findOneAndUpdate(
      { _id: id },
      {
        firstName,
        lastName,
        email,
        profileImage,
        facebookAccount,
        googleAccount,
        streetName,
        zipCode,
      },
      { new: true } // Return the updated document
    );

    // Return success response with updated user data
    return res.status(200).json(utils.createSuccess(data));
  } catch (error) {
    console.error('Error updating profile:', error);
    return res.status(500).json({ message: 'An error occurred while updating the profile.' });
  }
});


// Route: Forgot Password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email, phoneNumber } = req.body;

    if (!email && !phoneNumber) {
      return res.status(400).json({ error: 'Email or phone number is required' });
    }

    const user = email
      ? await User.findOne({ email })
      : await User.findOne({ phoneNumber });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const resetCode = Math.floor(1000 + Math.random() * 9000); // Random 4-digit code
    const resetCodeExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes expiry

    user.resetCode = resetCode.toString();
    user.resetCodeExpiry = resetCodeExpiry;
    await user.save();

    const templatePath = path.join(__dirname, 'templates', 'otpTemplate.hbs');
    const source = fs.readFileSync(templatePath, 'utf-8');
    const template = handlebars.compile(source);

    const templateData = {
      userName: user.firstName || 'User',
      otpCode: resetCode,
    };

    const htmlContent = template(templateData);
    const textContent = `Hello ${user.firstName || 'User'},\n\nYour One-Time Password (OTP) for resetting your account password is: ${resetCode}\nThis code is valid for 10 minutes.\n\nIf you did not request this, please ignore this email.`;

    if (email) {
      await utils.sendEmail(
        email,
        'Password Reset Verification Code',
        textContent,
        htmlContent
      );
    } else {
      await utils.sendSMS(
        phoneNumber,
        `Your password reset verification code is: ${resetCode}`
      );
    }

    res.status(200).json(utils.createSuccess("OTP sent successfully"));
  } catch (error) {
    console.error('Error sending verification code:', error);
    res.status(500).json({ error: 'Failed to send verification code' });
  }
});




router.post('/verify-code', async (req, res) => {
  try {
    const { email, phoneNumber, code } = req.body;

    // Validate input: ensure either email or phone number is provided
    if (!email && !phoneNumber) {
      return res.status(400).json({ error: 'Email or phone number is required' });
    }

    // Find user by email or phone number
    const user = email
      ? await User.findOne({ email })
      : await User.findOne({ phoneNumber });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Validate the code and expiry
    if (user.resetCode !== code || user.resetCodeExpiry < new Date()) {
      return res.status(200).json({ status: "error", message: 'Invalid or expired verification code' });
    }

    res.status(200).json({ status: "success", message: 'Code verified successfully' });
  } catch (error) {
    console.error('Error verifying code:', error);
    res.status(500).json({ error: 'Failed to verify code' });
  }
});


router.post('/reset-password', async (req, res) => {
  try {
    const { email, phoneNumber, newPassword, confirmPassword } = req.body;

    if (!email && !phoneNumber) {
      return res.status(400).json({ error: 'Email or phone number is required' });
    }

    const user = email
      ? await User.findOne({ email })
      : await User.findOne({ phoneNumber });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const hashedPassword = cryptoJs.SHA512(newPassword).toString();

    user.password = hashedPassword;
    user.resetCode = null;
    user.resetCodeExpiry = null;
    await user.save();

    res.status(200).json({
      message: 'Password updated successfully',
      status: "success"
    });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});



router.post('/change-passwordbyOldpss', async (req, res) => {
  try {
    const { userId, oldPassword, newPassword, confirmNewPassword } = req.body;

    if (!oldPassword || !newPassword || !confirmNewPassword) {
      return res.status(400).json({ error: 'All fields are required: oldPassword, newPassword, confirmNewPassword' });
    }

    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ error: 'New password and confirm password must match' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Ensure the user email is available
    if (!user.email) {
      return res.status(400).json({ error: 'User email is not available' });
    }

    const oldPasswordHash = cryptoJs.SHA512(oldPassword).toString(cryptoJs.enc.Base64);

    const newPasswordHash = cryptoJs.SHA512(newPassword).toString(cryptoJs.enc.Base64);
    user.password = newPasswordHash;
    await user.save();


    const templatePath = path.join(__dirname, 'templates', 'passwordChangeTemplate.hbs');
    const source = fs.readFileSync(templatePath, 'utf-8');
    const template = handlebars.compile(source);

    const templateData = {
      firstName: user.firstName || 'User',
    };

    const htmlContent = template(templateData);
    const textContent = `Hello ${user.firstName || 'User'},\n\nYour password has been successfully changed. If you did not make this change, please contact support immediately.\n\nBest regards,\nTeam Turlock-News`;

    await utils.sendEmail(
      user.email,
      `Your Password Has Been Changed`,
      textContent,
      htmlContent
    );

    res.status(200).json(utils.createSuccess('Password changed successfully. A confirmation email has been sent to your email address.'));
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ error: 'An error occurred while changing the password' });
  }
});




// Get all users (Admin)
// router.get('/admin/users', async (req, res) => {
//   try {
//     // Fetch all users with selected fields
//     const users = await User.find({}, 'firstName lastName email phone createdAt');

//     // If no users are found
//     if (!users || users.length === 0) {
//       return res.status(200).json({
//         status: 'success',
//         message: 'No users found.',
//         data: [],
//       });
//     }

//     // Return the list of users
//     return res.status(200).json({
//       status: 'success',
//       message: 'Users retrieved successfully.',
//       data: users,
//     });
//   } catch (error) {
//     console.error('Error fetching users:', error);
//     return res.status(500).json({
//       status: 'error',
//       message: 'An error occurred while retrieving users.',
//     });
//   }
// });

router.post('/logout', async (req, res) => {
  try {

    const userId = req.user.id;

    if (!userId) {
      return res.status(400).send(utils.createError('User ID is required'));
    }

    // Find the user and remove playerId
    const user = await User.findByIdAndUpdate(
      userId,
      { playerId: null },
      { new: true }
    );

    if (!user) {
      return res.status(404).send(utils.createError('User not found'));
    }

    return res.status(200).send(utils.createSuccess({ message: 'User logged out successfully' }));
  } catch (error) {
    console.error('Logout Error:', error);
    return res.status(500).send(utils.createError('Internal Server Error'));
  }
});



// 🔸 Utility function — place it here, before your routes
function isLocationInRadius(currentLat, currentLng, radiusParams) {
  const tolerance = 0.0001; // Optional: to allow for float precision

  return radiusParams.some(polygon => {
    return polygon.some(coord => {
      return (
        Math.abs(coord.lat - currentLat) < tolerance &&
        Math.abs(coord.lng - currentLng) < tolerance
      );
    });
  });
}

// 🔸 Now your route can use the function below
// router.post('/check-radius', async (req, res) => {
//   const { lat, lng } = req.body;

//   if (!lat || !lng) {
//     return res.status(400).json({ status: 'error', message: 'Latitude and longitude are required' });
//   }

//   try {
//     const allRadii = await Radius.find();

//     for (const radius of allRadii) {
//       if (isLocationInRadius(lat, lng, radius.parameters)) {
//         // You can extract userId from token here and send notification
//         return res.status(200).json({
//           status: 'success',
//           message: `User is within the radius: ${radius.title}`,
//           radiusId: radius._id
//         });
//       }
//     }

//     return res.status(200).json({ status: 'success', message: 'User is outside all defined radii' });

//   } catch (error) {
//     console.error('Error checking radius:', error);
//     return res.status(500).json({ status: 'error', message: 'Internal server error' });
//   }
// });

// router.post('/check-radius', async (req, res) => {
//   const { lat, lng, playerId } = req.body;
//   const userId = req.user?.id; // Make sure auth middleware sets this
//   console.log("userId",userId)
//   if (!lat || !lng || !playerId) {
//     return res.status(400).json({
//       status: 'error',
//       message: 'Latitude, longitude, and playerId are required'
//     });
//   }

//   try {
//     // ✅ Save lat/lng to User model
//     if (userId) {
//       await User.findByIdAndUpdate(userId, { lat, lng });
//     }

//     const allRadii = await Radius.find();

//     for (const radius of allRadii) {
//       if (isLocationInRadius(lat, lng, radius.parameters)) {

//         // ✅ Send OneSignal notification to the provided playerId
//         await utils.sendNotification(
//           radius.createdBy,
//            //allRadii.createdBy,
//           'Admin',
//           userId,
//           "User",
//           [playerId],
//           'radius',
//           'Area Notification',
//           `User is within the radius: ${radius.title}`,
//         );

//         return res.status(200).json({
//           status: 'success',
//           message: `User is within the radius: ${radius.title}`,
//           radiusId: radius._id
//         });
//       }
//     }

//     return res.status(200).json({
//       status: 'success',
//       message: 'User is outside all defined radii'
//     });

//   } catch (error) {
//     console.error('Error checking radius:', error);
//     return res.status(500).json({
//       status: 'error',
//       message: 'Internal server error'
//     });
//   }
// });

router.post('/check-radius', async (req, res) => {
  try {
    const { lat, lng, playerId } = req.body;

    if (!lat || !lng || !playerId) {
      return res.status(400).json({
        status: 'error',
        message: 'Latitude, longitude, and playerId are required',
      });
    }

    const user = req.user;
    const userId = user?._id?.toString();

    const radiusZones = await Radius.find();

    for (const radius of radiusZones) {
      for (const poly of radius.parameters) {
        let coordinates = poly.map(p => [p.lng, p.lat]);

        if (
          coordinates.length > 0 &&
          (coordinates[0][0] !== coordinates[coordinates.length - 1][0] ||
            coordinates[0][1] !== coordinates[coordinates.length - 1][1])
        ) {
          coordinates.push([...coordinates[0]]);
        }

        const polygon = turf.polygon([coordinates]);
        const point = turf.point([lng, lat]);

        const isInside = turf.booleanPointInPolygon(point, polygon);

        const isUserInRadius = radius.userInRadius.includes(userId);

        if (isInside) {
          if (!isUserInRadius) {
            await utils.sendNotification(
              radius.createdBy,
              'Admin',
              userId,
              'User',
              [playerId],
              'radius',
              radius.title,
              radius.description,
              null,
              null,
              'Admin',
              null,
              radius.postMedia
            );

            await Radius.updateOne(
              { _id: radius._id },
              { $addToSet: { userInRadius: userId } }
            );

            return res.status(200).json({
              status: 'success',
              message: `User entered radius: ${radius.title}`,
              radiusId: radius._id,
              notified: true,
            });
          } else {
            // Already inside — no notification
            return res.status(200).json({
              status: 'success',
              message: `User is still inside radius: ${radius.title}`,
              radiusId: radius._id,
              notified: false,
            });
          }
        } else {
          if (isUserInRadius) {
            await Radius.updateOne(
              { _id: radius._id },
              { $pull: { userInRadius: userId } }
            );
          }
        }
      }
    }

    return res.status(200).json({
      status: 'success',
      message: 'User is outside all defined radii',
      notified: false,
    });
  } catch (error) {
    console.error('Error checking radius:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error',
    });
  }
});

// delete - Account
router.delete('/delete-account', async (req, res) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(400).send(utils.createError('User ID is required'));
    }

    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).send(utils.createError('User not found'));
    }

    // Optional: delete user-related data here
    // await Comment.deleteMany({ userId });
    // await Post.deleteMany({ userId });
    // await Notification.deleteMany({ userId });

    return res.status(200).send(utils.createSuccess({ message: 'Account deleted successfully' }));
  } catch (error) {
    console.error('Delete Account Error:', error);
    return res.status(500).send(utils.createError('Internal Server Error'));
  }
});

// Toggle anonymous mode
router.post('/toggle-anonymous', async (req, res) => {
  try {
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ status: "error", message: "User not found" });


    user.isAnonymous = !user.isAnonymous;
    await user.save();

    res.status(200).json({
      status: "success",
      message: `Anonymous mode is now ${user.isAnonymous ? 'enabled' : 'disabled'}`,
      isAnonymous: user.isAnonymous
    });
  } catch (error) {
    console.error('Toggle error:', error);
    res.status(500).json({ status: "error", message: "Something went wrong" });
  }
});




module.exports = router

