import { Router } from 'express';
import { venueController } from './venue.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { createVenueSchema } from './venue.schema';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();

router.post('/', authenticate, requireRole('ADMIN'), validateBody(createVenueSchema), asyncHandler(venueController.create));
router.get('/', asyncHandler(venueController.list));
router.get('/:id', asyncHandler(venueController.getOne));

export default router;
