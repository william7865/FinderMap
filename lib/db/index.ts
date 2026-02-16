/**
 * Database connection using Drizzle ORM and Postgres.js
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Singleton connection
let db: ReturnType<typeof drizzle> | null = null;

/**
 * Get database instance
 */
export function getDb() {
  if (db) return db;

  const connectionString = process.env.DATABASE_URL;
  
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set');
  }

  // Create postgres connection
  const client = postgres(connectionString, {
    max: 10, // Connection pool size
    idle_timeout: 20,
    connect_timeout: 10,
  });

  // Create drizzle instance
  db = drizzle(client, { schema });

  return db;
}

/**
 * Export schema for queries
 */
export { schema };
