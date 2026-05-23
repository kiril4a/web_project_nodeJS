const express = require('express');
const authController = require('../controllers/authController');
const viewController = require('../controllers/viewController');
const tourController = require('../controllers/tourController');
const bookingController = require('../controllers/bookingController');

const router = express.Router();

router.use(authController.isLoggedIn);

router.get('/', viewController.getOverview);
router.get('/tours/:slug', viewController.getTour);

router.get('/login', viewController.getLoginForm);
router.post('/login', authController.login);
router.post('/logout', authController.logout);

router.get('/signup', viewController.getSignupForm);
router.post('/signup', authController.signup);

router.get('/me', authController.protect, viewController.getAccount);
router.post('/bookings/:id/cancel', authController.protect, bookingController.cancelMyBooking);

router.post(
  '/tours/:tourId/register',
  authController.protect,
  authController.restrictTo('user', 'admin'),
  bookingController.createBookingForTour,
);

router.get(
  '/author/tours',
  authController.protect,
  authController.restrictTo('author', 'admin'),
  viewController.getMyTours,
);

router.get(
  '/author/tours/new',
  authController.protect,
  authController.restrictTo('author', 'admin'),
  viewController.getCreateTourForm,
);

router.post(
  '/author/tours',
  authController.protect,
  authController.restrictTo('author', 'admin'),
  tourController.uploadTourImages,
  tourController.resizeTourImages,
  tourController.createTourFromForm,
);

module.exports = router;
