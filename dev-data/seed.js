const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../src/models/userModel');
const Tour = require('../src/models/tourModel');
const Booking = require('../src/models/bookingModel');

dotenv.config({ path: './.env' });

const DB = process.env.DATABASE || 'mongodb://127.0.0.1:27017/tourmarket';

const addDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
};

const importData = async () => {
  try {
    await mongoose.connect(DB);

    await Booking.deleteMany();
    await Tour.deleteMany();
    await User.deleteMany();

    const admin = await User.create({
      name: 'Admin',
      email: 'admin@tourmarket.local',
      role: 'admin',
      password: 'test1234',
      passwordConfirm: 'test1234',
    });

    const author = await User.create({
      name: 'Олена Тур',
      email: 'author@tourmarket.local',
      role: 'author',
      password: 'test1234',
      passwordConfirm: 'test1234',
    });

    const user = await User.create({
      name: 'Іван Мандрівник',
      email: 'user@tourmarket.local',
      role: 'user',
      birthDate: '1998-04-12',
      password: 'test1234',
      passwordConfirm: 'test1234',
    });

    const tours = await Tour.create([
      {
        title: 'Вікенд у Карпатах',
        summary: 'Дводенний тур з легким трекінгом, вечерею біля вогню і краєвидами.',
        description:
          'Підійде для тих, хто хоче швидко перезавантажитись. У програмі: переїзд, поселення, прогулянка маршрутом, вечеря, ранкова кава з видом на гори.',
        price: 3400,
        startDate: addDays(18),
        endDate: addDays(20),
        minAge: 14,
        maxGroupSize: 12,
        difficulty: 'easy',
        city: 'Карпати',
        author: author.id,
        startLocation: {
          type: 'Point',
          coordinates: [24.0297, 49.8397],
          address: 'Львів, головний вокзал',
        },
      },
      {
        title: 'Каяки на Дністрі',
        summary: 'Активний водний маршрут для невеликої групи з інструктором.',
        description:
          'Маршрут розрахований на людей з базовою фізичною підготовкою. У вартість входить спорядження, інструктаж і супровід.',
        price: 2800,
        startDate: addDays(35),
        endDate: addDays(36),
        minAge: 18,
        maxGroupSize: 8,
        difficulty: 'medium',
        city: 'Дністер',
        author: author.id,
        startLocation: {
          type: 'Point',
          coordinates: [25.7357, 48.6747],
          address: 'Заліщики',
        },
      },
      {
        title: 'Одеса без поспіху',
        summary: 'Міський тур з морем, двориками, локальною їжею і прогулянками.',
        description:
          'Спокійний формат для тих, хто хоче побачити місто не тільки з туристичних листівок. Будуть екскурсії, вільний час і вечір біля моря.',
        price: 4600,
        startDate: addDays(52),
        endDate: addDays(55),
        minAge: 0,
        maxGroupSize: 16,
        difficulty: 'easy',
        city: 'Одеса',
        author: author.id,
        startLocation: {
          type: 'Point',
          coordinates: [30.7233, 46.4825],
          address: 'Одеса, залізничний вокзал',
        },
      },
    ]);

    await Booking.create({
      user: user.id,
      tour: tours[0].id,
    });

    console.log('Seed data imported');
    console.log('Admin:', admin.email, '/ test1234');
    console.log('Author:', author.email, '/ test1234');
    console.log('User:', user.email, '/ test1234');
    process.exit();
  } catch (err) {
    console.log(err);
    process.exit(1);
  }
};

const deleteData = async () => {
  try {
    await mongoose.connect(DB);
    await Booking.deleteMany();
    await Tour.deleteMany();
    await User.deleteMany();
    console.log('Data deleted');
    process.exit();
  } catch (err) {
    console.log(err);
    process.exit(1);
  }
};

if (process.argv.includes('--delete')) {
  deleteData();
} else {
  importData();
}
