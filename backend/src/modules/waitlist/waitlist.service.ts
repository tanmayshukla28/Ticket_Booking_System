import { withTransaction, pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';
import { env } from '../../config/env';
import { sendMail } from '../../config/mailer';
import { getIO } from '../../config/socket';
import { v4 as uuidv4 } from 'uuid';

/**
 * WAITLIST — STRICT FIFO
 * ---------------------------------------------------------------
 * Queue order is enforced purely by `joined_at ASC` on rows with
 * status = 'WAITING', scoped per (event, category). A partial index
 * (see schema.sql: idx_waitlist_fifo) keeps this lookup O(log n) even
 * with large waitlists.
 *
 * AUTO-ASSIGNMENT FLOW
 * When a booking is cancelled, booking.service calls tryAssignNextInLine
 * with the exact seat that just freed up. We SELECT ... FOR UPDATE SKIP
 * LOCKED on the oldest WAITING row for that category so concurrent
 * cancellations in the same category never race to offer the same seat
 * to two different waitlisted customers.
 *
 * TIME-LIMITED OFFER + ESCALATION
 * The chosen customer's entry moves to OFFERED with an offer_token and
 * offer_expires_at (now + WAITLIST_OFFER_TTL_SECONDS). We re-HELD the
 * seat under a synthetic hold owned by that customer so nobody else can
 * grab it while they decide, and send them an email with a link
 * containing the offer_token. If they don't complete checkout before
 * expiry, the waitlistOfferExpiry worker auto-evicts them (status=EXPIRED)
 * and recursively offers the same seat to the next WAITING entry.
 */

export const waitlistService = {
  async joinWaitlist(customerId: string, eventId: string, categoryId: string) {
    const existing = await pool.query(
      `SELECT id, status FROM waitlist_entries WHERE event_id = $1 AND category_id = $2 AND customer_id = $3`,
      [eventId, categoryId, customerId]
    );
    if (existing.rows.length > 0 && existing.rows[0].status === 'WAITING') {
      throw new ApiError(409, 'You are already on the waitlist for this category');
    }

    const res = await pool.query(
      `INSERT INTO waitlist_entries (event_id, category_id, customer_id, status)
       VALUES ($1, $2, $3, 'WAITING')
       ON CONFLICT (event_id, category_id, customer_id)
       DO UPDATE SET status = 'WAITING', joined_at = now(), offered_show_seat_id = NULL, offer_token = NULL, offer_expires_at = NULL
       RETURNING *`,
      [eventId, categoryId, customerId]
    );
    return res.rows[0];
  },

  async myWaitlistEntries(customerId: string) {
    const res = await pool.query(
      `SELECT w.*, e.title as event_title, sc.name as category_name
       FROM waitlist_entries w
       JOIN events e ON e.id = w.event_id
       JOIN seat_categories sc ON sc.id = w.category_id
       WHERE w.customer_id = $1 ORDER BY w.joined_at DESC`,
      [customerId]
    );
    return res.rows;
  },

  async tryAssignNextInLine(eventId: string, categoryId: string, freedShowSeatId: string) {
    await withTransaction(async (client) => {
      // SKIP LOCKED ensures two simultaneous cancellations in the same
      // category never both grab the same waitlist row.
      const nextRes = await client.query(
        `SELECT * FROM waitlist_entries
         WHERE event_id = $1 AND category_id = $2 AND status = 'WAITING'
         ORDER BY joined_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED`,
        [eventId, categoryId]
      );
      if (nextRes.rows.length === 0) return; // nobody waiting — seat just stays AVAILABLE

      const entry = nextRes.rows[0];

      const seatRes = await client.query(`SELECT * FROM show_seats WHERE id = $1 FOR UPDATE`, [freedShowSeatId]);
      const seat = seatRes.rows[0];
      if (!seat || seat.status !== 'AVAILABLE') return; // seat got taken by direct booking first — abort offer

      const offerToken = uuidv4();
      const expiresAt = new Date(Date.now() + env.WAITLIST_OFFER_TTL_SECONDS * 1000);

      // Temporarily hold the seat under the waitlisted customer's name so
      // it can't be grabbed by anyone else while their offer is live.
      await client.query(
        `UPDATE show_seats SET status = 'HELD', held_by = $1, hold_expires_at = $2, version = version + 1 WHERE id = $3`,
        [entry.customer_id, expiresAt, freedShowSeatId]
      );

      await client.query(
        `UPDATE waitlist_entries
         SET status = 'OFFERED', offered_show_seat_id = $1, offer_token = $2, offer_expires_at = $3
         WHERE id = $4`,
        [freedShowSeatId, offerToken, expiresAt, entry.id]
      );

      const customerRes = await client.query('SELECT name, email FROM users WHERE id = $1', [entry.customer_id]);
      const eventRes = await client.query('SELECT title FROM events WHERE id = $1', [eventId]);
      const customer = customerRes.rows[0];
      const event = eventRes.rows[0];

      const offerLink = `${env.APP_PUBLIC_URL}/waitlist/offer/${offerToken}`;
      await sendMail({
        to: customer.email,
        subject: `A seat opened up for ${event.title}! Claim it now`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin:auto;">
            <h2>🎉 A seat is available!</h2>
            <p>Hi ${customer.name}, a seat in your requested category for <strong>${event.title}</strong> just opened up.</p>
            <p>You have <strong>${Math.floor(env.WAITLIST_OFFER_TTL_SECONDS / 60)} minutes</strong> to complete your booking before it's offered to the next person in line.</p>
            <p style="text-align:center; margin: 24px 0;">
              <a href="${offerLink}" style="background:#1a1a2e; color:#fff; padding:12px 24px; border-radius:6px; text-decoration:none;">Claim Your Seat</a>
            </p>
          </div>`,
      });

      getIO().to(`event:${eventId}`).emit('seat_status_changed', { showSeatId: freedShowSeatId, status: 'HELD' });
    });
  },

  /** Resolves an offer token to the underlying seat/event so frontend can render the claim-seat checkout page */
  async getOfferByToken(offerToken: string) {
    const res = await pool.query(
      `SELECT w.*, e.title as event_title FROM waitlist_entries w JOIN events e ON e.id = w.event_id WHERE offer_token = $1`,
      [offerToken]
    );
    if (res.rows.length === 0) throw new ApiError(404, 'Offer not found');
    const offer = res.rows[0];
    if (offer.status !== 'OFFERED') throw new ApiError(410, 'This offer is no longer valid');
    if (new Date(offer.offer_expires_at) < new Date()) throw new ApiError(410, 'This offer has expired');
    return offer;
  },

  /** Called when the waitlisted customer successfully completes checkout from the offer link */
  async convertOffer(offerToken: string) {
    await pool.query(`UPDATE waitlist_entries SET status = 'CONVERTED' WHERE offer_token = $1`, [offerToken]);
  },
};
