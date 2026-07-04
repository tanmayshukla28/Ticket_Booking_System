import bcrypt from 'bcryptjs';
import { pool } from '../../config/database';

async function seed() {
  const passwordHash = await bcrypt.hash('Password@123', 10);

  const adminRes = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('System Admin', 'admin@example.com', $1, 'ADMIN')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [passwordHash]
  );
  const organiserRes = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Demo Organiser', 'organiser@example.com', $1, 'ORGANISER')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [passwordHash]
  );
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Demo Customer', 'customer@example.com', $1, 'CUSTOMER')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name`,
    [passwordHash]
  );

  const adminId = adminRes.rows[0].id;
  const organiserId = organiserRes.rows[0].id;

  const venueRes = await pool.query(
    `INSERT INTO venues (admin_id, name, address, total_rows, total_columns)
     VALUES ($1, 'Grand Cinema Hall', '123 Main Street', 5, 8)
     RETURNING id`,
    [adminId]
  );
  const venueId = venueRes.rows[0].id;

  const premiumRes = await pool.query(
    `INSERT INTO seat_categories (venue_id, name, color_code) VALUES ($1, 'Premium', '#D4AF37') RETURNING id`,
    [venueId]
  );
  const standardRes = await pool.query(
    `INSERT INTO seat_categories (venue_id, name, color_code) VALUES ($1, 'Standard', '#4A90D9') RETURNING id`,
    [venueId]
  );
  const premiumId = premiumRes.rows[0].id;
  const standardId = standardRes.rows[0].id;

  const rows = ['A', 'B', 'C', 'D', 'E'];
  for (const row of rows) {
    const categoryId = row === 'A' || row === 'B' ? premiumId : standardId;
    for (let seatNum = 1; seatNum <= 8; seatNum++) {
      await pool.query(
        `INSERT INTO venue_seats (venue_id, category_id, row_label, seat_number)
         VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [venueId, categoryId, row, seatNum]
      );
    }
  }

  const eventRes = await pool.query(
    `INSERT INTO events (organiser_id, venue_id, title, description, category, event_date, start_time, status)
     VALUES ($1, $2, 'Inception - IMAX Screening', 'A mind-bending sci-fi thriller.', 'MOVIE', CURRENT_DATE + 3, '19:30', 'ACTIVE')
     RETURNING id`,
    [organiserId, venueId]
  );
  const eventId = eventRes.rows[0].id;

  await pool.query(
    `INSERT INTO event_category_pricing (event_id, category_id, price) VALUES ($1, $2, 450.00) ON CONFLICT DO NOTHING`,
    [eventId, premiumId]
  );
  await pool.query(
    `INSERT INTO event_category_pricing (event_id, category_id, price) VALUES ($1, $2, 250.00) ON CONFLICT DO NOTHING`,
    [eventId, standardId]
  );

  const venueSeats = await pool.query(`SELECT id FROM venue_seats WHERE venue_id = $1`, [venueId]);
  for (const seat of venueSeats.rows) {
    await pool.query(
      `INSERT INTO show_seats (event_id, venue_seat_id, status) VALUES ($1, $2, 'AVAILABLE')
       ON CONFLICT (event_id, venue_seat_id) DO NOTHING`,
      [eventId, seat.id]
    );
  }

  console.log('Seed complete.');
  console.log('Login: admin@example.com / organiser@example.com / customer@example.com — password: Password@123');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
