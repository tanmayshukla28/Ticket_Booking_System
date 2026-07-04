import { Router } from 'express';
import { seatmapController } from './seatmap.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { holdSeatsSchema } from './seatmap.schema';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();

router.get('/:eventId', asyncHandler(seatmapController.getSeatMap));
router.post('/hold', authenticate, requireRole('CUSTOMER'), validateBody(holdSeatsSchema), asyncHandler(seatmapController.holdSeats));
router.post('/release', authenticate, requireRole('CUSTOMER'), asyncHandler(seatmapController.releaseSeat));

export default router;
