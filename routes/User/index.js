const express = require('express')
const router = express.Router()

const authRoutes = require('./auth')
const homepageRoutes = require('./homepage')
const lostPetRoutes = require('./lostpet')
const profile= require('./profile')
const obituaries = require('./obituaries')
const forumRoutes = require('./forum')
const businessRoutes = require('./businessDirectory')

router.use('/auth', authRoutes)  
router.use('/',homepageRoutes)
router.use('/lostpet',lostPetRoutes)
router.use('/profile',profile)
router.use('/obituaries',obituaries)
router.use('/forum', forumRoutes)
router.use('/businessDirectory', businessRoutes)

module.exports = router
 