import request from 'supertest';
import { Types } from 'mongoose';
import app from '../app';
import { User } from '../models/User';
import { Hotel } from '../models/Hotel';
import { State } from '../models/State';
import { City } from '../models/City';
import { Booking, BookingStatus } from '../models/Booking';
import './setup';

let testStateId: Types.ObjectId;
let testCityId: Types.ObjectId;

let userId: string;
let hotelId: string;

const getFutureDate = (daysAhead: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};

beforeEach(async () => {
  const state = await State.create({ name: 'Maharashtra', code: 'MH', country: 'India' });
  const city = await City.create({ name: 'Mumbai', stateId: state._id });
  testStateId = state._id as Types.ObjectId;
  testCityId = city._id as Types.ObjectId;

  const user = await User.create({ name: 'Test User', email: 'test@example.com', phone: '9999999999' });
  const hotel = await Hotel.create({
    name: 'Test Hotel',
    location: 'Test Location',
    cityId: testCityId,
    stateId: testStateId,
    rating: 4,
    amenities: ['WiFi'],
    pricePerNight: 5000,
    isActive: true,
  });
  userId = user._id.toString();
  hotelId = hotel._id.toString();
});

describe('GET /api/bookings/getBookings', () => {
  beforeEach(async () => {
    await Booking.create({
      userId,
      hotelId,
      checkInDate: new Date(getFutureDate(5)),
      numberOfGuests: 2,
      status: BookingStatus.CONFIRMED,
      bookingDate: new Date(),
    });
  });

  it('returns bookings with populated user and hotel', async () => {
    const res = await request(app).get('/api/bookings/getBookings');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].userId).toBeDefined();
    expect(res.body.data[0].hotelId).toBeDefined();
  });

  it('filters by userId', async () => {
    const res = await request(app).get(`/api/bookings/getBookings?userId=${userId}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('filters by status', async () => {
    const res = await request(app).get(`/api/bookings/getBookings?status=${BookingStatus.CONFIRMED}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('returns all bookings when download=true', async () => {
    const res = await request(app).get('/api/bookings/getBookings?download=true');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination).toBeUndefined();
  });
});

describe('POST /api/bookings/createBooking', () => {
  it('creates a booking successfully', async () => {
    const res = await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId,
      checkInDate: getFutureDate(5),
      guestCount: 2,
      requirements: 'Late check-in',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe(BookingStatus.CONFIRMED);
    expect(res.body.data.numberOfGuests).toBe(2);
  });

  it('returns 400 for missing required fields', async () => {
    const res = await request(app).post('/api/bookings/createBooking').send({});
    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it('returns 404 for invalid userId', async () => {
    const res = await request(app).post('/api/bookings/createBooking').send({
      userId: '64a000000000000000000000',
      hotelId,
      checkInDate: getFutureDate(5),
      guestCount: 1,
    });
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/User not found/i);
  });

  it('returns 404 for invalid hotelId', async () => {
    const res = await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId: '64a000000000000000000001',
      checkInDate: getFutureDate(5),
      guestCount: 1,
    });
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/Hotel not found/i);
  });

  it('prevents duplicate booking for same hotel on same day', async () => {
    const checkInDate = getFutureDate(7);
    await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId,
      checkInDate,
      guestCount: 1,
    });

    const res = await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId,
      checkInDate,
      guestCount: 2,
    });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Duplicate booking/i);
  });

  it('prevents booking for past dates', async () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const res = await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId,
      checkInDate: pastDate.toISOString(),
      guestCount: 1,
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/past/i);
  });

  it('allows duplicate booking for same hotel on different days', async () => {
    await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId,
      checkInDate: getFutureDate(5),
      guestCount: 1,
    });

    const res = await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId,
      checkInDate: getFutureDate(6),
      guestCount: 1,
    });
    expect(res.status).toBe(201);
  });

  it('returns 400 for inactive hotel', async () => {
    const inactiveHotel = await Hotel.create({
      name: 'Inactive Hotel',
      location: 'Test',
      cityId: testCityId,
      stateId: testStateId,
      rating: 3,
      amenities: [],
      pricePerNight: 1000,
      isActive: false,
    });
    const res = await request(app).post('/api/bookings/createBooking').send({
      userId,
      hotelId: inactiveHotel._id.toString(),
      checkInDate: getFutureDate(5),
      guestCount: 1,
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not active/i);
  });
});

describe('POST /api/bookings/:bookingId/cancel', () => {
  let bookingId: string;

  beforeEach(async () => {
    const booking = await Booking.create({
      userId,
      hotelId,
      checkInDate: new Date(getFutureDate(5)),
      numberOfGuests: 2,
      status: BookingStatus.CONFIRMED,
      bookingDate: new Date(),
    });
    bookingId = booking._id.toString();
  });

  it('cancels a confirmed booking', async () => {
    const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe(BookingStatus.CANCELLED);
  });

  it('returns 400 when cancelling an already cancelled booking', async () => {
    await request(app).post(`/api/bookings/${bookingId}/cancel`);
    const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already cancelled/i);
  });

  it('returns 400 when cancelling a completed booking', async () => {
    await Booking.findByIdAndUpdate(bookingId, { status: BookingStatus.COMPLETED });
    const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Completed/i);
  });

  it('returns 404 for non-existent booking', async () => {
    const res = await request(app).post('/api/bookings/64a000000000000000000099/cancel');
    expect(res.status).toBe(404);
  });

  it('returns 400 for invalid bookingId', async () => {
    const res = await request(app).post('/api/bookings/invalid-id/cancel');
    expect(res.status).toBe(400);
  });
});
