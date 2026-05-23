const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'dev-secret-change-me', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const wantsHtml = (req) => !req.originalUrl.startsWith('/api');

const createSendToken = (user, statusCode, req, res) => {
  const token = signToken(user._id);
  const cookieDays = process.env.JWT_COOKIE_EXPIRES_IN * 1 || 7;

  const cookieOptions = {
    expires: new Date(Date.now() + cookieDays * 24 * 60 * 60 * 1000),
    httpOnly: true,
    sameSite: 'lax',
  };

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    cookieOptions.secure = true;
  }

  res.cookie('jwt', token, cookieOptions);
  user.password = undefined;

  if (wantsHtml(req)) {
    const redirectTo = user.role === 'author' ? '/author/tours' : '/';
    return res.status(statusCode).redirect(redirectTo);
  }

  return res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

exports.signup = catchAsync(async (req, res, next) => {
  const allowedRoles = ['user', 'author'];
  const requestedRole = allowedRoles.includes(req.body.role) ? req.body.role : 'user';

  const newUser = await User.create({
    name: req.body.name,
    email: req.body.email,
    role: requestedRole,
    birthDate: req.body.birthDate || undefined,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
  });

  return createSendToken(newUser, 201, req, res);
});

exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Вкажи email і пароль', 400));
  }

  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError('Невірний email або пароль', 401));
  }

  return createSendToken(user, 200, req, res);
});

exports.logout = (req, res) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });

  if (wantsHtml(req)) return res.status(200).redirect('/');

  return res.status(200).json({ status: 'success' });
};

exports.protect = catchAsync(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (!token || token === 'loggedout') {
    return next(new AppError('Спочатку увійди в акаунт', 401));
  }

  const decoded = await promisify(jwt.verify)(
    token,
    process.env.JWT_SECRET || 'dev-secret-change-me',
  );

  const currentUser = await User.findById(decoded.id);
  if (!currentUser) {
    return next(new AppError('Користувача з цього токена вже не існує', 401));
  }

  if (currentUser.changedPasswordAfter(decoded.iat)) {
    return next(new AppError('Пароль змінено після видачі токена. Увійди ще раз.', 401));
  }

  req.user = currentUser;
  res.locals.user = currentUser;
  return next();
});

exports.isLoggedIn = async (req, res, next) => {
  if (!req.cookies.jwt || req.cookies.jwt === 'loggedout') return next();

  try {
    const decoded = await promisify(jwt.verify)(
      req.cookies.jwt,
      process.env.JWT_SECRET || 'dev-secret-change-me',
    );

    const currentUser = await User.findById(decoded.id);
    if (!currentUser) return next();

    if (currentUser.changedPasswordAfter(decoded.iat)) return next();

    res.locals.user = currentUser;
    return next();
  } catch (err) {
    return next();
  }
};

exports.restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('У тебе немає прав для цієї дії', 403));
    }

    return next();
  };
