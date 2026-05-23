const multer = require('multer');
const sharp = require('sharp');
const Tour = require('../models/tourModel');
const Booking = require('../models/bookingModel');
const APIFeatures = require('../utils/apiFeatures');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const multerStorage = multer.memoryStorage();

const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image')) {
    cb(null, true);
  } else {
    cb(new AppError('Можна завантажувати тільки зображення', 400), false);
  }
};

const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

const normalizeTourBody = (req) => {
  const body = { ...req.body };
  const hasLatitude = body.latitude !== undefined && body.latitude !== '';
  const hasLongitude = body.longitude !== undefined && body.longitude !== '';
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);

  if (hasLatitude && hasLongitude && Number.isFinite(latitude) && Number.isFinite(longitude)) {
    body.startLocation = {
      type: 'Point',
      coordinates: [longitude, latitude],
      address: body.address || body.city,
    };
  } else if (
    !body.startLocation ||
    !Array.isArray(body.startLocation.coordinates) ||
    body.startLocation.coordinates.length !== 2
  ) {
    delete body.startLocation;
  }

  delete body.latitude;
  delete body.longitude;
  delete body.address;

  return body;
};

const canManageTour = (req, tour) =>
  req.user.role === 'admin' || String(tour.author._id || tour.author) === String(req.user._id);

exports.uploadTourImages = upload.fields([
  { name: 'coverImage', maxCount: 1 },
  { name: 'images', maxCount: 5 },
]);

exports.resizeTourImages = catchAsync(async (req, res, next) => {
  if (!req.files || (!req.files.coverImage && !req.files.images)) return next();

  if (req.files.coverImage) {
    req.body.coverImage = `tour-${req.user.id}-${Date.now()}-cover.jpeg`;
    await sharp(req.files.coverImage[0].buffer)
      .resize(1200, 800)
      .toFormat('jpeg')
      .jpeg({ quality: 85 })
      .toFile(`public/img/tours/${req.body.coverImage}`);
  }

  if (req.files.images) {
    req.body.images = [];

    await Promise.all(
      req.files.images.map(async (file, i) => {
        const filename = `tour-${req.user.id}-${Date.now()}-${i + 1}.jpeg`;

        await sharp(file.buffer)
          .resize(1200, 800)
          .toFormat('jpeg')
          .jpeg({ quality: 85 })
          .toFile(`public/img/tours/${filename}`);

        req.body.images.push(filename);
      }),
    );
  }

  return next();
});

exports.getAllTours = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(Tour.find(), req.query).filter().sort().limitFields().paginate();
  const tours = await features.query;

  res.status(200).json({
    status: 'success',
    results: tours.length,
    data: {
      tours,
    },
  });
});

exports.getTour = catchAsync(async (req, res, next) => {
  const tour = await Tour.findById(req.params.id);

  if (!tour) return next(new AppError('Тур не знайдено', 404));

  res.status(200).json({
    status: 'success',
    data: {
      tour,
    },
  });
});

exports.createTour = catchAsync(async (req, res, next) => {
  const body = normalizeTourBody(req);
  body.author = req.user.id;

  const newTour = await Tour.create(body);

  res.status(201).json({
    status: 'success',
    data: {
      tour: newTour,
    },
  });
});

exports.createTourFromForm = catchAsync(async (req, res, next) => {
  const body = normalizeTourBody(req);
  body.author = req.user.id;

  await Tour.create(body);
  res.status(201).redirect('/author/tours?created=true');
});

exports.updateTour = catchAsync(async (req, res, next) => {
  const tour = await Tour.findById(req.params.id).select('+active');

  if (!tour) return next(new AppError('Тур не знайдено', 404));
  if (!canManageTour(req, tour)) return next(new AppError('Можна редагувати тільки свої тури', 403));

  const body = normalizeTourBody(req);
  delete body.author;

  const updatedTour = await Tour.findByIdAndUpdate(req.params.id, body, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    status: 'success',
    data: {
      tour: updatedTour,
    },
  });
});

exports.deleteTour = catchAsync(async (req, res, next) => {
  const tour = await Tour.findById(req.params.id).select('+active');

  if (!tour) return next(new AppError('Тур не знайдено', 404));
  if (!canManageTour(req, tour)) return next(new AppError('Можна видаляти тільки свої тури', 403));

  tour.active = false;
  await tour.save({ validateBeforeSave: false });

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

exports.getTourStats = catchAsync(async (req, res, next) => {
  const stats = await Tour.aggregate([
    {
      $match: { active: { $ne: false } },
    },
    {
      $group: {
        _id: '$difficulty',
        count: { $sum: 1 },
        avgPrice: { $avg: '$price' },
        minPrice: { $min: '$price' },
        maxPrice: { $max: '$price' },
      },
    },
    {
      $sort: { avgPrice: 1 },
    },
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      stats,
    },
  });
});

exports.getToursWithin = catchAsync(async (req, res, next) => {
  const { distance, latlng, unit } = req.params;
  const [lat, lng] = latlng.split(',');

  if (!lat || !lng) {
    return next(new AppError('Вкажи координати у форматі lat,lng', 400));
  }

  const radius = unit === 'mi' ? distance / 3963.2 : distance / 6378.1;
  const tours = await Tour.find({
    startLocation: { $geoWithin: { $centerSphere: [[lng, lat], radius] } },
  });

  res.status(200).json({
    status: 'success',
    results: tours.length,
    data: {
      tours,
    },
  });
});

exports.getTourAvailability = catchAsync(async (req, res, next) => {
  const tour = await Tour.findById(req.params.id);
  if (!tour) return next(new AppError('Тур не знайдено', 404));

  const confirmed = await Booking.countDocuments({
    tour: tour.id,
    status: 'confirmed',
  });

  res.status(200).json({
    status: 'success',
    data: {
      maxGroupSize: tour.maxGroupSize,
      booked: confirmed,
      available: Math.max(tour.maxGroupSize - confirmed, 0),
    },
  });
});
