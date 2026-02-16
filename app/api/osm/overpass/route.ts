/**
 * API Route: Get restaurants from OpenStreetMap via Overpass API
 * GET /api/osm/overpass?bbox=minLon,minLat,maxLon,maxLat&zoom=13
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { queryOverpass, generateBBoxCacheKey, isBBoxTooLarge, roundBBox } from '@/lib/overpass';
import { withCache } from '@/lib/cache';
import { BBox, OverpassResponse } from '@/types';

// Validation schema
const querySchema = z.object({
  bbox: z.string().regex(/^-?\d+\.?\d*,-?\d+\.?\d*,-?\d+\.?\d*,-?\d+\.?\d*$/),
  zoom: z.string().regex(/^\d+$/).transform(Number).optional(),
});

// Cache TTL: 10 minutes
const CACHE_TTL = 10 * 60;

export async function GET(request: NextRequest) {
  try {
    // Parse query parameters
    const searchParams = request.nextUrl.searchParams;
    const bboxParam = searchParams.get('bbox');
    const zoomParam = searchParams.get('zoom');

    if (!bboxParam) {
      return NextResponse.json(
        { error: 'Missing bbox parameter' },
        { status: 400 }
      );
    }

    // Validate parameters
    const validated = querySchema.parse({
      bbox: bboxParam,
      zoom: zoomParam || '13',
    });

    // Parse bbox
    const [minLon, minLat, maxLon, maxLat] = validated.bbox
      .split(',')
      .map(Number);

    const bbox: BBox = {
      minLat,
      maxLat,
      minLon,
      maxLon,
    };

    // Check if bbox is too large
    if (isBBoxTooLarge(bbox)) {
      return NextResponse.json(
        {
          error: 'Search area too large. Please zoom in to reduce the area.',
          places: [],
          count: 0,
        },
        { status: 400 }
      );
    }

    // Generate cache key
    const cacheKey = generateBBoxCacheKey(bbox, validated.zoom);

    // Try cache first, then query
    const result = await withCache(cacheKey, CACHE_TTL, async () => {
      console.log('Querying Overpass API for bbox:', bbox);
      const places = await queryOverpass(bbox);
      return places;
    });

    const response: OverpassResponse = {
      places: result.value,
      count: result.value.length,
      cached: result.cached,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Overpass API error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid parameters', details: error.errors },
        { status: 400 }
      );
    }

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
