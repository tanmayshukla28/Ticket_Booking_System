import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware';

import authRoutes from './modules/auth/auth.routes';
import venueRoutes from './modules/venue/venue.routes';
import eventRoutes from './modules/event/event.routes';
import seatmapRoutes from './modules/seatmap/seatmap.routes';
import bookingRoutes from './modules/booking/booking.routes';
import waitlistRoutes from './modules/waitlist/waitlist.routes';
import ticketRoutes from './modules/ticket/ticket.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.NODE_ENV === 'development' ? 'dev' : 'combined'));

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/seatmap', seatmapRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/waitlist', waitlistRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);
