/**
 * Core type definitions for the Restaurant Finder application
 */

// Base place from OSM Overpass
export interface PlaceBase {
  id: string; // OSM ID with prefix (node/123, way/456)
  name: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
  source: 'osm';
}

// Enriched place with Foursquare data
export interface PlaceCard {
  id: string; // OSM ID
  fsqId?: string; // Foursquare ID
  name: string;
  lat: number;
  lon: number;
  
  // Core info
  address?: string;
  phone?: string;
  website?: string;
  
  // Ratings & Social
  rating?: number; // 0-10 scale
  ratingCount?: number;
  popularity?: number; // Foursquare popularity score
  priceLevel?: number; // 1-4
  
  // Categories & Cuisine
  categories: string[]; // Normalized cuisine types
  primaryCategory?: string;
  
  // Status
  isOpen?: boolean;
  hours?: OpeningHours;
  
  // Media
  photos?: PlacePhoto[];
  
  // Metadata
  distance?: number; // Meters from user/center
  source: 'osm' | 'enriched';
  lastEnriched?: string; // ISO timestamp
}

export interface OpeningHours {
  isOpen: boolean;
  display: string[];
}

export interface PlacePhoto {
  url: string;
  width: number;
  height: number;
  source: 'foursquare' | 'osm';
}

// Map bounds
export interface BBox {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

// Filter options
export interface PlaceFilters {
  minRating?: number;
  minReviews?: number;
  priceLevel?: number[]; // [1,2,3,4]
  cuisines?: string[];
  openNow?: boolean;
  maxDistance?: number; // meters
}

// Sort options
export type SortOption = 'distance' | 'rating' | 'popularity' | 'name';

// Database types
export interface FavoritePlace {
  id: number;
  userId: string;
  placeId: string; // OSM ID
  fsqId?: string;
  name: string;
  lat: number;
  lon: number;
  metadata: PlaceCard; // Full place data
  createdAt: Date;
}

export interface PlaceMapping {
  id: number;
  osmId: string;
  fsqId: string;
  confidence: number; // 0-1
  lastVerified: Date;
}

// API Response types
export interface OverpassResponse {
  places: PlaceBase[];
  count: number;
  cached: boolean;
}

export interface EnrichmentResponse {
  places: PlaceCard[];
  enrichedCount: number;
  failedCount: number;
}

// Foursquare API types
export interface FoursquarePlace {
  fsq_id: string;
  name: string;
  geocodes: {
    main: {
      latitude: number;
      longitude: number;
    };
  };
  location: {
    address?: string;
    locality?: string;
    region?: string;
    postcode?: string;
    country?: string;
  };
  categories: Array<{
    id: number;
    name: string;
    short_name: string;
    plural_name: string;
    icon: {
      prefix: string;
      suffix: string;
    };
  }>;
  rating?: number;
  stats?: {
    total_photos?: number;
    total_ratings?: number;
    total_tips?: number;
  };
  popularity?: number;
  price?: number;
  hours?: {
    display: string;
    is_local_holiday: boolean;
    open_now: boolean;
    regular: Array<{
      day: number;
      open: string;
      close: string;
    }>;
  };
  tel?: string;
  website?: string;
  photos?: Array<{
    id: string;
    created_at: string;
    prefix: string;
    suffix: string;
    width: number;
    height: number;
  }>;
}
