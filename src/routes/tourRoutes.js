const express = require('express');
const authController = require('../controllers/authController');
const tourController = require('../controllers/tourController');

const router = express.Router();

router.get('/tour-stats', tourController.getTourStats);
router.get('/tours-within/:distance/center/:latlng/unit/:unit', tourController.getToursWithin);

router
  .route('/')
  .get(tourController.getAllTours)
  .post(
    authController.protect,
    authController.restrictTo('author', 'admin'),
    tourController.uploadTourImages,
    tourController.resizeTourImages,
    tourController.createTour,
  );

router.get('/:id/availability', tourController.getTourAvailability);

router
  .route('/:id')
  .get(tourController.getTour)
  .patch(
    authController.protect,
    authController.restrictTo('author', 'admin'),
    tourController.uploadTourImages,
    tourController.resizeTourImages,
    tourController.updateTour,
  )
  .delete(
    authController.protect,
    authController.restrictTo('author', 'admin'),
    tourController.deleteTour,
  );

module.exports = router;
