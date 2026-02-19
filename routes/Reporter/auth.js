const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
require('dotenv').config()
const Reporter = require('../../models/Reporter/reporters.js')
const path = require('path');
const fs = require('fs');
const handlebars = require('handlebars')
const cryptoJs = require('crypto-js')
const utils = require('../../utils')
const jwt = require('jsonwebtoken')
const config = require('../../config')
const { upload, getCloudFrontUrl } = require('../../services/multer');
const { profile } = require('console');

router.post('/send-otp', async (req, res) => {
    try {
        const { countryCode, phone } = req.body;

        if (!phone) {
            return res.status(400).send(utils.createError('Phone number is required'));
        }

        let user = await Reporter.findOne({ phone });
        if (!user) {
            user = new Reporter({ phone });
        }

        const otp = Math.floor(100000 + Math.random() * 900000);
        user.otp = otp;
        await user.save();
        let phoneNumber = `${countryCode}${phone}`
        const smsMessage = `Your Turlock-City News OTP is ${otp}.`;
        console.log("otp",otp)

        utils.sendSMS(phoneNumber, smsMessage);

        res.send(utils.createSuccess(`OTP sent successfully ${otp}`));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});

router.post('/verify-otp', async (req, res) => {
    try {
        const { phone, otp } = req.body;

        if (!phone || !otp) {
            return res.status(400).send(utils.createError('Phone number and OTP are required'));
        }

        const user = await Reporter.findOne({ phone });
        if (!user || String(user.otp) !== String(otp)) {
            return res.status(400).send(utils.createError('Invalid OTP'));
        }

        user.otp = null;
        user.isVerified = true;
        await user.save();

        const payload = {
            phone: user.phone,
            id: user._id,
            type: 'Reporter'
        }

        const token = jwt.sign(payload, config.secret);
        res.send(utils.createSuccess({ user, token }));

    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});



router.post('/register-details', upload.single('profileImage'), async (req, res) => {
    try {
        const id  = req.reporter.id;
        const { fullName, email, ssnNumber, playerId, password, confirmPassword } = req.body;

        const user = await Reporter.findById(id);
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }

        let profileImage = null
        if (req.file) {
            user.profileImage = getCloudFrontUrl(req.file.key)
        }

        user.fullName = fullName;
        user.email = email
        user.ssnNumber = ssnNumber;
        user.playerId = playerId;
        user.isRegisterVerified = true;
        if (password !== confirmPassword) {
            return res.status(400).send(utils.createError('Passwords do not match'));
        }
        if (password) {
            user.password = cryptoJs.SHA256(password).toString();
        }

        await user.save();

        res.send(utils.createSuccess(user));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
}); 




router.post('/login', async (req, res) => {
    try {
        const { email, password ,playerId } = req.body;

        if (!email || !password) {
            return res.status(400).send(utils.createError('Email and password are required'));
        }

        const user = await Reporter.findOne({ email, deleted: false });
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }

        // ❌ Check if reporter is approved
        if (user.status != "Approved") {
            return res.status(403).send(utils.createError('Reporter is not approved yet.'));
        }

        const hashedPassword = cryptoJs.SHA256(password).toString();
        if (hashedPassword !== user.password) {
            return res.status(400).send(utils.createError('Invalid password'));
        }

        const payload = {
            email: user.email,
            id: user._id,
            playerId,
            type: 'Reporter'
        };

        const token = jwt.sign(payload, config.secret);
        res.send(utils.createSuccess({ user, token }));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});

router.get('/profile', async (req, res) => {
    try {
        const { id } = req.reporter;
        const user = await Reporter.findById(id);
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }
        res.send(utils.createSuccess(user));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));subs
    }
});

router.put('/profile', upload.single('profileImage'), async (req, res) => {
    try {
        const { id } = req.reporter;
        const { fullName, email, phone, ssnNumber, playerId } = req.body;

        const user = await Reporter.findById(id);
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }
        let profileImage = null
        if (req.file) {
            user.profileImage = getCloudFrontUrl(req.file.key)
        }

        if (fullName) user.fullName = fullName;
        if (email) user.email = email;
        if (phone) user.phone = phone;
        if (ssnNumber) user.ssnNumber = ssnNumber;
        if (playerId) user.playerId = playerId;

        await user.save();
        res.send(utils.createSuccess('Profile updated successfully'));

    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});


router.put('/change-password', async (req, res) => {
    try {
        const { id } = req.reporter;
        const { oldPassword, newPassword, confirmPassword } = req.body;

        const user = await Reporter.findById(id);
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }

        const hashedOldPassword = cryptoJs.SHA256(oldPassword).toString();
        if (hashedOldPassword !== user.password) {
            return res.status(400).send(utils.createError('Invalid old password'));
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).send(utils.createError('Passwords do not match'));
        }

        user.password = cryptoJs.SHA256(newPassword).toString();
        await user.save();

        res.send(utils.createSuccess('Password changed successfully'));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});


router.post('/send-email-otp', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).send(utils.createError('Email is required'));
        }

        const user = await Reporter.findOne({ email });
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }

        const otp = Math.floor(100000 + Math.random() * 900000);
        user.otp = otp;
        console.log("otp",otp)
        await user.save();

        // Email subject & content
        const subject = "Your OTP Code";
        const text = `Your OTP code is: ${otp}. It will expire in 10 minutes.`;
        const html = `
            <div style="font-family: Arial, sans-serif; text-align: center;">
                <h2>Your OTP Code</h2>
                <p style="font-size: 18px;">Use the following OTP to verify your email:</p>
                <h3 style="color:rgb(255, 60, 0); font-size: 24px; font-weight: bold;">${otp}</h3>
                <p style="font-size: 14px;">This OTP will expire in 10 minutes. Do not share it with anyone.</p>
                <hr>
                <p style="font-size: 12px; color: gray;">If you did not request this, please ignore this email.</p>
            </div>
        `;

        // Send email with formatted OTP
        await utils.sendEmail(user.email, subject, text, html);

        res.send(utils.createSuccess('OTP sent successfully'));
    } catch (error) {
        console.error("Error sending OTP:", error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});

//if otp very than change it to null
router.post('/verify-email-otp', async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).send(utils.createError('Email and OTP are required'));
        }

        const user = await Reporter.findOne({ email });
        if (!user || String(user.otp) !== String(otp)) {
            return res.status(400).send(utils.createError('Invalid OTP'));
        }

        user.otp = null;
        await user.save();

        res.send(utils.createSuccess('OTP verified successfully'));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});

router.post('/reset-password', async (req, res) => {
    try {
        const { email, password, confirmPassword } = req.body;

        if (!email || !password || !confirmPassword) {
            return res.status(400).send(utils.createError('Email, password, and confirm password are required'));
        }

        if (password !== confirmPassword) {
            return res.status(400).send(utils.createError('Passwords do not match'));
        }

        const user = await Reporter.findOne({ email });
        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }

        user.password = cryptoJs.SHA256(password).toString();
        await user.save();

        res.send(utils.createSuccess('Password reset successfully'));
    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});

// router.post('/check-status',async(req,res)=>{
//     try {
//         const { email } = req.body;
//         const user = await Reporter.findOne({email});
//         if (!user) {
//             return res.status(404).send(utils.createSuccess( {status:''}));
//         }
//         const payload = {
//             email: user.email,
//             id: user._id,
//             type: 'Reporter'
//         };
//         const token = jwt.sign(payload, config.secret, { expiresIn: '7d' });
        
        
//         res.send(utils.createSuccess( user, token ));
//     } catch (error) {
//         console.error(error);
//         res.status(500).send(utils.createError('Internal Server Error'));
//     }
// })


router.post('/check-status', async (req, res) => {
    try {
        const { email,socialType } = req.body;
        let user ;
        if (socialType === "apple") {
             user = await Reporter.findOne({socialToken:email})
            if (!user) {
                return res.status(404).send(utils.createSuccess({ status: '' }));
            }       
        }else if(socialType === "google"){
             user = await Reporter.findOne({ email });
            if (!user) {
                return res.status(404).send(utils.createSuccess({ status: '' }));
            }
        }
        const payload = {
            email: user.email,
            id: user._id,
            type: 'Reporter'
        };
        const token = jwt.sign(payload, config.secret);
        const response = {
            token,
            id: user._id,
            fullName: user.fullName,
            email: user.email,
            isSocial: user.isSocial,
            playerId: user.playerId,
            status: user.status,
            profileImage: user.profileImage
        }

        return res.send(utils.createSuccess(response));
        }
    catch (error) {
        console.error('Error checking reporter status:', error);
        return res.status(500).send(utils.createError('Internal Server Error'));
    }
});


router.post('/social-signUp', async (request, response) => {
    const { fullName, email, phone, profileImage, isSocial, socialToken, socialType, playerId, ssnNumber } = request.body;


    const existingUser = await Reporter.findOne({ email });

    if (existingUser) {
        const payload = {
            id: existingUser._id,
            firstName: existingUser.firstName,
            lastName: existingUser.lastName,
            type: 'Reporter',
        };

        const token = jwt.sign(payload, config.secret);

        return response.status(200).send(utils.createSuccess({
            token,
            id: existingUser._id,
            fullName: existingUser.fullName,
            email: existingUser.email,
            isSocial: existingUser.isSocial,
            playerId: existingUser.playerId,
            status: existingUser.status
        }));
    }

    const newUser = new Reporter()
    newUser.fullName = fullName;
    newUser.email = email;
    newUser.phone = phone;
    newUser.profileImage = profileImage;
    newUser.isRegisterVerified = true;
    newUser.isSocial = isSocial;
    newUser.socialToken = socialToken;
    newUser.socialType = socialType;
    newUser.playerId = playerId;
    newUser.ssnNumber = ssnNumber;


    await newUser.save();

    const payload = {
        phone: newUser.phone,
        id: newUser._id,
        type: 'Reporter'
    }

    const token = jwt.sign(payload, config.secret);


    response.status(200).send(utils.createSuccess({
        token,
        id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,

    }))
})


router.get('/social-signup/check', async (req, res) => {
    try {
        const { email } = req.query;

        if (!email) {
            return res.status(400).send(utils.createError('Email is required'));
        }

        const user = await Reporter.findOne({ email });

        if (!user) {
            return res.status(404).send(utils.createError('User not found'));
        }

        if (user.socialType === 'apple') {
            return res.status(200).send(utils.createSuccess({
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                isSocial: user.isSocial,
                socialType: user.socialType,
                status: user.status
            }));
        }

        return res.status(200).send(utils.createSuccess({ message: 'User did not sign up with Apple ID' }));

    } catch (error) {
        console.error(error);
        res.status(500).send(utils.createError('Internal Server Error'));
    }
});


// router.post('/social-signUp', async (request, response) => {
//     try {
//         const { fullName, email, phone, profileImage, isSocial, socialToken, socialType, playerId, ssnNumber } = request.body;

//         console.log('🔥 Incoming Request:', request.body);

//         const existingUser = await Reporter.findOne({ email });

//         if (existingUser) {
//             const payload = {
//                 id: existingUser._id,
//                 fullName: existingUser.fullName,
//                 type: 'Reporter'
//             };

//             const token = jwt.sign(payload, config.secret);

//             return response.status(200).send(utils.createSuccess({
//                 token,
//                 id: existingUser._id,
//                 fullName: existingUser.fullName,
//                 email: existingUser.email,
//                 isSocial: existingUser.isSocial,
//                 playerId: existingUser.playerId
//             }));
//         }

//         // ✅ Create User Directly
//         const savedUser = await Reporter.create({
//             fullName,
//             email,
//             phone,
//             profileImage,
//             isSocial,
//             socialToken,
//             socialType,
//             playerId,
//             ssnNumber,
//             isRegisterVerified:true
//         });

//         console.log('✅ User saved successfully:', savedUser);

//         const payload = {
//             phone: savedUser.phone,
//             id: savedUser._id,
//             type: 'Reporter'
//         };

//         const token = jwt.sign(payload, config.secret);

//         response.status(200).send(utils.createSuccess({
//             token,
//             id: savedUser._id,
//             fullName: savedUser.fullName,
//             email: savedUser.email
//         }));
//     } catch (error) {
//         console.error('❌ Error:', error);

//         if (error.code === 11000) {
//             return response.status(400).send(utils.createError('Email already exists'));
//         }

//         response.status(500).send(utils.createError(`Failed to save user: ${error.message}`));
//     }
// });



module.exports = router