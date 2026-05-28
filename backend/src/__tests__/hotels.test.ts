import request from 'supertest';
import { Types } from 'mongoose';
import app from '../app';
import { Hotel } from '../models/Hotel';
import { State } from '../models/State';
import { City } from '../models/City';
import './setup';

let stateId1: Types.ObjectId;
let stateId2: Types.ObjectId;
let cityId1: Types.ObjectId;
let cityId2: Types.ObjectId;
let cityId3: Types.ObjectId;

describe('GET /api/hotels/getHotelList', () => {
  beforeEach(async () => {
    const [s1, s2] = await State.insertMany([{ name: 'Maharashtra' }, { name: 'Karnataka' }]);
    stateId1 = s1._id as Types.ObjectId;
    stateId2 = s2._id as Types.ObjectId;

    const [c1, c2, c3] = await City.insertMany([
      { name: 'Mumbai', stateId: stateId1 },
      { name: 'Bangalore', stateId: stateId2 },
      { name: 'Pune', stateId: stateId1 },
    ]);
    cityId1 = c1._id as Types.ObjectId;
    cityId2 = c2._id as Types.ObjectId;
    cityId3 = c3._id as Types.ObjectId;

    await Hotel.insertMany([
      { name: 'The Grand Mumbai', location: '10 Marine Drive', cityId: cityId1, stateId: stateId1, rating: 5, amenities: ['WiFi'], pricePerNight: 8500, isActive: true },
      { name: 'Bangalore Inn', location: '200 Outer Ring Road', cityId: cityId2, stateId: stateId2, rating: 3, amenities: ['WiFi'], pricePerNight: 3000, isActive: false },
      { name: 'Pune Palace', location: '3 FC Road', cityId: cityId3, stateId: stateId1, rating: 4, amenities: ['WiFi', 'Spa'], pricePerNight: 5000, isActive: true },
    ]);
  });

  it('returns all hotels with pagination', async () => {
    const res = await request(app).get('/api/hotels/getHotelList');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.pagination.total).toBe(3);
  });

  it('filters by stateId', async () => {
    const res = await request(app).get(`/api/hotels/getHotelList?stateId=${stateId1.toString()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });

  it('filters by cityId', async () => {
    const res = await request(app).get(`/api/hotels/getHotelList?cityId=${cityId2.toString()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('filters by rating', async () => {
    const res = await request(app).get('/api/hotels/getHotelList?rating=4');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].rating).toBe(4);
  });

  it('filters by isActive=true', async () => {
    const res = await request(app).get('/api/hotels/getHotelList?isActive=true');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.every((h: { isActive: boolean }) => h.isActive)).toBe(true);
  });

  it('filters by isActive=false', async () => {
    const res = await request(app).get('/api/hotels/getHotelList?isActive=false');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].isActive).toBe(false);
  });

  it('searches by hotel name', async () => {
    const res = await request(app).get('/api/hotels/getHotelList?search=Pune');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Pune Palace');
  });
});
