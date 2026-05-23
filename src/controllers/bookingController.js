const Booking = require('../models/bookingModel');
const Tour = require('../models/tourModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const wantsHtml = (req) => !req.originalUrl.startsWith('/api');

const checkTourRules = async (tour, user) => {
  const confirmed = await Booking.countDocuments({
    tour: tour.id,
    status: 'confirmed',
  });

  if (confirmed >= tour.maxGroupSize) {
    throw new AppError('На цей тур вже немає вільних місць', 400);
  }

  if (tour.minAge && user.age !== null && user.age < tour.minAge) {
    throw new AppError(`На цей тур можна тільки з ${tour.minAge} років`, 403);
  }

  if (tour.minAge && user.age === null) {
    throw new AppError('Для запису на цей тур треба вказати дату народження', 403);
  }
};

exports.createBookingForTour = catchAsync(async (req, res, next) => {
  const tourId = req.params.tourId || req.body.tour;
  const tour = await Tour.findById(tourId);

  if (!tour) return next(new AppError('Тур не знайдено', 404));

  if (req.user.role !== 'user' && req.user.role !== 'admin') {
    return next(new AppError('Записуватись на тури може користувач або адмін', 403));
  }

  if (String(tour.author._id || tour.author) === String(req.user._id)) {
    return next(new AppError('Не можна записатися на свій власний тур', 400));
  }

  await checkTourRules(tour, req.user);

  const booking = await Booking.create({
    tour: tour.id,
    user: req.user.id,
  });

  if (wantsHtml(req)) {
    return res.status(201).redirect(`/tours/${tour.slug}?registered=true`);
  }

  return res.status(201).json({
    status: 'success',
    data: {
      booking,
    },
  });
});

exports.getMyBookings = catchAsync(async (req, res, next) => {
  const bookings = await Booking.find({ user: req.user.id, status: 'confirmed' }).sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: bookings.length,
    data: {
      bookings,
    },
  });
});

exports.getBookingsForMyTours = catchAsync(async (req, res, next) => {
  const tours = await Tour.find({ author: req.user.id }).select('_id');
  const tourIds = tours.map((tour) => tour._id);
  const bookings = await Booking.find({ tour: { $in: tourIds }, status: 'confirmed' }).sort(
    '-createdAt',
  );

  res.status(200).json({
    status: 'success',
    results: bookings.length,
    data: {
      bookings,
    },
  });
});

exports.cancelMyBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);

  if (!booking) return next(new AppError('Бронювання не знайдено', 404));

  const ownsBooking = String(booking.user._id || booking.user) === String(req.user._id);
  if (!ownsBooking && req.user.role !== 'admin') {
    return next(new AppError('Можна скасувати тільки своє бронювання', 403));
  }

  booking.status = 'cancelled';
  await booking.save();

  if (wantsHtml(req)) return res.status(200).redirect('/me?cancelled=true');

  return res.status(200).json({
    status: 'success',
    data: {
      booking,
    },
  });
});
