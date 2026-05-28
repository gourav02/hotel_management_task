import request from 'supertest';
import app from '../app';
import { User } from '../models/User';
import './setup';

describe('GET /api/users/getUserList', () => {
  beforeEach(async () => {
    await User.insertMany([
      { name: 'Alice Johnson', email: 'alice@example.com', phone: '9876543210' },
      { name: 'Bob Smith', email: 'bob@example.com', phone: '9123456789' },
      { name: 'Carol White', email: 'carol@example.com', phone: '9012345678' },
    ]);
  });

  it('returns paginated users', async () => {
    const res = await request(app).get('/api/users/getUserList');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.pagination.total).toBe(3);
  });

  it('paginates correctly', async () => {
    const res = await request(app).get('/api/users/getUserList?page=1&limit=2');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination.totalPages).toBe(2);
  });

  it('searches by name', async () => {
    const res = await request(app).get('/api/users/getUserList?search=Alice');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Alice Johnson');
  });

  it('searches by email', async () => {
    const res = await request(app).get('/api/users/getUserList?search=bob@');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].email).toBe('bob@example.com');
  });

  it('searches by phone', async () => {
    const res = await request(app).get('/api/users/getUserList?search=9012345678');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('returns empty when no match', async () => {
    const res = await request(app).get('/api/users/getUserList?search=nonexistent');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
    expect(res.body.pagination.total).toBe(0);
  });
});
