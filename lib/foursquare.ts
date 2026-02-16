/**
 * Foursquare Places API utility
 * Documentation: https://location.foursquare.com/developer/reference/places-api-overview
 */

import { PlaceBase, PlaceCard, FoursquarePlace, PlacePhoto } from '@/types';
import { extractCuisines } from './overpass';

const FSQ_API_BASE = 'https://api.foursquare.com/v3/places';
const SEARCH_RADIUS = 100; // meters for matching
const MATCH_CONFIDENCE_THRESHOLD = 0.7;

/**
 * Search for a place near coordinates
 */
export async function searchFoursquarePlaces(
  lat: number,
  lon: number,
  query: string,
  apiKey: string
): Promise<FoursquarePlace[]> {
  const url = new URL(`${FSQ_API_BASE}/search`);
  url.searchParams.set('ll', `${lat},${lon}`);
  url.searchParams.set('query', query);
  url.searchParams.set('radius', SEARCH_RADIUS.toString());
  url.searchParams.set('limit', '5');
  
  // Request detailed fields
  url.searchParams.set('fields', [
    'fsq_id',
    'name',
    'geocodes',
    'location',
    'categories',
    'rating',
    'stats',
    'popularity',
    'price',
    'hours',
    'tel',
    'website',
  ].join(','));

  try {
    const response = await fetch(url.toString(), {
      headers: {
        'Authorization': apiKey,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Foursquare rate limit exceeded');
      }
      throw new Error(`Foursquare API error: ${response.status}`);
    }

    const data = await response.json();
    return data.results || [];
  } catch (error) {
    console.error('Foursquare search error:', error);
    return [];
  }
}

/**
 * Get place photos
 */
export async function getFoursquarePhotos(
  fsqId: string,
  apiKey: string,
  limit = 5
): Promise<PlacePhoto[]> {
  const url = `${FSQ_API_BASE}/${fsqId}/photos?limit=${limit}`;

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': apiKey,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    
    return (data || []).map((photo: any) => ({
      url: `${photo.prefix}original${photo.suffix}`,
      width: photo.width,
      height: photo.height,
      source: 'foursquare' as const,
    }));
  } catch (error) {
    console.error('Failed to fetch photos:', error);
    return [];
  }
}

/**
 * Enrich a single OSM place with Foursquare data
 */
export async function enrichPlace(
  place: PlaceBase,
  apiKey: string
): Promise<PlaceCard> {
  try {
    // Search for matching Foursquare place
    const fsqPlaces = await searchFoursquarePlaces(
      place.lat,
      place.lon,
      place.name,
      apiKey
    );

    // Find best match
    const match = findBestMatch(place, fsqPlaces);

    if (!match) {
      // No match found, return basic card
      return placeBaseToCard(place);
    }

    // Get photos if available
    let photos: PlacePhoto[] = [];
    if (match.photos && match.photos.length > 0) {
      photos = match.photos.slice(0, 3).map((photo) => ({
        url: `${photo.prefix}300x300${photo.suffix}`,
        width: 300,
        height: 300,
        source: 'foursquare' as const,
      }));
    }

    // Merge data
    const enriched: PlaceCard = {
      id: place.id,
      fsqId: match.fsq_id,
      name: place.name,
      lat: place.lat,
      lon: place.lon,
      address: formatAddress(match.location),
      phone: match.tel,
      website: match.website,
      rating: match.rating ? match.rating * 2 : undefined, // Convert to 0-10
      ratingCount: match.stats?.total_ratings,
      popularity: match.popularity,
      priceLevel: match.price,
      categories: mergeCuisines(place, match),
      primaryCategory: match.categories?.[0]?.name,
      isOpen: match.hours?.open_now,
      hours: match.hours ? {
        isOpen: match.hours.open_now,
        display: [match.hours.display],
      } : undefined,
      photos,
      source: 'enriched',
      lastEnriched: new Date().toISOString(),
    };

    return enriched;
  } catch (error) {
    console.error('Failed to enrich place:', place.id, error);
    return placeBaseToCard(place);
  }
}

/**
 * Find best matching Foursquare place
 */
function findBestMatch(
  osmPlace: PlaceBase,
  fsqPlaces: FoursquarePlace[]
): FoursquarePlace | null {
  if (fsqPlaces.length === 0) return null;

  let bestMatch: FoursquarePlace | null = null;
  let bestScore = 0;

  for (const fsqPlace of fsqPlaces) {
    const score = calculateMatchScore(osmPlace, fsqPlace);
    
    if (score > bestScore && score >= MATCH_CONFIDENCE_THRESHOLD) {
      bestScore = score;
      bestMatch = fsqPlace;
    }
  }

  return bestMatch;
}

/**
 * Calculate match confidence score
 */
function calculateMatchScore(
  osmPlace: PlaceBase,
  fsqPlace: FoursquarePlace
): number {
  let score = 0;

  // Name similarity (0-0.6)
  const nameSimilarity = calculateStringSimilarity(
    osmPlace.name.toLowerCase(),
    fsqPlace.name.toLowerCase()
  );
  score += nameSimilarity * 0.6;

  // Distance penalty (0-0.3)
  const distance = calculateDistance(
    osmPlace.lat,
    osmPlace.lon,
    fsqPlace.geocodes.main.latitude,
    fsqPlace.geocodes.main.longitude
  );
  const distanceScore = Math.max(0, 1 - distance / SEARCH_RADIUS);
  score += distanceScore * 0.3;

  // Category match bonus (0-0.1)
  const hasMatchingCategory = fsqPlace.categories?.some((cat) =>
    cat.name.toLowerCase().includes('restaurant') ||
    cat.name.toLowerCase().includes('food')
  );
  if (hasMatchingCategory) {
    score += 0.1;
  }

  return score;
}

/**
 * Simple string similarity (Levenshtein-based approximation)
 */
function calculateStringSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;

  if (longer.length === 0) return 1.0;

  // Quick check for exact match
  if (str1 === str2) return 1.0;

  // Check if one contains the other
  if (longer.includes(shorter)) {
    return shorter.length / longer.length;
  }

  // Simple character overlap
  const set1 = new Set(str1.split(''));
  const set2 = new Set(str2.split(''));
  const intersection = new Set([...set1].filter((x) => set2.has(x)));

  return intersection.size / Math.max(set1.size, set2.size);
}

/**
 * Calculate distance between two coordinates (Haversine)
 */
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Merge cuisines from OSM and Foursquare
 */
function mergeCuisines(
  osmPlace: PlaceBase,
  fsqPlace: FoursquarePlace
): string[] {
  const cuisines = new Set<string>();

  // From OSM tags
  const osmCuisines = extractCuisines(osmPlace.tags);
  osmCuisines.forEach((c) => cuisines.add(c));

  // From Foursquare categories
  if (fsqPlace.categories) {
    fsqPlace.categories.forEach((cat) => {
      // Extract cuisine-like categories
      const name = cat.name;
      if (
        !name.toLowerCase().includes('restaurant') &&
        !name.toLowerCase().includes('food')
      ) {
        cuisines.add(name);
      }
    });
  }

  return Array.from(cuisines);
}

/**
 * Format Foursquare address
 */
function formatAddress(location: FoursquarePlace['location']): string | undefined {
  if (!location) return undefined;

  const parts = [
    location.address,
    location.locality,
    location.postcode,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : undefined;
}

/**
 * Convert PlaceBase to basic PlaceCard
 */
function placeBaseToCard(place: PlaceBase): PlaceCard {
  return {
    id: place.id,
    name: place.name,
    lat: place.lat,
    lon: place.lon,
    address: [
      place.tags['addr:street'],
      place.tags['addr:housenumber'],
    ]
      .filter(Boolean)
      .join(' ') || undefined,
    phone: place.tags.phone,
    website: place.tags.website,
    categories: extractCuisines(place.tags),
    source: 'osm',
  };
}

/**
 * Batch enrich places with rate limiting
 */
export async function batchEnrichPlaces(
  places: PlaceBase[],
  apiKey: string,
  maxConcurrent = 3
): Promise<PlaceCard[]> {
  const results: PlaceCard[] = [];
  
  // Process in batches to respect rate limits
  for (let i = 0; i < places.length; i += maxConcurrent) {
    const batch = places.slice(i, i + maxConcurrent);
    const batchResults = await Promise.all(
      batch.map((place) => enrichPlace(place, apiKey))
    );
    results.push(...batchResults);
    
    // Small delay between batches
    if (i + maxConcurrent < places.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  return results;
}
