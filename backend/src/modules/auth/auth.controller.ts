import { Response } from 'express';
import { authService } from './auth.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const authController = {
  async register(req: AuthedRequest, res: Response) {
    const data = await authService.register(req.body);
    res.status(201).json({ success: true, data });
  },

  async login(req: AuthedRequest, res: Response) {
    const data = await authService.login(req.body);
    res.status(200).json({ success: true, data });
  },

  async refresh(req: AuthedRequest, res: Response) {
    const data = await authService.refresh(req.body.refreshToken);
    res.status(200).json({ success: true, data });
  },

  async me(req: AuthedRequest, res: Response) {
    const data = await authService.me(req.user!.userId);
    res.status(200).json({ success: true, data });
  },
};
