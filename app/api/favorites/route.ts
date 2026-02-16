/**
 * API Routes: Favorites CRUD operations
 * GET /api/favorites - List all favorites for user
 * POST /api/favorites - Add favorite
 * DELETE /api/favorites - Remove favorite
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { PlaceCard } from '@/types';

// For demo purposes, we'll use a simple user ID from header
// In production, use proper authentication (NextAuth, Clerk, etc.)
const USER_ID_HEADER = 'x-user-id';
const DEFAULT_USER_ID = 'demo-user';

function getUserId(request: NextRequest): string {
  return request.headers.get(USER_ID_HEADER) || DEFAULT_USER_ID;
}

/**
 * GET - List all favorites
 */
export async function GET(request: NextRequest) {
  try {
    const userId = getUserId(request);
    const db = getDb();

    const favorites = await db
      .select()
      .from(schema.favorites)
      .where(eq(schema.favorites.userId, userId))
      .orderBy(schema.favorites.createdAt);

    return NextResponse.json({
      favorites,
      count: favorites.length,
    });
  } catch (error) {
    console.error('Get favorites error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch favorites' },
      { status: 500 }
    );
  }
}

/**
 * POST - Add favorite
 */
const addFavoriteSchema = z.object({
  place: z.object({
    id: z.string(),
    fsqId: z.string().optional(),
    name: z.string(),
    lat: z.number(),
    lon: z.number(),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const userId = getUserId(request);
    const body = await request.json();
    const validated = addFavoriteSchema.parse(body);

    const db = getDb();

    // Check if already exists
    const existing = await db
      .select()
      .from(schema.favorites)
      .where(
        and(
          eq(schema.favorites.userId, userId),
          eq(schema.favorites.placeId, validated.place.id)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'Place already in favorites' },
        { status: 409 }
      );
    }

    // Insert
    const [favorite] = await db
      .insert(schema.favorites)
      .values({
        userId,
        placeId: validated.place.id,
        fsqId: validated.place.fsqId,
        name: validated.place.name,
        lat: validated.place.lat,
        lon: validated.place.lon,
        metadata: validated.place as any,
      })
      .returning();

    return NextResponse.json({ favorite });
  } catch (error) {
    console.error('Add favorite error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to add favorite' },
      { status: 500 }
    );
  }
}

/**
 * DELETE - Remove favorite
 */
const deleteFavoriteSchema = z.object({
  placeId: z.string(),
});

export async function DELETE(request: NextRequest) {
  try {
    const userId = getUserId(request);
    const body = await request.json();
    const validated = deleteFavoriteSchema.parse(body);

    const db = getDb();

    const deleted = await db
      .delete(schema.favorites)
      .where(
        and(
          eq(schema.favorites.userId, userId),
          eq(schema.favorites.placeId, validated.placeId)
        )
      )
      .returning();

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: 'Favorite not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete favorite error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to delete favorite' },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
