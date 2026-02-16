'use client';

/**
 * Main Restaurant Finder page
 * Combines map, filters, and list views
 */

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { PlaceCard, PlaceFilters, SortOption, BBox } from '@/types';
import FilterPanel from '@/components/FilterPanel';
import PlaceList from '@/components/PlaceList';
import PlaceDetail from '@/components/PlaceDetail';
import {
  filterPlaces,
  sortPlaces,
  addDistances,
  getUniqueCuisines,
} from '@/lib/scoring';

// Dynamic import to avoid SSR issues with Leaflet
const MapComponent = dynamic(() => import('@/components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#faf8f4]">
      <div className="text-center">
        <div className="text-6xl mb-4 animate-pulse">🗺️</div>
        <div className="text-[#6b6560]">Chargement de la carte...</div>
      </div>
    </div>
  ),
});

// Default center (Paris)
const DEFAULT_LAT = parseFloat(process.env.NEXT_PUBLIC_DEFAULT_LAT || '48.8566');
const DEFAULT_LNG = parseFloat(process.env.NEXT_PUBLIC_DEFAULT_LNG || '2.3522');
const DEFAULT_ZOOM = parseInt(process.env.NEXT_PUBLIC_DEFAULT_ZOOM || '13');

export default function HomePage() {
  // State
  const [allPlaces, setAllPlaces] = useState<PlaceCard[]>([]);
  const [filteredPlaces, setFilteredPlaces] = useState<PlaceCard[]>([]);
  const [filters, setFilters] = useState<PlaceFilters>({});
  const [sortBy, setSortBy] = useState<SortOption>('distance');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedPlaceId, setHighlightedPlaceId] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<PlaceCard | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [center, setCenter] = useState<[number, number]>([DEFAULT_LAT, DEFAULT_LNG]);
  const [showFilters, setShowFilters] = useState(true);

  // Fetch places when map bounds change
  const handleBoundsChange = useCallback(async (bounds: any, zoom: number) => {
    setIsLoading(true);
    setError(null);

    try {
      // Get bbox
      const bbox: BBox = {
        minLat: bounds.getSouth(),
        maxLat: bounds.getNorth(),
        minLon: bounds.getWest(),
        maxLon: bounds.getEast(),
      };

      // Get center
      const mapCenter = bounds.getCenter();
      setCenter([mapCenter.lat, mapCenter.lng]);

      // Fetch from Overpass
      const overpassRes = await fetch(
        `/api/osm/overpass?bbox=${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}&zoom=${zoom}`
      );

      if (!overpassRes.ok) {
        throw new Error('Failed to fetch places from OpenStreetMap');
      }

      const overpassData = await overpassRes.json();
      const places = overpassData.places || [];

      if (places.length === 0) {
        setAllPlaces([]);
        setFilteredPlaces([]);
        return;
      }

      // Enrich with Foursquare (limit to first 20 for demo)
      const placesToEnrich = places.slice(0, 20);
      const enrichRes = await fetch('/api/places/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ places: placesToEnrich }),
      });

      let enrichedPlaces = places;
      if (enrichRes.ok) {
        const enrichData = await enrichRes.json();
        enrichedPlaces = [
          ...enrichData.places,
          ...places.slice(20), // Add non-enriched places
        ];
      }

      // Add distances
      const placesWithDistance = addDistances(
        enrichedPlaces,
        mapCenter.lat,
        mapCenter.lng
      );

      setAllPlaces(placesWithDistance);
    } catch (err) {
      console.error('Error fetching places:', err);
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Apply filters and sorting when places or filters change
  useEffect(() => {
    let result = [...allPlaces];

    // Filter
    result = filterPlaces(result, filters);

    // Sort
    result = sortPlaces(result, sortBy);

    setFilteredPlaces(result);
  }, [allPlaces, filters, sortBy]);

  // Get unique cuisines for filter
  const availableCuisines = getUniqueCuisines(allPlaces);

  // Reset filters
  const handleResetFilters = () => {
    setFilters({});
  };

  // Toggle favorite
  const handleToggleFavorite = async (place: PlaceCard) => {
    const isFavorite = favorites.has(place.id);

    if (isFavorite) {
      // Remove
      await fetch('/api/favorites', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId: place.id }),
      });
      setFavorites((prev) => {
        const next = new Set(prev);
        next.delete(place.id);
        return next;
      });
    } else {
      // Add
      await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place }),
      });
      setFavorites((prev) => new Set(prev).add(place.id));
    }
  };

  // Load favorites on mount
  useEffect(() => {
    fetch('/api/favorites')
      .then((res) => res.json())
      .then((data) => {
        const ids = new Set(data.favorites?.map((f: any) => f.placeId) || []);
        setFavorites(ids);
      })
      .catch(console.error);
  }, []);

  return (
    <div className="h-screen flex flex-col bg-[#faf8f4]">
      {/* Header */}
      <header className="bg-white border-b border-[#e8e3dc] px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#2c5530]">
              Restaurant Finder
            </h1>
            <p className="text-sm text-[#6b6560] mt-1">
              Découvrez les meilleurs restaurants près de vous
            </p>
          </div>
          
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="lg:hidden px-4 py-2 bg-[#2c5530] text-white rounded-lg hover:bg-[#1a3d1f] transition-colors"
          >
            {showFilters ? 'Masquer' : 'Filtres'}
          </button>
        </div>

        {/* Stats */}
        {allPlaces.length > 0 && (
          <div className="mt-4 flex gap-6 text-sm">
            <div>
              <span className="text-[#6b6560]">Total:</span>{' '}
              <span className="font-semibold text-[#2a2520]">{allPlaces.length}</span>
            </div>
            <div>
              <span className="text-[#6b6560]">Affichés:</span>{' '}
              <span className="font-semibold text-[#2c5530]">{filteredPlaces.length}</span>
            </div>
            <div>
              <span className="text-[#6b6560]">Enrichis:</span>{' '}
              <span className="font-semibold text-[#d4a574]">
                {allPlaces.filter((p) => p.source === 'enriched').length}
              </span>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Filters */}
        <aside
          className={`w-80 bg-[#faf8f4] border-r border-[#e8e3dc] p-4 overflow-y-auto transition-all ${
            showFilters ? 'block' : 'hidden lg:block'
          }`}
        >
          <FilterPanel
            filters={filters}
            availableCuisines={availableCuisines}
            onFiltersChange={setFilters}
            onReset={handleResetFilters}
          />
        </aside>

        {/* Map */}
        <div className="flex-1 relative">
          <MapComponent
            places={filteredPlaces}
            center={center}
            zoom={DEFAULT_ZOOM}
            onBoundsChange={handleBoundsChange}
            onPlaceClick={setSelectedPlace}
            highlightedPlaceId={highlightedPlaceId}
          />

          {/* Loading overlay */}
          {isLoading && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] glass-effect px-4 py-2 rounded-full shadow-lg">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-[#2c5530] border-t-transparent rounded-full animate-spin" />
                <span className="text-sm font-medium text-[#2a2520]">
                  Chargement...
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar - List */}
        <aside className="w-96 bg-[#faf8f4] border-l border-[#e8e3dc] p-4 overflow-y-auto hidden xl:block">
          <PlaceList
            places={filteredPlaces}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onPlaceHover={setHighlightedPlaceId}
            onPlaceClick={setSelectedPlace}
            highlightedPlaceId={highlightedPlaceId}
            isLoading={isLoading}
          />
        </aside>
      </div>

      {/* Place detail modal */}
      {selectedPlace && (
        <PlaceDetail
          place={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onToggleFavorite={handleToggleFavorite}
          isFavorite={favorites.has(selectedPlace.id)}
        />
      )}
    </div>
  );
}
