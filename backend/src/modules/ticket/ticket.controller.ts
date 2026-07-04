import { Response } from 'express';
import { ticketService } from './ticket.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const ticketController = {
  async getByReference(req: AuthedRequest, res: Response) {
    const data = await ticketService.getTicketByReference(req.params.reference, req.user!.userId);
    res.status(200).json({ success: true, data });
  },
};
