import { Response } from 'express';
import { eventService } from './event.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const eventController = {
  async create(req: AuthedRequest, res: Response) {
    const event = await eventService.createEvent(req.user!.userId, req.body);
    res.status(201).json({ success: true, data: event });
  },
  async list(req: AuthedRequest, res: Response) {
    const { category, date, venueId } = req.query as Record<string, string>;
    const events = await eventService.listEvents({ category, date, venueId });
    res.status(200).json({ success: true, data: events });
  },
  async getOne(req: AuthedRequest, res: Response) {
    const data = await eventService.getEventDetail(req.params.id);
    res.status(200).json({ success: true, data });
  },
};
