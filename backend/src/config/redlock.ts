import Redlock from 'redlock';
import { redis } from './redis';

export const redlock = new Redlock([redis as unknown as any], {
  driftFactor: 0.01,
  retryCount: 3,
  retryDelay: 150,
  retryJitter: 100,
});

redlock.on('error', (err) => console.error('Redlock error', err));
