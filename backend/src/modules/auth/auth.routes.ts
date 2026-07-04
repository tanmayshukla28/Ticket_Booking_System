import { Router } from 'express';
import { authController } from './auth.controller';
import { validateBody } from '../../middlewares/validate.middleware';
import { registerSchema, loginSchema, refreshSchema } from './auth.schema';
import { asyncHandler } from '../../middlewares/asyncHandler';
import { authenticate } from '../../middlewares/auth.middleware';

const router = Router();

router.post('/register', validateBody(registerSchema), asyncHandler(authController.register));
router.post('/login', validateBody(loginSchema), asyncHandler(authController.login));
router.post('/refresh', validateBody(refreshSchema), asyncHandler(authController.refresh));
router.get('/me', authenticate, asyncHandler(authController.me));

export default router;
