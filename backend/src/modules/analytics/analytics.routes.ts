import { Router } from 'express';
import { analyticsController } from './analytics.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();
router.get('/dashboard', authenticate, requireRole('ORGANISER'), asyncHandler(analyticsController.dashboard));
router.get('/events/:eventId', authenticate, requireRole('ORGANISER'), asyncHandler(analyticsController.eventBreakdown));
export default router;
