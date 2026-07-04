import { Response } from 'express';
import { bookingService } from './booking.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const bookingController = {
  async confirm(req: AuthedRequest, res: Response) {
    const data = await bookingService.confirmBooking(req.user!.userId, req.body);
    res.status(201).json({ success: true, data });
  },
  async myBookings(req: AuthedRequest, res: Response) {
    const data = await bookingService.listMyBookings(req.user!.userId);
    res.status(200).json({ success: true, data });
  },
  async cancel(req: AuthedRequest, res: Response) {
    const data = await bookingService.cancelBooking(req.user!.userId, req.params.id);
    res.status(200).json({ success: true, data });
  },
};
