import { Router } from 'express';
import { bookingController } from './booking.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { confirmBookingSchema } from './booking.schema';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();

router.post('/', authenticate, requireRole('CUSTOMER'), validateBody(confirmBookingSchema), asyncHandler(bookingController.confirm));
router.get('/my', authenticate, requireRole('CUSTOMER'), asyncHandler(bookingController.myBookings));
router.post('/:id/cancel', authenticate, requireRole('CUSTOMER'), asyncHandler(bookingController.cancel));

export default router;
