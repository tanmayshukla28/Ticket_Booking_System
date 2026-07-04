import { Router } from 'express';
import { waitlistController } from './waitlist.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { joinWaitlistSchema } from './waitlist.schema';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();

router.post('/', authenticate, requireRole('CUSTOMER'), validateBody(joinWaitlistSchema), asyncHandler(waitlistController.join));
router.get('/my', authenticate, requireRole('CUSTOMER'), asyncHandler(waitlistController.mine));
router.get('/offer/:token', authenticate, asyncHandler(waitlistController.getOffer));

export default router;
