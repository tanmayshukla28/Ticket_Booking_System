import Redis from 'ioredis';
import { env } from './env';

export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3 });
export const redisSubscriber = new Redis(env.REDIS_URL);

redis.on('error', (err) => console.error('Redis client error', err));
redisSubscriber.on('error', (err) => console.error('Redis subscriber error', err));

export async function enableKeyspaceNotifications() {
  await redis.config('SET', 'notify-keyspace-events', 'Ex');
}
