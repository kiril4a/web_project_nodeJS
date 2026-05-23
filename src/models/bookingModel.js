const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    tour: {
      type: mongoose.Schema.ObjectId,
      ref: 'Tour',
      required: [true, 'Бронювання має бути привязане до туру'],
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Бронювання має бути привязане до користувача'],
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      default: 'confirmed',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

bookingSchema.index(
  { tour: 1, user: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed' } },
);
bookingSchema.index({ user: 1 });
bookingSchema.index({ tour: 1, status: 1 });

bookingSchema.pre(/^find/, function populateBooking(next) {
  this.populate({
    path: 'tour',
    select: 'title slug price startDate endDate city coverImage minAge maxGroupSize',
  }).populate({
    path: 'user',
    select: 'name email birthDate',
  });

  next();
});

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
