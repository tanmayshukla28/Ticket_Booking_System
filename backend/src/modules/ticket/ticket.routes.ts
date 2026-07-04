import { Router } from 'express';
import { ticketController } from './ticket.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { asyncHandler } from '../../middlewares/asyncHandler';

const router = Router();
router.get('/:reference', authenticate, asyncHandler(ticketController.getByReference));
export default router;
