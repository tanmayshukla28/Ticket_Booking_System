import { Response } from 'express';
import { waitlistService } from './waitlist.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const waitlistController = {
  async join(req: AuthedRequest, res: Response) {
    const { eventId, categoryId } = req.body;
    const data = await waitlistService.joinWaitlist(req.user!.userId, eventId, categoryId);
    res.status(201).json({ success: true, data });
  },
  async mine(req: AuthedRequest, res: Response) {
    const data = await waitlistService.myWaitlistEntries(req.user!.userId);
    res.status(200).json({ success: true, data });
  },
  async getOffer(req: AuthedRequest, res: Response) {
    const data = await waitlistService.getOfferByToken(req.params.token);
    res.status(200).json({ success: true, data });
  },
};
