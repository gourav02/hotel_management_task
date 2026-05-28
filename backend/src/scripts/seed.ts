import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { Hotel } from '../models/Hotel';
import { Booking, BookingStatus } from '../models/Booking';
import { State } from '../models/State';
import { City } from '../models/City';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hotel_task';

const states = [
  { name: 'Maharashtra' },
  { name: 'Karnataka' },
  { name: 'Tamil Nadu' },
  { name: 'Delhi' },
  { name: 'Rajasthan' },
];

const cities = [
  { name: 'Mumbai', state: 'Maharashtra' },
  { name: 'Pune', state: 'Maharashtra' },
  { name: 'Bangalore', state: 'Karnataka' },
  { name: 'Mysore', state: 'Karnataka' },
  { name: 'Chennai', state: 'Tamil Nadu' },
  { name: 'Coimbatore', state: 'Tamil Nadu' },
  { name: 'New Delhi', state: 'Delhi' },
  { name: 'Jaipur', state: 'Rajasthan' },
  { name: 'Udaipur', state: 'Rajasthan' },
];

const users = [
  { name: 'Alice Johnson', email: 'alice@example.com', phone: '9876543210', address: '12 MG Road, Mumbai' },
  { name: 'Bob Smith', email: 'bob@example.com', phone: '9123456789', address: '45 Park Street, Pune' },
  { name: 'Carol White', email: 'carol@example.com', phone: '9012345678', address: '78 Brigade Road, Bangalore' },
  { name: 'David Lee', email: 'david@example.com', phone: '8901234567', address: '101 Anna Salai, Chennai' },
  { name: 'Eva Green', email: 'eva@example.com', phone: '8812345678', address: '22 Rajpath, Delhi' },
];

const hotels = [
  {
    name: 'The Grand Mumbai',
    location: '10 Marine Drive',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    rating: 5,
    amenities: ['WiFi', 'Pool', 'Spa', 'Gym'],
    pricePerNight: 8500,
    description: 'Luxury hotel on Marine Drive',
    isActive: true,
  },
  {
    name: 'Pune Palace Hotel',
    location: '55 FC Road',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    rating: 4,
    amenities: ['WiFi', 'Restaurant', 'Bar'],
    pricePerNight: 4500,
    isActive: true,
  },
  {
    name: 'Bangalore Silicon Inn',
    location: '200 Outer Ring Road',
    city: 'Bangalore',
    state: 'Karnataka',
    country: 'India',
    rating: 4,
    amenities: ['WiFi', 'Gym', 'Conference Room'],
    pricePerNight: 5000,
    isActive: true,
  },
  {
    name: 'Chennai Coastal Resort',
    location: '5 East Coast Road',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    rating: 3,
    amenities: ['WiFi', 'Beach Access', 'Pool'],
    pricePerNight: 3200,
    isActive: true,
  },
  {
    name: 'Delhi Heritage Haveli',
    location: '7 Chandni Chowk',
    city: 'New Delhi',
    state: 'Delhi',
    country: 'India',
    rating: 5,
    amenities: ['WiFi', 'Spa', 'Rooftop Restaurant'],
    pricePerNight: 9000,
    isActive: true,
  },
  {
    name: 'Jaipur Royal Stay',
    location: '3 Amber Road',
    city: 'Jaipur',
    state: 'Rajasthan',
    country: 'India',
    rating: 4,
    amenities: ['WiFi', 'Heritage Tour', 'Pool'],
    pricePerNight: 4000,
    isActive: false,
  },
];

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  // Clear existing data
  await Promise.all([
    User.deleteMany({}),
    Hotel.deleteMany({}),
    Booking.deleteMany({}),
    State.deleteMany({}),
    City.deleteMany({}),
  ]);

  // Insert seed data
  const [insertedStates, insertedCities, insertedUsers, insertedHotels] = await Promise.all([
    State.insertMany(states),
    City.insertMany(cities),
    User.insertMany(users),
    Hotel.insertMany(hotels),
  ]);

  console.log(`Seeded ${insertedStates.length} states`);
  console.log(`Seeded ${insertedCities.length} cities`);
  console.log(`Seeded ${insertedUsers.length} users`);
  console.log(`Seeded ${insertedHotels.length} hotels`);

  // Create sample bookings
  const futureDate1 = new Date();
  futureDate1.setDate(futureDate1.getDate() + 5);

  const futureDate2 = new Date();
  futureDate2.setDate(futureDate2.getDate() + 10);

  const futureDate3 = new Date();
  futureDate3.setDate(futureDate3.getDate() + 15);

  const bookings = [
    {
      userId: insertedUsers[0]._id,
      hotelId: insertedHotels[0]._id,
      checkInDate: futureDate1,
      numberOfGuests: 2,
      status: BookingStatus.CONFIRMED,
      bookingDate: new Date(),
      specialRequests: 'Sea view room preferred',
    },
    {
      userId: insertedUsers[1]._id,
      hotelId: insertedHotels[1]._id,
      checkInDate: futureDate2,
      numberOfGuests: 1,
      status: BookingStatus.CONFIRMED,
      bookingDate: new Date(),
    },
    {
      userId: insertedUsers[2]._id,
      hotelId: insertedHotels[2]._id,
      checkInDate: futureDate3,
      numberOfGuests: 3,
      status: BookingStatus.CANCELLED,
      bookingDate: new Date(),
    },
    {
      userId: insertedUsers[0]._id,
      hotelId: insertedHotels[3]._id,
      checkInDate: futureDate2,
      numberOfGuests: 2,
      status: BookingStatus.COMPLETED,
      bookingDate: new Date(),
    },
  ];

  const insertedBookings = await Booking.insertMany(bookings);
  console.log(`Seeded ${insertedBookings.length} bookings`);

  await mongoose.disconnect();
  console.log('Seed completed successfully!');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
