import dotenv from 'dotenv';
dotenv.config();

function required(key: string, fallback?: string): string {
  const val = process.env[key] ?? fallback;
  if (val === undefined) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '4000', 10),
  CLIENT_URL: required('CLIENT_URL', 'http://localhost:5173'),
  DATABASE_URL: required('DATABASE_URL'),
  REDIS_URL: required('REDIS_URL', 'redis://localhost:6379'),
  JWT_ACCESS_SECRET: required('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: required('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  SEAT_HOLD_TTL_SECONDS: parseInt(process.env.SEAT_HOLD_TTL_SECONDS || '600', 10),
  WAITLIST_OFFER_TTL_SECONDS: parseInt(process.env.WAITLIST_OFFER_TTL_SECONDS || '900', 10),
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'Ticket Booking <no-reply@ticketbooking.com>',
  APP_PUBLIC_URL: process.env.APP_PUBLIC_URL || 'http://localhost:5173',
};
