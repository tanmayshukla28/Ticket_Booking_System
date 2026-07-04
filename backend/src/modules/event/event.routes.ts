import { Router } from 'express';
import { eventController } from './event.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { createEventSchema } from './event.schema';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();

router.post('/', authenticate, requireRole('ORGANISER'), validateBody(createEventSchema), asyncHandler(eventController.create));
router.get('/', asyncHandler(eventController.list));
router.get('/:id', asyncHandler(eventController.getOne));

export default router;
