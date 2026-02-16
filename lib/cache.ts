/**
 * Caching utility with in-memory fallback and optional Redis support
 */

// In-memory cache
const memoryCache = new Map<string, { value: any; expires: number }>();

// Optional Redis client (lazy loaded)
let redisClient: any = null;

/**
 * Initialize Redis client if credentials are available
 */
async function getRedisClient() {
  if (redisClient !== null) {
    return redisClient;
  }

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    redisClient = false; // Mark as unavailable
    return false;
  }

  try {
    const { Redis } = await import('@upstash/redis');
    redisClient = new Redis({
      url: redisUrl,
      token: redisToken,
    });
    return redisClient;
  } catch (error) {
    console.warn('Failed to initialize Redis, using in-memory cache:', error);
    redisClient = false;
    return false;
  }
}

/**
 * Get value from cache
 */
export async function cacheGet<T = any>(key: string): Promise<T | null> {
  // Try Redis first
  const redis = await getRedisClient();
  if (redis) {
    try {
      const value = await redis.get(key);
      if (value !== null) {
        return value as T;
      }
    } catch (error) {
      console.warn('Redis get error:', error);
    }
  }

  // Fallback to memory cache
  const cached = memoryCache.get(key);
  if (!cached) return null;

  // Check expiration
  if (Date.now() > cached.expires) {
    memoryCache.delete(key);
    return null;
  }

  return cached.value as T;
}

/**
 * Set value in cache with TTL (in seconds)
 */
export async function cacheSet(
  key: string,
  value: any,
  ttlSeconds: number
): Promise<void> {
  // Try Redis first
  const redis = await getRedisClient();
  if (redis) {
    try {
      await redis.setex(key, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      console.warn('Redis set error:', error);
    }
  }

  // Always set in memory cache as backup
  memoryCache.set(key, {
    value,
    expires: Date.now() + ttlSeconds * 1000,
  });

  // Clean up expired entries periodically
  cleanMemoryCache();
}

/**
 * Delete value from cache
 */
export async function cacheDelete(key: string): Promise<void> {
  const redis = await getRedisClient();
  if (redis) {
    try {
      await redis.del(key);
    } catch (error) {
      console.warn('Redis delete error:', error);
    }
  }

  memoryCache.delete(key);
}

/**
 * Check if key exists in cache
 */
export async function cacheHas(key: string): Promise<boolean> {
  const value = await cacheGet(key);
  return value !== null;
}

/**
 * Clear all cache (memory only)
 */
export function cacheClear(): void {
  memoryCache.clear();
}

/**
 * Get cache stats
 */
export function getCacheStats() {
  return {
    memorySize: memoryCache.size,
    redisAvailable: redisClient !== null && redisClient !== false,
  };
}

/**
 * Clean expired entries from memory cache
 */
function cleanMemoryCache() {
  const now = Date.now();
  const toDelete: string[] = [];

  for (const [key, entry] of memoryCache.entries()) {
    if (now > entry.expires) {
      toDelete.push(key);
    }
  }

  toDelete.forEach((key) => memoryCache.delete(key));
}

// Clean memory cache every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(cleanMemoryCache, 5 * 60 * 1000);
}

/**
 * Cache wrapper for async functions
 */
export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fn: () => Promise<T>
): Promise<{ value: T; cached: boolean }> {
  // Try to get from cache
  const cached = await cacheGet<T>(key);
  if (cached !== null) {
    return { value: cached, cached: true };
  }

  // Execute function
  const value = await fn();

  // Store in cache
  await cacheSet(key, value, ttlSeconds);

  return { value, cached: false };
}
