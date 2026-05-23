const express = require('express');
const authController = require('../controllers/authController');
const bookingController = require('../controllers/bookingController');

const router = express.Router();

router.use(authController.protect);

router.get('/my', bookingController.getMyBookings);
router.get(
  '/author',
  authController.restrictTo('author', 'admin'),
  bookingController.getBookingsForMyTours,
);
router.post(
  '/tours/:tourId',
  authController.restrictTo('user', 'admin'),
  bookingController.createBookingForTour,
);
router.patch('/:id/cancel', bookingController.cancelMyBooking);

module.exports = router;
