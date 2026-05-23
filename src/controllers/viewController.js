const Tour = require('../models/tourModel');
const Booking = require('../models/bookingModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const buildTourFilter = (query) => {
  const filter = {};

  if (query.search) {
    filter.$or = [
      { title: { $regex: query.search, $options: 'i' } },
      { city: { $regex: query.search, $options: 'i' } },
      { summary: { $regex: query.search, $options: 'i' } },
    ];
  }

  if (query.city) filter.city = { $regex: query.city, $options: 'i' };
  if (query.difficulty) filter.difficulty = query.difficulty;
  if (query.minAge) filter.minAge = { $lte: query.minAge * 1 };
  if (query.maxPrice) filter.price = { ...filter.price, $lte: query.maxPrice * 1 };
  if (query.minPrice) filter.price = { ...filter.price, $gte: query.minPrice * 1 };
  if (query.fromDate) filter.startDate = { $gte: new Date(query.fromDate) };

  return filter;
};

exports.getOverview = catchAsync(async (req, res, next) => {
  const tours = await Tour.find(buildTourFilter(req.query)).sort('startDate price');

  const counts = await Booking.aggregate([
    { $match: { status: 'confirmed' } },
    { $group: { _id: '$tour', booked: { $sum: 1 } } },
  ]);

  const bookedByTour = counts.reduce((acc, item) => {
    acc[String(item._id)] = item.booked;
    return acc;
  }, {});

  res.status(200).render('overview', {
    title: 'Тури',
    tours,
    bookedByTour,
    query: req.query,
  });
});

exports.getTour = catchAsync(async (req, res, next) => {
  const tour = await Tour.findOne({ slug: req.params.slug });

  if (!tour) return next(new AppError('Тур не знайдено', 404));

  const booked = await Booking.countDocuments({ tour: tour.id, status: 'confirmed' });
  const hasBooking = res.locals.user
    ? await Booking.exists({ tour: tour.id, user: res.locals.user.id, status: 'confirmed' })
    : false;

  res.status(200).render('tour', {
    title: tour.title,
    tour,
    booked,
    available: Math.max(tour.maxGroupSize - booked, 0),
    hasBooking: Boolean(hasBooking),
    registered: req.query.registered === 'true',
  });
});

exports.getLoginForm = (req, res) => {
  res.status(200).render('login', {
    title: 'Вхід',
  });
};

exports.getSignupForm = (req, res) => {
  res.status(200).render('signup', {
    title: 'Реєстрація',
  });
};

exports.getAccount = catchAsync(async (req, res, next) => {
  const bookings = await Booking.find({ user: req.user.id, status: 'confirmed' }).sort('-createdAt');

  res.status(200).render('account', {
    title: 'Мій кабінет',
    bookings,
    cancelled: req.query.cancelled === 'true',
  });
});

exports.getCreateTourForm = (req, res) => {
  res.status(200).render('createTour', {
    title: 'Новий тур',
  });
};

exports.getMyTours = catchAsync(async (req, res, next) => {
  const filter = req.user.role === 'admin' ? {} : { author: req.user.id };
  const tours = await Tour.find(filter).sort('-createdAt');
  const tourIds = tours.map((tour) => tour._id);

  const bookings = await Booking.find({
    tour: { $in: tourIds },
    status: 'confirmed',
  }).sort('-createdAt');

  res.status(200).render('myTours', {
    title: 'Мої тури',
    tours,
    bookings,
    created: req.query.created === 'true',
  });
});
