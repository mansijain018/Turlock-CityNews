const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const cors = require('cors');
const mongoose = require('mongoose');
const config = require('./config');
const jwt = require('jsonwebtoken');
const utils = require('./utils');
const Admin = require('./models/admin/admin');
const User = require('./models/User/user');
const Reporter = require('./models/Reporter/reporters');
const { pathToSkip, dynamicPathToSkip } = require('./authExemptPaths');

require('dotenv').config();

mongoose.set('strictQuery', false);
mongoose
  .connect(config.db, {})
  .then(() => {
    console.log('Successfully connected to database');
  })
  .catch((err) => {
    console.log('Database connection failed. Exiting now... ' + err);
  });

const app = express();

app.use(cors());
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.use(async (req, res, next) => {
  if (pathToSkip.includes(req.url) || dynamicPathToSkip.some((pattern) => pattern.test(req.url))) {
    console.log("--------------------->")
    return next();
  }

  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send(utils.createError('Token missing or malformed'));
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).send(utils.createError('Token missing'));
  }

  try {
    const payload = jwt.verify(token, config.secret);

    if (payload['type'] === 'Admin') {
      const admin = await Admin.findById({ _id: payload.id });
      if (!admin) {
        return res.status(404).send(utils.createError('Admin account does not exist'));
      }
      req.admin = admin;
    } else if (payload['type'] === 'User') {
      const user = await User.findOne({ _id: payload.id });
      if (!user) {
        return res.status(404).send(utils.createError('User account does not exist'));
      }
      req.user = user;
    }
    else if (payload['type'] === 'Reporter') {
      const reporter = await Reporter.findOne({ _id: payload.id });
      if (!reporter) {
        return res.status(404).send(utils.createError('Reporter account does not exist'));
      }
      req.reporter = reporter;
    }

    next();
  } catch (ex) {
    console.log(ex);
    return res.status(401).send(utils.createError('Invalid token'));
  }
});

const userRoutes = require('./routes/User/index');
const adminRoutes = require('./routes/admin/index');
const paymentRoutes = require('./routes/payments/payment');
const reporterRoutes = require('./routes/Reporter/index');
const notificationRoutes = require('./routes/notification');


app.use('/user', userRoutes);
app.use('/admin', adminRoutes);
app.use('/reporter', reporterRoutes);
app.use('/notification', notificationRoutes);
app.use('/user/payment', paymentRoutes);

module.exports = app;
