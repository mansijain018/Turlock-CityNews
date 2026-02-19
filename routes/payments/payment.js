const mongoose = require('mongoose');
const ObjectId = mongoose.Types.ObjectId;
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const handlebars = require('handlebars')
require('dotenv').config();
const { findOneAndUpdate } = require('../../models/User/user');
const User = require('../../models/User/user')
const Subscription = require('../../models/admin/baseSubscription')
const PurchesedBasePlan = require('../../models/User/PurchsedBasePlan')
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const utils = require('../../utils')


router.post('/create-customer', async (req, res) => {
  try {
    const { email, name } = req.body;

    if (!email || !name) {
      return res.status(400).json({ error: 'Email and name are required' });
    }
    const customer = await stripe.customers.create({
      email,
      name,
    });

    // Update the user's stripeCustomerID in the database
    const updatedUser = await User.findOneAndUpdate(
      { email }, // Find user by email
      { $set: { stripeCustomerID: customer.id } },
      { new: true } // Return the updated document
    );

    // Check if the user was found and updated
    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      status: 'success',
      message: 'Customer created successfully',
      customerId: customer.id,
    });
  } catch (error) {
    console.error('Error creating customer:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route to add a card to a customer
router.post('/add-card', async (req, res) => {
  try {
    const { customerId, cardToken } = req.body;

    const card = await stripe.customers.createSource(customerId, {
      source: cardToken,
    });

    res.status(200).json({
      status: 'success',
      message: 'Card added successfully',
      cardId: card.id,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Route to create a payment
router.post('/create-payment', async (req, res) => {
  try {
    const { customerId, amount, currency, cardId } = req.body;

    // Convert amount to the smallest currency unit (e.g., cents for USD)
    const convertedAmount = Math.round(amount * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: convertedAmount,
      currency,
      customer: customerId,
      payment_method: cardId,
      off_session: true,
      confirm: true,
    });

    res.status(201).json({
      status: 'success',
      message: 'Payment successful',
      paymentIntentId: paymentIntent.id,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/get-transaction/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const transaction = await stripe.paymentIntents.list({
      customer: id,
    });;


    const transactionHistory = transaction.data.map((paymentIntent) => ({
      id: paymentIntent.id,
      amount: paymentIntent.amount / 100,
      currency: paymentIntent.currency,
      status: paymentIntent.status,
      method: paymentIntent.payment_method_types[0],
      created: new Date(paymentIntent.created * 1000).toISOString(),
      description: paymentIntent.description || "No description available",
      paymentMethod: paymentIntent.payment_method,
    }));

    res.status(200).json({
      status: 'success',
      message: 'Transaction retrieved successfully',
      transactionHistory,
    });
  } catch (error) {
    console.error('Error retrieving transaction:', error);
    res.status(500).json({ error: error.message });
  }
});


// Route to delete a card from a customer
router.delete('/delete-card', async (req, res) => {
  try {
    const { customerId, cardId } = req.body;
    const deletedCard = await stripe.customers.deleteSource(customerId, cardId);

    res.status(200).json({
      status: 'success',
      message: 'Card deleted successfully',
      cardId: deletedCard.id,
    });
  } catch (error) {
    console.error('Error deleting card:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/get-cardsList', async (req, res) => {
  try {
    const customerId = req.query.customerId;

    if (!customerId) {
      return res.status(400).json({ error: 'Customer ID is required' });
    }

    const cards = await stripe.customers.listSources(customerId, {
      object: 'card',
    });
    res.status(200).json({
      status: 'success',
      message: 'Cards retrieved successfully',
      cards: cards.data,
    });
  } catch (error) {
    console.error('Error retrieving cards:', error);
    res.status(500).json({ error: error.message });
  }
});


router.post('/buy-subscription', async (req, res) => {
  try {
    const { userId, planId, name, country, phone, email, confirmEmail } = req.body;

    if (!name || !country || !phone || !email || !confirmEmail) {
      return res.status(400).json({ error: 'All fields are required: Name, Country, Phone, Email, Confirm Email' });
    }

    if (email !== confirmEmail) {
      return res.status(400).json({ error: 'Email and Confirm Email must match' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    console.log("Received planId:", planId);


    const subscription = await Subscription.findById(planId);

    console.log(subscription);

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    const purchaseData = {
      userId,
      planId,
      amount: subscription.price,
      subscriptionName: subscription.planType,
      duration: subscription.duration || 1,
      name,
      country,
      phone,
      email,
      confirmEmail,
    };


    const purchaseRecord = await PurchesedBasePlan.create(purchaseData);

    const savedData = await purchaseRecord.save();

    await User.findByIdAndUpdate(userId, {
      $set: {
        isSubscribed: true,
        subscriptionPlan: planId,
        subscriptionStartDate: new Date(),
        subscriptionEndDate: new Date(Date.now() + (subscription.duration || 1) * 30 * 24 * 60 * 60 * 1000),
      },
    });

    const templatePath = path.join(__dirname, '../User/templates/subscriptionTemplate.hbs');
    const source = fs.readFileSync(templatePath, 'utf-8');
    const template = handlebars.compile(source);
    const htmlContent = template({
      name,
      country,
      phone,
      email,
      confirmEmail,
      subscriptionName: subscription.planType,
      duration: subscription.duration || 1,
    });
    const textContent = `Hello ${name},\n\nThank you for subscribing to ${subscription.planType}.\n\nBest regards,\n Team Turlock-News`;

    await utils.sendEmail(
      email,
      `Subscription Confirmation`,
      textContent,
      htmlContent
    );

    res.status(200).json({
      status: 'success',
      message: 'Subscription purchased successfully',
      data: {
        ...savedData._doc,
        name,
        country,
        phone,
        email,
        confirmEmail,
      },
    });

  } catch (error) {
    console.error('Error purchasing subscription:', error.message || error);
    res.status(500).json({ error: 'An error occurred while purchasing the subscription' });
  }
});

// router.post('/buy-subscription', async (req, res) => {
//   try {
//     const { userId, planId, name, country, phone, email, confirmEmail } = req.body;




//     console.log("Received planId:", planId);

//     if (!mongoose.Types.ObjectId.isValid(planId)) {
//       console.error("Invalid planId format:", planId);
//       return res.status(400).json({ error: "Invalid subscription ID" });
//     }

//     if (!name || !country || !phone || !email || !confirmEmail) {
//       return res.status(400).json({ error: 'All fields are required: Name, Country, Phone, Email, Confirm Email' });
//     }

//     if (email !== confirmEmail) {
//       return res.status(400).json({ error: 'Email and Confirm Email must match' });
//     }

//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ error: 'User not found' });
//     }



//     //const subscription = await Subscription.findById(planId);
//     //console.log(subscription);

//     const rawSubscription = await mongoose.connection.db
//       .collection('basesubscriptions') // collection name
//       .findOne({ _id: new ObjectId(planId) });



//     console.log("Subscription from raw query:", rawSubscription);







//     if (!rawSubscription) {
//       return res.status(404).json({ error: "Subscription not found in raw MongoDB query" });
//     }

//     const purchaseData = {
//       userId,
//       planId,
//       amount: subscription.price,
//       subscriptionName: subscription.planType,
//       duration: subscription.duration || 1,
//       name,
//       country,
//       phone,
//       email,
//       confirmEmail,
//     };


//     const purchaseRecord = await PurchesedBasePlan.create(purchaseData);

//     const savedData = await purchaseRecord.save();

//     await User.findByIdAndUpdate(userId, {
//       $set: {
//         isSubscribed: true,
//         subscriptionPlan: planId,
//         subscriptionStartDate: new Date(),
//         subscriptionEndDate: new Date(Date.now() + (subscription.duration || 1) * 30 * 24 * 60 * 60 * 1000),
//       },
//     });

//     const templatePath = path.join(__dirname, '../User/templates/subscriptionTemplate.hbs');
//     const source = fs.readFileSync(templatePath, 'utf-8');
//     const template = handlebars.compile(source);
//     const htmlContent = template({
//       name,
//       country,
//       phone,
//       email,
//       confirmEmail,
//       subscriptionName: subscription.planType,
//       duration: subscription.duration || 1,
//     });
//     const textContent = `Hello ${name},\n\nThank you for subscribing to ${subscription.planType}.\n\nBest regards,\n Team Turlock-News`;

//     await utils.sendEmail(
//       email,
//       `Subscription Confirmation`,
//       textContent,
//       htmlContent
//     );

//     res.status(200).json({
//       status: 'success',
//       message: 'Subscription purchased successfully',
//       data: {
//         ...savedData._doc,
//         name,
//         country,
//         phone,
//         email,
//         confirmEmail,
//       },
//     });

//   } catch (error) {
//     console.error('Error purchasing subscription:', error); // Log the full error
//     res.status(500).json({
//       error: 'An error occurred while purchasing the subscription',
//       details: error.message
//     });
//   }
// });


//get subscription details by id





router.get('/subscription-details/:subscription_id', async (req, res) => {
  try {
    const userId = req.user._id;
    console.log('Fetching subscriptions for userId:', userId);
    const subscription_id = req.params.subscription_id;

    const user = await User.findById(userId);
    if (!user) {
      console.log('User not found');
      return res.status(404).json({ error: 'User not found' });
    }

    const subscriptions = await User.findOne({ _id: userId, subscriptionPlan: subscription_id })
      .populate({
        path: 'subscriptionPlan',
        select: 'planType price features',
      })
      .exec();


    res.status(200).json({
      status: 'success',
      message: 'Subscriptions retrieved successfully',
      data: subscriptions,
    });

  } catch (error) {
    console.error('Error retrieving subscription details:', error);
    res.status(500).json({ error: 'An error occurred while fetching subscription details' });
  }
});


router.post('/cancel-subscription', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.isSubscribed || !user.subscriptionPlan) {
      return res.status(400).json({ error: 'No active subscription found to cancel' });
    }

    await User.findByIdAndUpdate(userId, {
      $set: {
        isSubscribed: false,
        subscriptionPlan: null,
        subscriptionStartDate: null,
        subscriptionEndDate: null,
      },
    });

    await PurchesedBasePlan.updateMany(
      { userId: userId, planId: user.subscriptionPlan },
      { $set: { isCancelled: true, cancelledAt: new Date() } }
    );

    const templatePath = path.join(__dirname, '../User/templates/subscriptionCancelTemplate.hbs');
    const source = fs.readFileSync(templatePath, 'utf-8');
    const template = handlebars.compile(source);
    const htmlContent = template({
      name: user.name,
      country: user.country,
      phone: user.phone,
      email: user.email,
      confirmEmail: user.email,
      subscriptionName: user.subscriptionPlan.planType,
      duration: user.subscriptionPlan.duration || 1,
    });
    const textContent = `Hello ${user.name},\n\nYour subscription to ${user.subscriptionPlan.planType} has been cancelled.\n\nBest regards,\n Team Turlock-News`;
    await utils.sendEmail(
      user.email,
      `Subscription Cancellation`,
      textContent,
      htmlContent
    );

    res.status(200).json({
      status: 'success',
      message: 'Subscription cancelled successfully',
    });

  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ error: 'An error occurred while cancelling the subscription' });
  }
});


// upgrade Subs
router.post('/upgrade-subscription', async (req, res) => {
  try {
    const { userId, newPlanId, name, country, phone, email, confirmEmail } = req.body;

    if (!userId || !newPlanId || !name || !country || !phone || !email || !confirmEmail) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const user = await User.findById(userId);
    const newPlan = await Subscription.findById(newPlanId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (!newPlan) {
      return res.status(404).json({ error: 'New subscription plan not found' });
    }

    if (user.subscriptionPlan?.toString() === newPlanId) {
      return res.status(400).json({ error: 'The new plan is the same as the current plan' });
    }

    const newEndDate = new Date(
      Date.now() + (newPlan.duration || 1) * 30 * 24 * 60 * 60 * 1000
    );


    await User.findByIdAndUpdate(userId, {
      $set: {
        subscriptionPlan: newPlanId,
        subscriptionStartDate: new Date(),
        subscriptionEndDate: newEndDate,
      },
    });

    const upgradedSubscription = await PurchesedBasePlan.create({
      userId,
      plan: newPlanId,
      amount: newPlan.price,
      subscriptionName: newPlan.planType,
      duration: newPlan.duration || 1,
      name,
      country,
      phone,
      email,
      confirmEmail,
      isUpgrade: true,
      upgradedAt: new Date(),
    });

    const templatePath = path.join(__dirname, '../User/templates/subscriptionUpgradeTemplate.hbs');
    const source = fs.readFileSync(templatePath, 'utf-8');
    const template = handlebars.compile(source);
    const htmlContent = template({
      name,
      country,
      phone,
      email,
      confirmEmail,
      subscriptionName: newPlan.planType,
      duration: newPlan.duration || 1,
    });
    const textContent = `Hello ${name},\n\nYour subscription has been upgraded to ${newPlan.planType}.\n\nBest regards,\n Team Turlock-News`;
    await utils.sendEmail(
      email,
      `Subscription Upgrade`,
      textContent,
      htmlContent
    );

    res.status(200).json({
      status: 'success',
      message: 'Subscription upgraded successfully',
      data: upgradedSubscription,
    });
  } catch (error) {
    console.error('Error upgrading subscription:', error);
    res.status(500).json({ error: 'An error occurred while upgrading the subscription' });
  }
});



module.exports = router;
