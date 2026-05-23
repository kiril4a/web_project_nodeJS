const crypto = require('crypto');
const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Вкажи ім'я"],
      trim: true,
      maxlength: [60, "Ім'я має бути коротшим за 60 символів"],
    },
    email: {
      type: String,
      required: [true, 'Вкажи email'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: [validator.isEmail, 'Email має неправильний формат'],
    },
    photo: {
      type: String,
      default: 'default-user.jpg',
    },
    role: {
      type: String,
      enum: ['user', 'author', 'admin'],
      default: 'user',
    },
    birthDate: {
      type: Date,
      required: [
        function requireBirthDate() {
          return this.role === 'user';
        },
        'Для користувача треба вказати дату народження',
      ],
    },
    password: {
      type: String,
      required: [true, 'Вкажи пароль'],
      minlength: [8, 'Пароль має містити мінімум 8 символів'],
      select: false,
    },
    passwordConfirm: {
      type: String,
      required: [true, 'Повтори пароль'],
      validate: {
        validator(el) {
          return el === this.password;
        },
        message: 'Паролі не співпадають',
      },
    },
    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
    active: {
      type: Boolean,
      default: true,
      select: false,
    },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

userSchema.virtual('age').get(function getAge() {
  if (!this.birthDate) return null;

  const today = new Date();
  let age = today.getFullYear() - this.birthDate.getFullYear();
  const monthDiff = today.getMonth() - this.birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < this.birthDate.getDate())) {
    age -= 1;
  }

  return age;
});

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();

  this.password = await bcrypt.hash(this.password, 12);
  this.passwordConfirm = undefined;
  next();
});

userSchema.pre('save', function setPasswordChangedAt(next) {
  if (!this.isModified('password') || this.isNew) return next();

  this.passwordChangedAt = Date.now() - 1000;
  next();
});

userSchema.pre(/^find/, function hideInactive(next) {
  this.find({ active: { $ne: false } });
  next();
});

userSchema.methods.correctPassword = async function correctPassword(candidatePassword, userPassword) {
  return bcrypt.compare(candidatePassword, userPassword);
};

userSchema.methods.changedPasswordAfter = function changedPasswordAfter(JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changedTimestamp;
  }

  return false;
};

userSchema.methods.createPasswordResetToken = function createPasswordResetToken() {
  const resetToken = crypto.randomBytes(32).toString('hex');

  this.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  return resetToken;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
