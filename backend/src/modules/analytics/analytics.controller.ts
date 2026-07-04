import { Response } from 'express';
import { analyticsService } from './analytics.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const analyticsController = {
  async dashboard(req: AuthedRequest, res: Response) {
    const data = await analyticsService.getOrganiserDashboard(req.user!.userId);
    res.status(200).json({ success: true, data });
  },
  async eventBreakdown(req: AuthedRequest, res: Response) {
    const data = await analyticsService.getEventBreakdown(req.user!.userId, req.params.eventId);
    res.status(200).json({ success: true, data });
  },
};
