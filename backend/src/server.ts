import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { initSocket } from './config/socket';
import { pool } from './config/database';
import { redis } from './config/redis';
import { startSeatHoldExpiryWorker } from './workers/seatHoldExpiry.worker';
import { startWaitlistOfferExpiryWorker } from './workers/waitlistOfferExpiry.worker';
import { logger } from './utils/logger';

async function bootstrap() {
  // Fail fast if infra isn't reachable — better than a half-working server
  await pool.query('SELECT 1');
  await redis.ping();

  const httpServer = http.createServer(app);
  initSocket(httpServer);

  await startSeatHoldExpiryWorker();
  startWaitlistOfferExpiryWorker();

  httpServer.listen(env.PORT, () => {
    logger.info(`Server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
