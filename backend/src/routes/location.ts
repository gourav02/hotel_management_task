import { Router, Request, Response } from 'express';
import { Types } from 'mongoose';
import { State } from '../models/State';
import { City } from '../models/City';

const router = Router();

/**
 * GET /api/state
 * Returns list of all states for filter dropdowns.
 */
router.get('/state', async (_req: Request, res: Response) => {
  try {
    const states = await State.find().sort({ name: 1 }).lean();
    return res.json({ data: states });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

/**
 * GET /api/city
 * Returns list of cities, optionally filtered by stateId.
 * Query params: stateId
 */
router.get('/city', async (req: Request, res: Response) => {
  try {
    const { stateId } = req.query;
    const filter: Record<string, unknown> = {};
    if (stateId) {
      if (Types.ObjectId.isValid(String(stateId))) {
        filter.stateId = new Types.ObjectId(String(stateId));
      }
    }

    const cities = await City.find(filter).sort({ name: 1 }).lean();
    return res.json({ data: cities });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
