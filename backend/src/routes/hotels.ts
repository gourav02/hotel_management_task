import { Router, Request, Response } from 'express';
import { Types } from 'mongoose';
import { Hotel } from '../models/Hotel';
import { getPaginationParams, buildPaginatedResponse } from '../utils/pagination';

const router = Router();

/**
 * GET /api/hotels/getHotelList
 * Fetch hotels with pagination, filtering, and sorting.
 * Query params: search, stateId, cityId, rating, isActive, page, limit, sortField, sortOrder
 */
router.get('/getHotelList', async (req: Request, res: Response) => {
  try {
    const { page, limit, skip, sortField, sortOrder } = getPaginationParams(req, 'createdAt');
    const { search, stateId, cityId, rating, isActive } = req.query;

    const filter: Record<string, unknown> = {};

    if (search) {
      filter.name = new RegExp(String(search), 'i');
    }
    if (stateId && Types.ObjectId.isValid(String(stateId))) {
      filter.stateId = new Types.ObjectId(String(stateId));
    }
    if (cityId && Types.ObjectId.isValid(String(cityId))) {
      filter.cityId = new Types.ObjectId(String(cityId));
    }
    if (rating) {
      filter.rating = Number(rating);
    }
    if (isActive !== undefined && isActive !== '') {
      filter.isActive = isActive === 'true';
    }

    const [data, total] = await Promise.all([
      Hotel.find(filter)
        .populate('cityId', 'name')
        .populate('stateId', 'name')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      Hotel.countDocuments(filter),
    ]);

    return res.json(buildPaginatedResponse(data, total, page, limit));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
