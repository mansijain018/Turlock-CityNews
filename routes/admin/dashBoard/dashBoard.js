const express = require('express')
const router = express.Router()
const utils = require('../../../utils')
const Comment = require('../../../models/post/comment')
const Lostpet = require('../../../models/User/lostpet')
const Post = require('../../../models/post/post');
const User = require('../../../models/User/user');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);


const getTotalRevenueFromStripe = async () => {
  try {
    let totalRevenue = 0;
    let hasMore = true;
    let startingAfter = null;

    while (hasMore) {
      const payments = await stripe.paymentIntents.list({
        limit: 100,
        starting_after: startingAfter,
      });

      payments.data.forEach(payment => {
        if (payment.status === 'succeeded') {
          totalRevenue += payment.amount_received / 100; // Stripe amount is in cents
        }
      });

      // Check if there are more payments to fetch
      hasMore = payments.has_more;
      if (hasMore) {
        startingAfter = payments.data[payments.data.length - 1].id;
      }
    }

    return totalRevenue;
  } catch (error) {
    console.error('Error fetching Stripe payments:', error);
    return 0;
  }
};

const getMonthlyRevenueFromStripe = async () => {
  try {
    let hasMore = true;
    let startingAfter = null;
    let monthlyRevenue = {};

    while (hasMore) {
      const payments = await stripe.paymentIntents.list({
        limit: 100,
        starting_after: startingAfter,
      });

      payments.data.forEach((payment) => {
        if (payment.status === "succeeded") {
          const date = new Date(payment.created * 1000); // Convert Unix timestamp to Date
          const month = date.toLocaleString("en-US", { month: "short" }); // Get month abbreviation (e.g., "Jan")

          // Accumulate revenue by month
          monthlyRevenue[month] = (monthlyRevenue[month] || 0) + payment.amount_received / 100; // Convert cents to dollars
        }
      });

      hasMore = payments.has_more;
      if (hasMore) {
        startingAfter = payments.data[payments.data.length - 1].id;
      }
    }

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
    const formattedRevenue = months.map((month) => ({
      month,
      revenue: monthlyRevenue[month] || 0,
    }));

    return formattedRevenue;
  } catch (error) {
    console.error("Error fetching Stripe payments:", error);
    return [];
  }
};


// API to get total users, total revenue, total subscribed users, and total post views
router.get('/dashBoard-stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalRevenue = await getTotalRevenueFromStripe();
    const totalSubscribedUsers = await User.countDocuments({ isSubscribed: true });
    const monthlyRevenue = await getMonthlyRevenueFromStripe();


    const totalPostViews = await Post.aggregate([
      { $unwind: '$postViews' }, // Unwind postViews array
      { $group: { _id: null, totalViews: { $addToSet: '$postViews' } } }, // Get unique users
      { $project: { totalViews: { $size: '$totalViews' } } } // Get count of unique users
    ]);
    const totalViews = totalPostViews[0] ? totalPostViews[0].totalViews : 0;

    const monthlyUserCounts = await User.aggregate([
      {
        $group: {
          _id: { $month: "$createdAt" }, // Group by month 
          users: { $sum: 1 }
        }
      },
      { $sort: { "_id": 1 } } // Sort by month
    ]);

    const monthsMap = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
    const monthlyUserData = Array(12).fill(0).map((_, index) => ({
      month: monthsMap[index],
      users: monthlyUserCounts.find(m => m._id === index + 1)?.users || 0
    }));

    res.status(200).json({
      status: 'success',
      totalUsers,
      totalRevenue,
      totalSubscribedUsers,
      totalPostViews: totalViews,
      monthlyUserCounts: monthlyUserData,
      monthlyRevenue
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'An error occurred while fetching dashboard stats.' });
  }
});




router.get('/recent-activity', async (req, res) => {
  try {
    const recentUsers = await User.find({})
    .populate({
      path: 'subscriptionPlan', 
      select: 'planType',
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('firstName lastName email createdAt profileImage subscriptionPlan ')

      


    const recentPosts = await Post.find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .select('postTitle postContent createdAt postViews postLikes postType'); // Adjust fields as needed


    const charges = await stripe.charges.list({
      limit: 10,
    });

    const recentTransactions = charges.data.map((charge) => ({
      id: charge.id,
      amount: charge.amount / 100, // Convert from cents to dollars
      currency: charge.currency,
      paymentMethod: charge.payment_method_details?.type, // Payment method type (e.g., card, bank transfer)
      cardDetails: charge.payment_method_details?.card
        ? {
          brand: charge.payment_method_details.card.brand,
          last4: charge.payment_method_details.card.last4,
        }
        : null,
      status: charge.status,
      createdAt: new Date(charge.created * 1000).toISOString(), // Convert Unix timestamp to ISO string
    }));



    res.status(200).json({
      status: 'success',
      data: {
        recentUsers,
        recentPosts,
        recentTransactions,
      },
    });
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred while fetching recent activity.',
    });
  }
});

module.exports = router;

