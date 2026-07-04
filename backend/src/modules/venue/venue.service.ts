import { withTransaction } from '../../config/database';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/apiError';
import { CreateVenueInput } from './venue.schema';

const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const venueService = {
  async createVenue(adminId: string, input: CreateVenueInput) {
    return withTransaction(async (client) => {
      const venueRes = await client.query(
        `INSERT INTO venues (admin_id, name, address, total_rows, total_columns)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [adminId, input.name, input.address ?? null, input.totalRows, input.totalColumns]
      );
      const venue = venueRes.rows[0];

      const categoryIdByName: Record<string, string> = {};
      for (const cat of input.categories) {
        const catRes = await client.query(
          `INSERT INTO seat_categories (venue_id, name, color_code) VALUES ($1, $2, $3) RETURNING id, name`,
          [venue.id, cat.name, cat.colorCode ?? '#999999']
        );
        categoryIdByName[catRes.rows[0].name] = catRes.rows[0].id;
      }

      for (let r = 0; r < input.totalRows; r++) {
        const rowLabel = ROW_LETTERS[r] ?? `R${r}`;
        const categoryName = input.rowCategoryMap[rowLabel];
        if (!categoryName || !categoryIdByName[categoryName]) {
          throw new ApiError(400, `No category mapping provided for row ${rowLabel}`);
        }
        for (let seatNum = 1; seatNum <= input.totalColumns; seatNum++) {
          await client.query(
            `INSERT INTO venue_seats (venue_id, category_id, row_label, seat_number)
             VALUES ($1, $2, $3, $4)`,
            [venue.id, categoryIdByName[categoryName], rowLabel, seatNum]
          );
        }
      }

      return venue;
    });
  },

  async listVenues() {
    const res = await pool.query('SELECT * FROM venues ORDER BY created_at DESC');
    return res.rows;
  },

  async getVenueWithLayout(venueId: string) {
    const venueRes = await pool.query('SELECT * FROM venues WHERE id = $1', [venueId]);
    if (venueRes.rows.length === 0) throw new ApiError(404, 'Venue not found');

    const categoriesRes = await pool.query('SELECT * FROM seat_categories WHERE venue_id = $1', [venueId]);
    const seatsRes = await pool.query(
      `SELECT vs.*, sc.name as category_name, sc.color_code
       FROM venue_seats vs JOIN seat_categories sc ON sc.id = vs.category_id
       WHERE vs.venue_id = $1 ORDER BY vs.row_label, vs.seat_number`,
      [venueId]
    );

    return {
      venue: venueRes.rows[0],
      categories: categoriesRes.rows,
      seats: seatsRes.rows,
    };
  },
};
