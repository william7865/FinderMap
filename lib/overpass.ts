/**
 * Overpass API utility for querying OpenStreetMap data
 * Documentation: https://wiki.openstreetmap.org/wiki/Overpass_API
 */

import { BBox, PlaceBase } from '@/types';

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const TIMEOUT = 25; // seconds
const MAX_NODES_PER_QUERY = 1000;

/**
 * Build Overpass QL query for restaurants in bounding box
 */
export function buildOverpassQuery(bbox: BBox, includeBarsCafes = true): string {
  const { minLat, minLon, maxLat, maxLon } = bbox;
  const bboxStr = `${minLat},${minLon},${maxLat},${maxLon}`;

  // Query for restaurants, and optionally bars/cafes
  let amenityFilter = 'amenity=restaurant';
  if (includeBarsCafes) {
    amenityFilter = 'amenity~"restaurant|cafe|bar"';
  }

  return `
    [out:json][timeout:${TIMEOUT}];
    (
      node[${amenityFilter}](${bboxStr});
      way[${amenityFilter}](${bboxStr});
      relation[${amenityFilter}](${bboxStr});
    );
    out center tags;
  `.trim();
}

/**
 * Query Overpass API
 */
export async function queryOverpass(bbox: BBox): Promise<PlaceBase[]> {
  const query = buildOverpassQuery(bbox, true);

  try {
    const response = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `data=${encodeURIComponent(query)}`,
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.');
      }
      if (response.status === 504) {
        throw new Error('Query timeout. Try zooming in to reduce the search area.');
      }
      throw new Error(`Overpass API error: ${response.status}`);
    }

    const data = await response.json();
    return normalizeOverpassResponse(data);
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Failed to query Overpass API');
  }
}

/**
 * Normalize Overpass response to PlaceBase[]
 */
function normalizeOverpassResponse(data: any): PlaceBase[] {
  if (!data.elements || !Array.isArray(data.elements)) {
    return [];
  }

  const places: PlaceBase[] = [];

  for (const element of data.elements) {
    try {
      const place = normalizeElement(element);
      if (place) {
        places.push(place);
      }
    } catch (error) {
      console.warn('Failed to normalize element:', element.id, error);
    }
  }

  return places;
}

/**
 * Normalize a single OSM element
 */
function normalizeElement(element: any): PlaceBase | null {
  const { id, type, tags } = element;

  // Get name - skip unnamed places
  const name = tags?.name || tags?.['name:en'] || tags?.['name:fr'];
  if (!name) {
    return null;
  }

  // Get coordinates
  let lat: number, lon: number;
  
  if (type === 'node') {
    lat = element.lat;
    lon = element.lon;
  } else if (element.center) {
    lat = element.center.lat;
    lon = element.center.lon;
  } else {
    return null; // Can't determine location
  }

  // Construct OSM ID with type prefix
  const osmId = `${type}/${id}`;

  return {
    id: osmId,
    name: name.trim(),
    lat,
    lon,
    tags: tags || {},
    source: 'osm',
  };
}

/**
 * Extract cuisine types from OSM tags
 */
export function extractCuisines(tags: Record<string, string>): string[] {
  const cuisines: string[] = [];

  // Primary cuisine tag
  if (tags.cuisine) {
    const cuisineList = tags.cuisine.split(/[;,]/).map((c) => c.trim());
    cuisines.push(...cuisineList);
  }

  // Map amenity to generic categories
  if (tags.amenity === 'cafe') {
    cuisines.push('Café');
  } else if (tags.amenity === 'bar') {
    cuisines.push('Bar');
  } else if (tags.amenity === 'fast_food') {
    cuisines.push('Fast Food');
  }

  // Normalize cuisine names
  return cuisines
    .map((c) => normalizeCuisineName(c))
    .filter((c, idx, arr) => arr.indexOf(c) === idx); // unique
}

/**
 * Normalize cuisine names for consistency
 */
function normalizeCuisineName(cuisine: string): string {
  const normalized = cuisine.toLowerCase().trim();
  
  const mapping: Record<string, string> = {
    french: 'Français',
    italian: 'Italien',
    chinese: 'Chinois',
    japanese: 'Japonais',
    indian: 'Indien',
    thai: 'Thaï',
    vietnamese: 'Vietnamien',
    mexican: 'Mexicain',
    american: 'Américain',
    mediterranean: 'Méditerranéen',
    asian: 'Asiatique',
    seafood: 'Fruits de mer',
    pizza: 'Pizza',
    burger: 'Burger',
    sushi: 'Sushi',
    vegetarian: 'Végétarien',
    vegan: 'Vegan',
    cafe: 'Café',
    bar: 'Bar',
    fast_food: 'Fast Food',
  };

  return mapping[normalized] || cuisine.charAt(0).toUpperCase() + cuisine.slice(1);
}

/**
 * Calculate bounding box size (approximate km²)
 */
export function calculateBBoxSize(bbox: BBox): number {
  const { minLat, maxLat, minLon, maxLon } = bbox;
  
  // Rough calculation using Haversine approximation
  const latDiff = maxLat - minLat;
  const lonDiff = maxLon - minLon;
  
  // 1 degree ≈ 111 km at equator
  const latKm = latDiff * 111;
  const lonKm = lonDiff * 111 * Math.cos((minLat + maxLat) / 2 * Math.PI / 180);
  
  return latKm * lonKm;
}

/**
 * Check if bounding box is too large for efficient query
 */
export function isBBoxTooLarge(bbox: BBox): boolean {
  const size = calculateBBoxSize(bbox);
  return size > 50; // More than 50 km²
}

/**
 * Round coordinates for cache key generation
 */
export function roundBBox(bbox: BBox, precision = 3): BBox {
  const round = (num: number) => Math.round(num * Math.pow(10, precision)) / Math.pow(10, precision);
  
  return {
    minLat: round(bbox.minLat),
    maxLat: round(bbox.maxLat),
    minLon: round(bbox.minLon),
    maxLon: round(bbox.maxLon),
  };
}

/**
 * Generate cache key for bbox
 */
export function generateBBoxCacheKey(bbox: BBox, zoom: number): string {
  const rounded = roundBBox(bbox, 2);
  return `overpass:${rounded.minLat},${rounded.minLon},${rounded.maxLat},${rounded.maxLon}:z${zoom}`;
}
