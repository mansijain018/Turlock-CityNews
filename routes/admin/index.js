const express = require('express')
const router = express.Router()

const authRoutes = require('./auth/auth')
const postRoutes = require('./post/post')
const reelRoutes = require('./post/reels')
const dashBoardRoutes = require('./dashBoard/dashBoard')
const businessRoutes = require('./businessDirectory/businessDirectory')
const commentRoutes = require('./comment/comment')
const lostpet = require('../admin/post/lostPet')
const forumRoutes = require('./forum/forum')
const reporterRoutes = require('./reporters/reporters')

router.use('/auth', authRoutes)
router.use('/dashboard', dashBoardRoutes)
router.use('/post', postRoutes)
router.use('/reels', reelRoutes)
router.use('/lostpet', lostpet)
router.use('/businessDirectory', businessRoutes)
router.use('/comment', commentRoutes)
router.use('/forum', forumRoutes)
router.use('/reporters', reporterRoutes)


 
module.exports = router
