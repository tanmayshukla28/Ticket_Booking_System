import { Response } from 'express';
import { seatmapService } from './seatmap.service';
import { holdSeatWithLock, releaseSeatWithLock } from './seatLock.service';
import { AuthedRequest } from '../../middlewares/auth.middleware';

export const seatmapController = {
  async getSeatMap(req: AuthedRequest, res: Response) {
    const data = await seatmapService.getSeatMap(req.params.eventId);
    res.status(200).json({ success: true, data });
  },

  async holdSeats(req: AuthedRequest, res: Response) {
    const { eventId, showSeatIds } = req.body;
    const userId = req.user!.userId;
    // Hold each seat independently — if one fails (already taken), the others
    // still succeed; frontend reports per-seat results so the user can adjust.
    const results = await Promise.allSettled(
      showSeatIds.map((id: string) => holdSeatWithLock(id, userId, eventId))
    );
    const held = results
      .map((r, i) => (r.status === 'fulfilled' ? { showSeatId: showSeatIds[i], seat: r.value } : null))
      .filter(Boolean);
    const failed = results
      .map((r, i) => (r.status === 'rejected' ? { showSeatId: showSeatIds[i], reason: (r as any).reason.message } : null))
      .filter(Boolean);

    res.status(held.length > 0 ? 200 : 409).json({ success: held.length > 0, held, failed });
  },

  async releaseSeat(req: AuthedRequest, res: Response) {
    const { eventId, showSeatId } = req.body;
    const userId = req.user!.userId;
    const released = await releaseSeatWithLock(showSeatId, eventId, userId);
    res.status(200).json({ success: true, data: released });
  },
};
