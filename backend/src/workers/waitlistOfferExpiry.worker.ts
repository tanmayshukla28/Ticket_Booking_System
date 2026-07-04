import cron from 'node-cron';
import { pool, withTransaction } from '../config/database';
import { getIO } from '../config/socket';
import { waitlistService } from '../modules/waitlist/waitlist.service';
import { logger } from '../utils/logger';

/**
 * EXPIRY ESCALATION
 * ---------------------------------------------------------------
 * Sweeps every 20s for OFFERED waitlist entries whose offer_expires_at has
 * passed. For each: mark EXPIRED, release the seat back to AVAILABLE, then
 * recursively call tryAssignNextInLine so the seat cascades to whoever is
 * next in the FIFO queue — repeating indefinitely until either someone
 * claims it in time or the queue is empty.
 */
export function startWaitlistOfferExpiryWorker() {
  cron.schedule('*/20 * * * * *', async () => {
    try {
      const expiredRes = await pool.query(
        `SELECT * FROM waitlist_entries WHERE status = 'OFFERED' AND offer_expires_at < now()`
      );

      for (const entry of expiredRes.rows) {
        const seatId = entry.offered_show_seat_id;

        await withTransaction(async (client) => {
          await client.query(`UPDATE waitlist_entries SET status = 'EXPIRED' WHERE id = $1`, [entry.id]);
          await client.query(
            `UPDATE show_seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL, version = version + 1
             WHERE id = $1 AND held_by = $2`,
            [seatId, entry.customer_id]
          );
        });

        getIO().to(`event:${entry.event_id}`).emit('seat_status_changed', { showSeatId: seatId, status: 'AVAILABLE' });
        logger.info(`Waitlist offer expired for entry ${entry.id}, cascading to next in line`);

        // Cascade: offer the same seat to whoever is now first in the FIFO queue
        await waitlistService.tryAssignNextInLine(entry.event_id, entry.category_id, seatId);
      }
    } catch (err) {
      logger.error('Waitlist offer expiry sweep failed', err);
    }
  });

  logger.info('Waitlist offer expiry worker started');
}
