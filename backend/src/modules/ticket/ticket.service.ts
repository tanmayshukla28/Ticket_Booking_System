import { pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';

export const ticketService = {
  async getTicketByReference(bookingReference: string, customerId: string) {
    const res = await pool.query(
      `SELECT b.*, e.title as event_title, e.event_date, e.start_time, v.name as venue_name
       FROM bookings b JOIN events e ON e.id = b.event_id JOIN venues v ON v.id = e.venue_id
       WHERE b.booking_reference = $1 AND b.customer_id = $2`,
      [bookingReference, customerId]
    );
    if (res.rows.length === 0) throw new ApiError(404, 'Ticket not found');

    const seatsRes = await pool.query(
      `SELECT vs.row_label, vs.seat_number, bs.price
       FROM booking_seats bs
       JOIN show_seats ss ON ss.id = bs.show_seat_id
       JOIN venue_seats vs ON vs.id = ss.venue_seat_id
       WHERE bs.booking_id = $1`,
      [res.rows[0].id]
    );

    return { ...res.rows[0], seats: seatsRes.rows };
  },
};
