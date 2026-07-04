import { withTransaction, pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';
import { CreateEventInput } from './event.schema';

export const eventService = {
  async createEvent(organiserId: string, input: CreateEventInput) {
    return withTransaction(async (client) => {
      const eventRes = await client.query(
        `INSERT INTO events (organiser_id, venue_id, title, description, category, event_date, start_time, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE') RETURNING *`,
        [organiserId, input.venueId, input.title, input.description ?? null, input.category, input.eventDate, input.startTime]
      );
      const event = eventRes.rows[0];

      for (const p of input.pricing) {
        await client.query(
          `INSERT INTO event_category_pricing (event_id, category_id, price) VALUES ($1, $2, $3)`,
          [event.id, p.categoryId, p.price]
        );
      }

      // Initialize a show_seats row per venue seat — this is what the
      // real-time seat map reads/writes against, decoupled from the
      // venue's static layout so different shows can have independent state.
      const venueSeats = await client.query(`SELECT id FROM venue_seats WHERE venue_id = $1`, [input.venueId]);
      for (const seat of venueSeats.rows) {
        await client.query(
          `INSERT INTO show_seats (event_id, venue_seat_id, status) VALUES ($1, $2, 'AVAILABLE')`,
          [event.id, seat.id]
        );
      }

      return event;
    });
  },

  async listEvents(filters: { category?: string; date?: string; venueId?: string }) {
    const clauses: string[] = [`e.status = 'ACTIVE'`];
    const params: unknown[] = [];
    if (filters.category) {
      params.push(filters.category);
      clauses.push(`e.category = $${params.length}`);
    }
    if (filters.date) {
      params.push(filters.date);
      clauses.push(`e.event_date = $${params.length}`);
    }
    if (filters.venueId) {
      params.push(filters.venueId);
      clauses.push(`e.venue_id = $${params.length}`);
    }
    const res = await pool.query(
      `SELECT e.*, v.name as venue_name, v.address as venue_address
       FROM events e JOIN venues v ON v.id = e.venue_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY e.event_date ASC, e.start_time ASC`,
      params
    );
    return res.rows;
  },

  async getEventDetail(eventId: string) {
    const eventRes = await pool.query(
      `SELECT e.*, v.name as venue_name, v.address as venue_address, v.total_rows, v.total_columns
       FROM events e JOIN venues v ON v.id = e.venue_id WHERE e.id = $1`,
      [eventId]
    );
    if (eventRes.rows.length === 0) throw new ApiError(404, 'Event not found');

    const pricingRes = await pool.query(
      `SELECT ecp.*, sc.name as category_name, sc.color_code
       FROM event_category_pricing ecp JOIN seat_categories sc ON sc.id = ecp.category_id
       WHERE ecp.event_id = $1`,
      [eventId]
    );

    return { event: eventRes.rows[0], pricing: pricingRes.rows };
  },
};
