const mongoose = require('mongoose');
const slugify = require('slugify');

const tourSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Тур має мати назву'],
      trim: true,
      maxlength: [90, 'Назва туру має бути коротшою за 90 символів'],
      minlength: [5, 'Назва туру має бути довшою за 5 символів'],
    },
    slug: String,
    summary: {
      type: String,
      required: [true, 'Додай короткий опис'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Вкажи ціну'],
      min: [0, 'Ціна не може бути мінусовою'],
    },
    startDate: {
      type: Date,
      required: [true, 'Вкажи дату початку'],
    },
    endDate: {
      type: Date,
      required: [true, 'Вкажи дату завершення'],
    },
    minAge: {
      type: Number,
      default: 0,
      min: [0, 'Вікове обмеження не може бути мінусовим'],
    },
    maxGroupSize: {
      type: Number,
      required: [true, 'Вкажи кількість місць'],
      min: [1, 'Має бути хоча б одне місце'],
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'easy',
    },
    city: {
      type: String,
      required: [true, 'Вкажи місто або регіон'],
      trim: true,
    },
    startLocation: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: [Number],
      address: String,
    },
    coverImage: {
      type: String,
      default: 'default-tour.svg',
    },
    images: [String],
    ratingsAverage: {
      type: Number,
      default: 4.5,
      min: [1, 'Рейтинг має бути від 1'],
      max: [5, 'Рейтинг має бути до 5'],
      set: (val) => Math.round(val * 10) / 10,
    },
    ratingsQuantity: {
      type: Number,
      default: 0,
    },
    author: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Тур має мати автора'],
    },
    active: {
      type: Boolean,
      default: true,
      select: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      select: false,
    },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

tourSchema.index({ price: 1, startDate: 1 });
tourSchema.index({ slug: 1 });
tourSchema.index({ startLocation: '2dsphere' });
tourSchema.index({ author: 1 });

tourSchema.virtual('durationDays').get(function getDurationDays() {
  if (!this.startDate || !this.endDate) return 1;

  const diff = this.endDate.getTime() - this.startDate.getTime();
  return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1);
});

const hasValidCoordinates = (location) =>
  Array.isArray(location?.coordinates) &&
  location.coordinates.length === 2 &&
  location.coordinates.every((coord) => Number.isFinite(coord));

tourSchema.pre('validate', function removeIncompleteLocation(next) {
  if (!hasValidCoordinates(this.startLocation)) {
    this.startLocation = undefined;
  } else {
    this.startLocation.type = 'Point';
  }

  next();
});

tourSchema.pre('findOneAndUpdate', function removeIncompleteLocationFromUpdate(next) {
  const update = this.getUpdate();
  const location = update.startLocation || update.$set?.startLocation;

  if (location && !hasValidCoordinates(location)) {
    delete update.startLocation;
    if (update.$set) delete update.$set.startLocation;
  }

  next();
});

tourSchema.pre('save', function makeSlug(next) {
  this.slug = slugify(this.title, { lower: true, strict: true });
  next();
});

tourSchema.pre(/^find/, function hideInactive(next) {
  this.find({ active: { $ne: false } });
  next();
});

tourSchema.pre(/^find/, function populateAuthor(next) {
  this.populate({
    path: 'author',
    select: 'name email role',
  });
  next();
});

const Tour = mongoose.model('Tour', tourSchema);

module.exports = Tour;
