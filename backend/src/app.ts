import express from 'express';
import cors from 'cors';
import morgan from 'morgan';

import usersRouter from './routes/users';
import hotelsRouter from './routes/hotels';
import bookingsRouter from './routes/bookings';
import locationRouter from './routes/location';

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/users', usersRouter);
app.use('/api/hotels', hotelsRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api', locationRouter);

export default app;
