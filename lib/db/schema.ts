/**
 * Database schema for Restaurant Finder
 * Using Drizzle ORM with PostgreSQL
 */

import { pgTable, serial, varchar, text, timestamp, real, integer, jsonb, boolean } from 'drizzle-orm/pg-core';

/**
 * Favorites table - user's saved places
 */
export const favorites = pgTable('favorites', {
  id: serial('id').primaryKey(),
  userId: varchar('user_id', { length: 255 }).notNull(),
  placeId: varchar('place_id', { length: 100 }).notNull(), // OSM ID
  fsqId: varchar('fsq_id', { length: 100 }),
  name: varchar('name', { length: 255 }).notNull(),
  lat: real('lat').notNull(),
  lon: real('lon').notNull(),
  metadata: jsonb('metadata').notNull(), // Full PlaceCard data
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * Place mappings - OSM to Foursquare ID mappings
 * Cached to avoid re-matching
 */
export const placeMappings = pgTable('place_mappings', {
  id: serial('id').primaryKey(),
  osmId: varchar('osm_id', { length: 100 }).notNull().unique(),
  fsqId: varchar('fsq_id', { length: 100 }).notNull(),
  confidence: real('confidence').notNull(), // 0-1
  lastVerified: timestamp('last_verified').defaultNow().notNull(),
  metadata: jsonb('metadata'), // Additional match data
});

/**
 * Cache table - persistent cache for API responses
 */
export const cache = pgTable('cache', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 500 }).notNull().unique(),
  value: jsonb('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * Type exports for use in application
 */
export type Favorite = typeof favorites.$inferSelect;
export type NewFavorite = typeof favorites.$inferInsert;

export type PlaceMapping = typeof placeMappings.$inferSelect;
export type NewPlaceMapping = typeof placeMappings.$inferInsert;

export type CacheEntry = typeof cache.$inferSelect;
export type NewCacheEntry = typeof cache.$inferInsert;
