import { pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';

export const seatmapService = {
  /**
   * Returns the full live seat map for an event: layout + current status.
   * This is what the frontend renders as the visual grid, and what gets
   * re-fetched (or patched via socket events) on every state change.
   */
  async getSeatMap(eventId: string) {
    const res = await pool.query(
      `SELECT ss.id as show_seat_id, ss.status, ss.held_by, ss.hold_expires_at,
              vs.row_label, vs.seat_number, sc.id as category_id, sc.name as category_name, sc.color_code
       FROM show_seats ss
       JOIN venue_seats vs ON vs.id = ss.venue_seat_id
       JOIN seat_categories sc ON sc.id = vs.category_id
       WHERE ss.event_id = $1
       ORDER BY vs.row_label, vs.seat_number`,
      [eventId]
    );
    if (res.rows.length === 0) throw new ApiError(404, 'Event or seat map not found');
    return res.rows;
  },
};
