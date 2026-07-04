import { Response } from 'express';
import { venueService } from './venue.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const venueController = {
  async create(req: AuthedRequest, res: Response) {
    const venue = await venueService.createVenue(req.user!.userId, req.body);
    res.status(201).json({ success: true, data: venue });
  },
  async list(req: AuthedRequest, res: Response) {
    const venues = await venueService.listVenues();
    res.status(200).json({ success: true, data: venues });
  },
  async getOne(req: AuthedRequest, res: Response) {
    const data = await venueService.getVenueWithLayout(req.params.id);
    res.status(200).json({ success: true, data });
  },
};
