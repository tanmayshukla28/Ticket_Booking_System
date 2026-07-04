import { withTransaction, pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';
import { generateBookingReference } from '../../utils/bookingReference.util';
import { generateBookingQrCode } from '../../utils/qrcode.util';
import { sendMail } from '../../config/mailer';
import { getIO } from '../../config/socket';
import { waitlistService } from '../waitlist/waitlist.service';
import { ConfirmBookingInput } from './booking.schema';

export const bookingService = {
  /**
   * Confirms a booking for seats the customer already HELD.
   * Uses SELECT FOR UPDATE again at confirm-time as a final integrity check —
   * a seat must still be HELD by this exact customer, otherwise the whole
   * booking is rejected atomically (no partial bookings).
   */
  async confirmBooking(customerId: string, input: ConfirmBookingInput) {
    const bookingReference = generateBookingReference();

    const { booking, seatDetails } = await withTransaction(async (client) => {
      let total = 0;
      const seatDetails: any[] = [];

      for (const showSeatId of input.showSeatIds) {
        const seatRes = await client.query(
          `SELECT ss.*, vs.row_label, vs.seat_number, vs.category_id
           FROM show_seats ss JOIN venue_seats vs ON vs.id = ss.venue_seat_id
           WHERE ss.id = $1 AND ss.event_id = $2 FOR UPDATE`,
          [showSeatId, input.eventId]
        );
        if (seatRes.rows.length === 0) throw new ApiError(404, `Seat ${showSeatId} not found`);
        const seat = seatRes.rows[0];

        if (seat.status !== 'HELD' || seat.held_by !== customerId) {
          throw new ApiError(409, `Seat ${seat.row_label}${seat.seat_number} is no longer held by you — please reselect`);
        }

        const priceRes = await client.query(
          `SELECT price FROM event_category_pricing WHERE event_id = $1 AND category_id = $2`,
          [input.eventId, seat.category_id]
        );
        const price = priceRes.rows.length > 0 ? parseFloat(priceRes.rows[0].price) : 0;
        total += price;
        seatDetails.push({ showSeatId, rowLabel: seat.row_label, seatNumber: seat.seat_number, price });
      }

      const bookingRes = await client.query(
        `INSERT INTO bookings (booking_reference, customer_id, event_id, total_amount, status)
         VALUES ($1, $2, $3, $4, 'CONFIRMED') RETURNING *`,
        [bookingReference, customerId, input.eventId, total]
      );
      const booking = bookingRes.rows[0];

      for (const s of seatDetails) {
        await client.query(
          `UPDATE show_seats SET status = 'BOOKED', held_by = NULL, hold_expires_at = NULL, version = version + 1
           WHERE id = $1`,
          [s.showSeatId]
        );
        await client.query(
          `INSERT INTO booking_seats (booking_id, show_seat_id, price) VALUES ($1, $2, $3)`,
          [booking.id, s.showSeatId, s.price]
        );
      }

      return { booking, seatDetails };
    });

    // Clean up Redis hold keys + broadcast BOOKED state (outside the DB txn —
    // best-effort side effects, not something we roll back the booking for)
    const { redis } = await import('../../config/redis');
    for (const s of seatDetails) {
      await redis.del(`seathold:${s.showSeatId}`);
      getIO().to(`event:${input.eventId}`).emit('seat_status_changed', {
        showSeatId: s.showSeatId,
        status: 'BOOKED',
      });
    }

    // Generate QR + email (async, does not block the HTTP response critically,
    // but we await here so failures are visible in logs during dev)
    const qrDataUrl = await generateBookingQrCode(booking.booking_reference);
    await pool.query(`UPDATE bookings SET qr_code_data_url = $1 WHERE id = $2`, [qrDataUrl, booking.id]);

    const customerRes = await pool.query('SELECT name, email FROM users WHERE id = $1', [customerId]);
    const eventRes = await pool.query(
      `SELECT e.title, e.event_date, e.start_time, v.name as venue_name FROM events e JOIN venues v ON v.id = e.venue_id WHERE e.id = $1`,
      [input.eventId]
    );
    const customer = customerRes.rows[0];
    const event = eventRes.rows[0];

    await sendMail({
      to: customer.email,
      subject: `Booking Confirmed — ${event.title} (${booking.booking_reference})`,
      html: buildBookingEmailHtml({ customer, event, booking, seatDetails, qrDataUrl }),
      attachments: [{ filename: 'ticket-qr.png', content: qrDataUrl.split(',')[1], encoding: 'base64', cid: 'qrcode' }],
    });

    return { ...booking, qr_code_data_url: qrDataUrl, seats: seatDetails };
  },

  async listMyBookings(customerId: string) {
    const res = await pool.query(
      `SELECT b.*, e.title as event_title, e.event_date, e.start_time, v.name as venue_name
       FROM bookings b JOIN events e ON e.id = b.event_id JOIN venues v ON v.id = e.venue_id
       WHERE b.customer_id = $1 ORDER BY b.created_at DESC`,
      [customerId]
    );
    return res.rows;
  },

  /**
   * Cancels a booking, frees the seats, and — the crucial part — instantly
   * checks each freed category for a waiting FIFO queue and triggers the
   * next customer's time-limited offer.
   */
  async cancelBooking(customerId: string, bookingId: string) {
    const freedSeats = await withTransaction(async (client) => {
      const bookingRes = await client.query(`SELECT * FROM bookings WHERE id = $1 AND customer_id = $2 FOR UPDATE`, [
        bookingId,
        customerId,
      ]);
      if (bookingRes.rows.length === 0) throw new ApiError(404, 'Booking not found');
      const booking = bookingRes.rows[0];
      if (booking.status !== 'CONFIRMED') throw new ApiError(400, 'Booking is not in a cancellable state');

      const seatsRes = await client.query(
        `SELECT bs.show_seat_id, vs.category_id, ss.event_id
         FROM booking_seats bs
         JOIN show_seats ss ON ss.id = bs.show_seat_id
         JOIN venue_seats vs ON vs.id = ss.venue_seat_id
         WHERE bs.booking_id = $1`,
        [bookingId]
      );

      await client.query(`UPDATE bookings SET status = 'CANCELLED', cancelled_at = now() WHERE id = $1`, [bookingId]);

      const freed: { showSeatId: string; categoryId: string; eventId: string }[] = [];
      for (const row of seatsRes.rows) {
        await client.query(
          `UPDATE show_seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL, version = version + 1 WHERE id = $1`,
          [row.show_seat_id]
        );
        freed.push({ showSeatId: row.show_seat_id, categoryId: row.category_id, eventId: row.event_id });
      }
      return freed;
    });

    for (const seat of freedSeats) {
      getIO().to(`event:${seat.eventId}`).emit('seat_status_changed', { showSeatId: seat.showSeatId, status: 'AVAILABLE' });
      // Instantly attempt to assign this exact freed seat to the next
      // FIFO waitlist entry for its category, if any are waiting.
      await waitlistService.tryAssignNextInLine(seat.eventId, seat.categoryId, seat.showSeatId);
    }

    return { message: 'Booking cancelled', freedSeats: freedSeats.length };
  },
};

function buildBookingEmailHtml(opts: { customer: any; event: any; booking: any; seatDetails: any[]; qrDataUrl: string }) {
  const seatList = opts.seatDetails.map((s) => `${s.rowLabel}${s.seatNumber}`).join(', ');
  return `
  <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
    <div style="background: #1a1a2e; color: #fff; padding: 20px; text-align: center;">
      <h2 style="margin:0;">🎟️ Booking Confirmed</h2>
    </div>
    <div style="padding: 24px;">
      <p>Hi ${opts.customer.name},</p>
      <p>Your booking for <strong>${opts.event.title}</strong> is confirmed.</p>
      <table style="width:100%; font-size: 14px; margin: 16px 0;">
        <tr><td><strong>Reference</strong></td><td>${opts.booking.booking_reference}</td></tr>
        <tr><td><strong>Venue</strong></td><td>${opts.event.venue_name}</td></tr>
        <tr><td><strong>Date</strong></td><td>${opts.event.event_date}</td></tr>
        <tr><td><strong>Time</strong></td><td>${opts.event.start_time}</td></tr>
        <tr><td><strong>Seats</strong></td><td>${seatList}</td></tr>
        <tr><td><strong>Total Paid</strong></td><td>₹${opts.booking.total_amount}</td></tr>
      </table>
      <div style="text-align:center; margin: 20px 0;">
        <img src="cid:qrcode" alt="QR Ticket" style="width:180px; height:180px;" />
        <p style="font-size:12px; color:#666;">Show this QR code at entry</p>
      </div>
    </div>
  </div>`;
}
