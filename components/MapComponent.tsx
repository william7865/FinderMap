'use client';

/**
 * Interactive map component using React Leaflet
 * Displays restaurants with clustering and synchronization
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.markercluster';
import { PlaceCard } from '@/types';

// Fix Leaflet default icon issue with Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom restaurant icon
const restaurantIcon = L.divIcon({
  className: 'custom-marker',
  html: `
    <div style="
      background: #2c5530;
      width: 32px;
      height: 32px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <span style="
        transform: rotate(45deg);
        color: white;
        font-size: 16px;
      ">🍽️</span>
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

// Highlighted marker
const highlightedIcon = L.divIcon({
  className: 'custom-marker-highlight',
  html: `
    <div style="
      background: #d4a574;
      width: 40px;
      height: 40px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 4px solid white;
      box-shadow: 0 4px 16px rgba(212, 165, 116, 0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      animation: pulse 1.5s ease-in-out infinite;
    ">
      <span style="
        transform: rotate(45deg);
        color: white;
        font-size: 20px;
      ">🍽️</span>
    </div>
  `,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40],
});

interface MapComponentProps {
  places: PlaceCard[];
  center: [number, number];
  zoom: number;
  onBoundsChange: (bounds: L.LatLngBounds, zoom: number) => void;
  onPlaceClick?: (place: PlaceCard) => void;
  highlightedPlaceId?: string;
}

function MapEvents({
  onBoundsChange,
}: {
  onBoundsChange: (bounds: L.LatLngBounds, zoom: number) => void;
}) {
  const map = useMapEvents({
    moveend: () => {
      const bounds = map.getBounds();
      const zoom = map.getZoom();
      onBoundsChange(bounds, zoom);
    },
    zoomend: () => {
      const bounds = map.getBounds();
      const zoom = map.getZoom();
      onBoundsChange(bounds, zoom);
    },
  });

  return null;
}

export default function MapComponent({
  places,
  center,
  zoom,
  onBoundsChange,
  onPlaceClick,
  highlightedPlaceId,
}: MapComponentProps) {
  const mapRef = useRef<L.Map | null>(null);
  const markerClusterGroupRef = useRef<any>(null);

  // Debounce bounds change to avoid excessive API calls
  const debouncedBoundsChange = useCallback(
    debounce((bounds: L.LatLngBounds, zoom: number) => {
      onBoundsChange(bounds, zoom);
    }, 500),
    [onBoundsChange]
  );

  // Initialize marker cluster group
  useEffect(() => {
    if (!mapRef.current || markerClusterGroupRef.current) return;

    markerClusterGroupRef.current = (L as any).markerClusterGroup({
      chunkedLoading: true,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      maxClusterRadius: 50,
    });

    mapRef.current.addLayer(markerClusterGroupRef.current);

    return () => {
      if (markerClusterGroupRef.current) {
        markerClusterGroupRef.current.clearLayers();
      }
    };
  }, []);

  // Update markers when places change
  useEffect(() => {
    if (!markerClusterGroupRef.current) return;

    // Clear existing markers
    markerClusterGroupRef.current.clearLayers();

    // Add new markers
    places.forEach((place) => {
      const isHighlighted = place.id === highlightedPlaceId;
      const icon = isHighlighted ? highlightedIcon : restaurantIcon;

      const marker = L.marker([place.lat, place.lon], { icon });

      // Popup content
      const popupContent = `
        <div class="min-w-[200px]">
          <h3 class="font-display text-lg font-semibold mb-2">${place.name}</h3>
          ${place.rating ? `<div class="text-sm mb-1">⭐ ${place.rating.toFixed(1)}/10</div>` : ''}
          ${place.categories.length > 0 ? `<div class="text-sm text-gray-600">${place.categories.slice(0, 2).join(', ')}</div>` : ''}
          ${place.address ? `<div class="text-xs text-gray-500 mt-2">${place.address}</div>` : ''}
        </div>
      `;

      marker.bindPopup(popupContent);

      // Click handler
      if (onPlaceClick) {
        marker.on('click', () => {
          onPlaceClick(place);
        });
      }

      markerClusterGroupRef.current.addLayer(marker);
    });
  }, [places, highlightedPlaceId, onPlaceClick]);

  // Fly to highlighted place
  useEffect(() => {
    if (!mapRef.current || !highlightedPlaceId) return;

    const place = places.find((p) => p.id === highlightedPlaceId);
    if (place) {
      mapRef.current.flyTo([place.lat, place.lon], 16, {
        duration: 0.5,
      });
    }
  }, [highlightedPlaceId, places]);

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      style={{ height: '100%', width: '100%' }}
      ref={mapRef}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapEvents onBoundsChange={debouncedBoundsChange} />
    </MapContainer>
  );
}

// Debounce utility
function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };

    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}
