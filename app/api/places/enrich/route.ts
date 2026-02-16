/**
 * API Route: Enrich OSM places with Foursquare data
 * POST /api/places/enrich
 * Body: { places: PlaceBase[] }
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { batchEnrichPlaces } from '@/lib/foursquare';
import { PlaceBase, EnrichmentResponse } from '@/types';

// Validation schema
const requestSchema = z.object({
  places: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      lat: z.number(),
      lon: z.number(),
      tags: z.record(z.string()),
      source: z.literal('osm'),
    })
  ).max(50), // Limit batch size
});

export async function POST(request: NextRequest) {
  try {
    // Get API key
    const apiKey = process.env.FOURSQUARE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Foursquare API key not configured' },
        { status: 500 }
      );
    }

    // Parse and validate body
    const body = await request.json();
    const validated = requestSchema.parse(body);

    const places = validated.places as PlaceBase[];

    if (places.length === 0) {
      return NextResponse.json({
        places: [],
        enrichedCount: 0,
        failedCount: 0,
      });
    }

    console.log(`Enriching ${places.length} places with Foursquare data...`);

    // Enrich places
    const enrichedPlaces = await batchEnrichPlaces(places, apiKey, 3);

    // Count successes
    const enrichedCount = enrichedPlaces.filter(
      (p) => p.source === 'enriched'
    ).length;
    const failedCount = places.length - enrichedCount;

    const response: EnrichmentResponse = {
      places: enrichedPlaces,
      enrichedCount,
      failedCount,
    };

    console.log(
      `Enrichment complete: ${enrichedCount} enriched, ${failedCount} failed`
    );

    return NextResponse.json(response);
  } catch (error) {
    console.error('Enrichment API error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request body', details: error.errors },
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
