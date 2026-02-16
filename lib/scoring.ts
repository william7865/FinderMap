/**
 * Scoring, filtering, and sorting utilities for places
 */

import { PlaceCard, PlaceFilters, SortOption } from '@/types';

/**
 * Calculate distance between two coordinates (meters)
 */
export function calculateDistance(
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
 * Add distance to each place from a center point
 */
export function addDistances(
  places: PlaceCard[],
  centerLat: number,
  centerLon: number
): PlaceCard[] {
  return places.map((place) => ({
    ...place,
    distance: calculateDistance(centerLat, centerLon, place.lat, place.lon),
  }));
}

/**
 * Filter places based on criteria
 */
export function filterPlaces(
  places: PlaceCard[],
  filters: PlaceFilters
): PlaceCard[] {
  return places.filter((place) => {
    // Min rating
    if (filters.minRating !== undefined) {
      if (!place.rating || place.rating < filters.minRating) {
        return false;
      }
    }

    // Min reviews
    if (filters.minReviews !== undefined) {
      if (!place.ratingCount || place.ratingCount < filters.minReviews) {
        return false;
      }
    }

    // Price level
    if (filters.priceLevel && filters.priceLevel.length > 0) {
      if (!place.priceLevel || !filters.priceLevel.includes(place.priceLevel)) {
        return false;
      }
    }

    // Cuisines
    if (filters.cuisines && filters.cuisines.length > 0) {
      const hasMatchingCuisine = place.categories.some((category) =>
        filters.cuisines!.some((filter) =>
          category.toLowerCase().includes(filter.toLowerCase())
        )
      );
      if (!hasMatchingCuisine) {
        return false;
      }
    }

    // Open now
    if (filters.openNow === true) {
      if (!place.isOpen) {
        return false;
      }
    }

    // Max distance
    if (filters.maxDistance !== undefined) {
      if (!place.distance || place.distance > filters.maxDistance) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Sort places based on option
 */
export function sortPlaces(
  places: PlaceCard[],
  sortBy: SortOption
): PlaceCard[] {
  const sorted = [...places];

  switch (sortBy) {
    case 'distance':
      sorted.sort((a, b) => {
        const distA = a.distance ?? Infinity;
        const distB = b.distance ?? Infinity;
        return distA - distB;
      });
      break;

    case 'rating':
      sorted.sort((a, b) => {
        const ratingA = a.rating ?? 0;
        const ratingB = b.rating ?? 0;
        // Higher rating first
        return ratingB - ratingA;
      });
      break;

    case 'popularity':
      sorted.sort((a, b) => {
        const popA = a.popularity ?? 0;
        const popB = b.popularity ?? 0;
        // Higher popularity first
        return popB - popA;
      });
      break;

    case 'name':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;

    default:
      break;
  }

  return sorted;
}

/**
 * Calculate a composite quality score for a place (0-100)
 */
export function calculateQualityScore(place: PlaceCard): number {
  let score = 50; // Base score

  // Rating contribution (0-30 points)
  if (place.rating) {
    score += (place.rating / 10) * 30;
  }

  // Review count contribution (0-15 points)
  if (place.ratingCount) {
    const reviewScore = Math.min(place.ratingCount / 100, 1) * 15;
    score += reviewScore;
  }

  // Popularity contribution (0-15 points)
  if (place.popularity) {
    score += (place.popularity / 1) * 15;
  }

  // Completeness bonus (0-10 points)
  let completeness = 0;
  if (place.address) completeness += 2;
  if (place.phone) completeness += 2;
  if (place.website) completeness += 2;
  if (place.photos && place.photos.length > 0) completeness += 2;
  if (place.hours) completeness += 2;
  score += completeness;

  return Math.min(Math.round(score), 100);
}

/**
 * Format distance for display
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Format price level
 */
export function formatPriceLevel(level?: number): string {
  if (!level) return '€';
  return '€'.repeat(Math.min(level, 4));
}

/**
 * Get unique cuisines from places
 */
export function getUniqueCuisines(places: PlaceCard[]): string[] {
  const cuisines = new Set<string>();
  
  places.forEach((place) => {
    place.categories.forEach((category) => {
      cuisines.add(category);
    });
  });

  return Array.from(cuisines).sort();
}

/**
 * Get price level distribution
 */
export function getPriceLevelDistribution(
  places: PlaceCard[]
): Record<number, number> {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  places.forEach((place) => {
    if (place.priceLevel && place.priceLevel >= 1 && place.priceLevel <= 4) {
      distribution[place.priceLevel]++;
    }
  });

  return distribution;
}

/**
 * Get statistics about the places
 */
export function getPlaceStats(places: PlaceCard[]) {
  const withRating = places.filter((p) => p.rating !== undefined);
  const withPrice = places.filter((p) => p.priceLevel !== undefined);
  const enriched = places.filter((p) => p.source === 'enriched');

  const avgRating = withRating.length > 0
    ? withRating.reduce((sum, p) => sum + (p.rating || 0), 0) / withRating.length
    : 0;

  return {
    total: places.length,
    enriched: enriched.length,
    withRating: withRating.length,
    withPrice: withPrice.length,
    avgRating: Math.round(avgRating * 10) / 10,
    uniqueCuisines: getUniqueCuisines(places).length,
  };
}
