'use client';

/**
 * List of restaurant cards with sorting and hover sync
 */

import { PlaceCard, SortOption } from '@/types';
import { formatDistance, formatPriceLevel } from '@/lib/scoring';

interface PlaceListProps {
  places: PlaceCard[];
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  onPlaceHover?: (placeId: string | null) => void;
  onPlaceClick?: (place: PlaceCard) => void;
  highlightedPlaceId?: string;
  isLoading?: boolean;
}

export default function PlaceList({
  places,
  sortBy,
  onSortChange,
  onPlaceHover,
  onPlaceClick,
  highlightedPlaceId,
  isLoading,
}: PlaceListProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="bg-white rounded-xl p-4 animate-shimmer h-32"
          />
        ))}
      </div>
    );
  }

  if (places.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-8 text-center">
        <div className="text-6xl mb-4">🍽️</div>
        <h3 className="font-display text-xl font-semibold text-[#2a2520] mb-2">
          Aucun restaurant trouvé
        </h3>
        <p className="text-[#6b6560]">
          Essayez de déplacer la carte ou d'ajuster les filtres
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sort controls */}
      <div className="flex items-center gap-2 bg-white rounded-xl p-3">
        <span className="text-sm text-[#6b6560]">Trier par:</span>
        <div className="flex gap-2">
          {(['distance', 'rating', 'popularity', 'name'] as SortOption[]).map((option) => (
            <button
              key={option}
              onClick={() => onSortChange(option)}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-all ${
                sortBy === option
                  ? 'bg-[#2c5530] text-white'
                  : 'bg-[#faf8f4] text-[#6b6560] hover:bg-[#e8e3dc]'
              }`}
            >
              {option === 'distance' && 'Distance'}
              {option === 'rating' && 'Note'}
              {option === 'popularity' && 'Popularité'}
              {option === 'name' && 'Nom'}
            </button>
          ))}
        </div>
      </div>

      {/* Results count */}
      <div className="text-sm text-[#6b6560] px-2">
        {places.length} restaurant{places.length > 1 ? 's' : ''} trouvé{places.length > 1 ? 's' : ''}
      </div>

      {/* Place cards */}
      {places.map((place) => (
        <PlaceCardComponent
          key={place.id}
          place={place}
          isHighlighted={place.id === highlightedPlaceId}
          onHover={onPlaceHover}
          onClick={onPlaceClick}
        />
      ))}
    </div>
  );
}

function PlaceCardComponent({
  place,
  isHighlighted,
  onHover,
  onClick,
}: {
  place: PlaceCard;
  isHighlighted: boolean;
  onHover?: (placeId: string | null) => void;
  onClick?: (place: PlaceCard) => void;
}) {
  return (
    <div
      className={`bg-white rounded-xl p-4 cursor-pointer transition-all duration-300 card-hover ${
        isHighlighted
          ? 'ring-2 ring-[#d4a574] shadow-lg'
          : 'hover:shadow-md'
      }`}
      onMouseEnter={() => onHover?.(place.id)}
      onMouseLeave={() => onHover?.(null)}
      onClick={() => onClick?.(place)}
    >
      <div className="flex gap-4">
        {/* Photo */}
        {place.photos && place.photos.length > 0 ? (
          <img
            src={place.photos[0].url}
            alt={place.name}
            className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-20 h-20 rounded-lg bg-[#faf8f4] flex items-center justify-center text-3xl flex-shrink-0">
            🍽️
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Name and distance */}
          <div className="flex items-start justify-between gap-2 mb-1">
            <h4 className="font-display text-lg font-semibold text-[#2a2520] truncate">
              {place.name}
            </h4>
            {place.distance !== undefined && (
              <span className="text-sm text-[#6b6560] whitespace-nowrap">
                {formatDistance(place.distance)}
              </span>
            )}
          </div>

          {/* Rating and price */}
          <div className="flex items-center gap-3 mb-2">
            {place.rating && (
              <div className="flex items-center gap-1">
                <span className="text-yellow-500">⭐</span>
                <span className="text-sm font-medium text-[#2a2520]">
                  {place.rating.toFixed(1)}
                </span>
                {place.ratingCount && (
                  <span className="text-xs text-[#6b6560]">
                    ({place.ratingCount})
                  </span>
                )}
              </div>
            )}
            {place.priceLevel && (
              <span className="text-sm text-[#d4a574] font-medium">
                {formatPriceLevel(place.priceLevel)}
              </span>
            )}
            {place.isOpen !== undefined && (
              <span
                className={`text-xs px-2 py-1 rounded-full ${
                  place.isOpen
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {place.isOpen ? 'Ouvert' : 'Fermé'}
              </span>
            )}
          </div>

          {/* Categories */}
          {place.categories.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {place.categories.slice(0, 3).map((category) => (
                <span
                  key={category}
                  className="text-xs px-2 py-1 bg-[#faf8f4] text-[#6b6560] rounded-full"
                >
                  {category}
                </span>
              ))}
            </div>
          )}

          {/* Address */}
          {place.address && (
            <p className="text-xs text-[#6b6560] truncate">
              📍 {place.address}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
