import { Router, Request, Response } from 'express';
import { User } from '../models/User';
import { getPaginationParams, buildPaginatedResponse } from '../utils/pagination';

const router = Router();

/**
 * GET /api/users/getUserList
 * Fetch users with pagination, filtering, and sorting.
 * Query params: search, page, limit, sortField, sortOrder
 */
router.get('/getUserList', async (req: Request, res: Response) => {
  try {
    const { page, limit, skip, sortField, sortOrder } = getPaginationParams(req, 'createdAt');
    const { search } = req.query;

    const filter: Record<string, unknown> = {};
    if (search) {
      const regex = new RegExp(String(search), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const [data, total] = await Promise.all([
      User.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.json(buildPaginatedResponse(data, total, page, limit));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
