/**
 * Simple migration runner: applies schema.sql in full.
 * Idempotent via IF NOT EXISTS / DO $$ EXCEPTION blocks in schema.sql.
 */
import fs from 'fs';
import path from 'path';
import { pool } from '../config/database';

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  console.log('Applying schema.sql ...');
  await pool.query(sql);
  console.log('Schema applied successfully.');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
