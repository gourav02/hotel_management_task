import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Types } from 'mongoose';
import { Booking, BookingStatus } from '../models/Booking';
import { User } from '../models/User';
import { Hotel } from '../models/Hotel';
import { getPaginationParams, buildPaginatedResponse } from '../utils/pagination';

const router = Router();

/**
 * GET /api/bookings/getBookings
 * Fetch bookings with populated user and hotel details, pagination, filtering, and sorting.
 * Query params: userId, hotelId, status, checkInFrom, checkInTo, download, page, limit, sortField, sortOrder
 */
router.get('/getBookings', async (req: Request, res: Response) => {
  try {
    const { userId, hotelId, status, checkInFrom, checkInTo, download } = req.query;
    const isDownload = download === 'true';

    const filter: Record<string, unknown> = {};

    if (userId) filter.userId = new Types.ObjectId(String(userId));
    if (hotelId) filter.hotelId = new Types.ObjectId(String(hotelId));
    if (status !== undefined && status !== '') filter.status = Number(status);

    if (checkInFrom || checkInTo) {
      const dateFilter: Record<string, Date> = {};
      if (checkInFrom) dateFilter.$gte = new Date(String(checkInFrom));
      if (checkInTo) dateFilter.$lte = new Date(String(checkInTo));
      filter.checkInDate = dateFilter;
    }

    if (isDownload) {
      const allData = await Booking.find(filter)
        .populate('userId', 'name email phone')
        .populate('hotelId', 'name city state')
        .sort({ checkInDate: -1 })
        .lean();
      return res.json({ data: allData });
    }

    const { page, limit, skip, sortField, sortOrder } = getPaginationParams(req, 'checkInDate');

    const [data, total] = await Promise.all([
      Booking.find(filter)
        .populate('userId', 'name email phone')
        .populate('hotelId', 'name city state')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      Booking.countDocuments(filter),
    ]);

    return res.json(buildPaginatedResponse(data, total, page, limit));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

/**
 * POST /api/bookings/createBooking
 * Create new booking with validations.
 * Body: { userId, hotelId, checkInDate, guestCount, requirements }
 */
router.post(
  '/createBooking',
  [
    body('userId').notEmpty().withMessage('userId is required').isMongoId().withMessage('Invalid userId'),
    body('hotelId').notEmpty().withMessage('hotelId is required').isMongoId().withMessage('Invalid hotelId'),
    body('checkInDate').notEmpty().withMessage('checkInDate is required').isISO8601().withMessage('Invalid checkInDate'),
    body('guestCount')
      .notEmpty()
      .withMessage('guestCount is required')
      .isInt({ min: 1 })
      .withMessage('guestCount must be at least 1'),
    body('requirements').optional().isString(),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { userId, hotelId, checkInDate, guestCount, requirements } = req.body;

    try {
      // Check user and hotel exist
      const [user, hotel] = await Promise.all([
        User.findById(userId),
        Hotel.findById(hotelId),
      ]);

      if (!user) return res.status(404).json({ message: 'User not found' });
      if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
      if (!hotel.isActive) return res.status(400).json({ message: 'Hotel is not active' });

      // Rule: Should not allow booking post 9pm for the next date
      const now = new Date();
      const checkIn = new Date(checkInDate);

      // Normalize checkIn to start of day
      const checkInDay = new Date(checkIn);
      checkInDay.setHours(0, 0, 0, 0);

      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);

      const tomorrowStart = new Date(todayStart);
      tomorrowStart.setDate(tomorrowStart.getDate() + 1);

      const isNextDay =
        checkInDay.getTime() === tomorrowStart.getTime();

      const currentHour = now.getHours();

      if (isNextDay && currentHour >= 21) {
        return res.status(400).json({
          message: 'Booking for the next day is not allowed after 9 PM',
        });
      }

      // Prevent booking for past dates
      if (checkInDay < todayStart) {
        return res.status(400).json({ message: 'Check-in date cannot be in the past' });
      }

      // Rule: No duplicate booking for same hotel on the same day
      const existingBooking = await Booking.findOne({
        userId: new Types.ObjectId(userId),
        hotelId: new Types.ObjectId(hotelId),
        checkInDate: {
          $gte: checkInDay,
          $lt: new Date(checkInDay.getTime() + 24 * 60 * 60 * 1000),
        },
        status: { $ne: BookingStatus.CANCELLED },
      });

      if (existingBooking) {
        return res.status(409).json({
          message: 'Duplicate booking: You already have a booking at this hotel for the same day',
        });
      }

      const booking = await Booking.create({
        userId: new Types.ObjectId(userId),
        hotelId: new Types.ObjectId(hotelId),
        checkInDate: checkIn,
        numberOfGuests: guestCount,
        specialRequests: requirements,
        status: BookingStatus.CONFIRMED,
        bookingDate: new Date(),
      });

      const populated = await booking.populate([
        { path: 'userId', select: 'name email phone' },
        { path: 'hotelId', select: 'name city state' },
      ]);

      return res.status(201).json({ data: populated });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
);

/**
 * POST /api/bookings/:bookingId/cancel
 * Cancel a user booking.
 */
router.post('/:bookingId/cancel', async (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;

    if (!Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid bookingId' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status === BookingStatus.CANCELLED) {
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }

    if (booking.status === BookingStatus.COMPLETED) {
      return res.status(400).json({ message: 'Completed bookings cannot be cancelled' });
    }

    booking.status = BookingStatus.CANCELLED;
    await booking.save();

    return res.json({ message: 'Booking cancelled successfully', data: booking });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
