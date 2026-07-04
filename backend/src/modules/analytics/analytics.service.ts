import { pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';

export const analyticsService = {
  /** Revenue + booking summary per event, scoped to the requesting organiser */
  async getOrganiserDashboard(organiserId: string) {
    const eventsRes = await pool.query(
      `SELECT e.id, e.title, e.event_date, e.start_time, v.name as venue_name,
              COUNT(DISTINCT b.id) FILTER (WHERE b.status = 'CONFIRMED') as confirmed_bookings,
              COUNT(DISTINCT b.id) FILTER (WHERE b.status = 'CANCELLED') as cancelled_bookings,
              COALESCE(SUM(bs.price) FILTER (WHERE b.status = 'CONFIRMED'), 0) as total_revenue,
              COUNT(ss.id) FILTER (WHERE ss.status = 'BOOKED') as seats_booked,
              COUNT(ss.id) as total_seats
       FROM events e
       JOIN venues v ON v.id = e.venue_id
       LEFT JOIN bookings b ON b.event_id = e.id
       LEFT JOIN booking_seats bs ON bs.booking_id = b.id
       LEFT JOIN show_seats ss ON ss.event_id = e.id
       WHERE e.organiser_id = $1
       GROUP BY e.id, v.name
       ORDER BY e.event_date DESC`,
      [organiserId]
    );
    return eventsRes.rows;
  },

  async getEventBreakdown(organiserId: string, eventId: string) {
    const ownershipCheck = await pool.query('SELECT id FROM events WHERE id = $1 AND organiser_id = $2', [eventId, organiserId]);
    if (ownershipCheck.rows.length === 0) throw new ApiError(403, 'You do not own this event');

    const categoryRes = await pool.query(
      `SELECT sc.name as category_name,
              COUNT(ss.id) as total_seats,
              COUNT(ss.id) FILTER (WHERE ss.status = 'BOOKED') as booked,
              COUNT(ss.id) FILTER (WHERE ss.status = 'HELD') as held,
              COUNT(ss.id) FILTER (WHERE ss.status = 'AVAILABLE') as available,
              COALESCE(SUM(bs.price), 0) as revenue
       FROM show_seats ss
       JOIN venue_seats vs ON vs.id = ss.venue_seat_id
       JOIN seat_categories sc ON sc.id = vs.category_id
       LEFT JOIN booking_seats bs ON bs.show_seat_id = ss.id
       WHERE ss.event_id = $1
       GROUP BY sc.name`,
      [eventId]
    );

    const waitlistRes = await pool.query(
      `SELECT sc.name as category_name, COUNT(*) FILTER (WHERE w.status = 'WAITING') as waiting_count
       FROM waitlist_entries w JOIN seat_categories sc ON sc.id = w.category_id
       WHERE w.event_id = $1 GROUP BY sc.name`,
      [eventId]
    );

    return { categoryBreakdown: categoryRes.rows, waitlist: waitlistRes.rows };
  },
};
