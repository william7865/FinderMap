'use client';

/**
 * Detailed place information panel
 */

import { PlaceCard } from '@/types';
import { formatDistance, formatPriceLevel } from '@/lib/scoring';

interface PlaceDetailProps {
  place: PlaceCard | null;
  onClose: () => void;
  onToggleFavorite?: (place: PlaceCard) => void;
  isFavorite?: boolean;
}

export default function PlaceDetail({
  place,
  onClose,
  onToggleFavorite,
  isFavorite,
}: PlaceDetailProps) {
  if (!place) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[1000] flex items-end sm:items-center justify-center p-4 animate-fade-in">
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <div className="sticky top-0 bg-white border-b border-[#e8e3dc] p-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#2a2520] text-balance">
            {place.name}
          </h2>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-[#faf8f4] hover:bg-[#e8e3dc] flex items-center justify-center transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Photos */}
        {place.photos && place.photos.length > 0 && (
          <div className="grid grid-cols-3 gap-1 p-4">
            {place.photos.slice(0, 6).map((photo, idx) => (
              <img
                key={idx}
                src={photo.url}
                alt={`${place.name} photo ${idx + 1}`}
                className="w-full h-32 object-cover rounded-lg"
              />
            ))}
          </div>
        )}

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Quick info */}
          <div className="flex flex-wrap gap-4">
            {place.rating && (
              <div className="flex items-center gap-2">
                <span className="text-2xl">⭐</span>
                <div>
                  <div className="font-semibold text-[#2a2520]">
                    {place.rating.toFixed(1)} / 10
                  </div>
                  {place.ratingCount && (
                    <div className="text-xs text-[#6b6560]">
                      {place.ratingCount} avis
                    </div>
                  )}
                </div>
              </div>
            )}

            {place.priceLevel && (
              <div className="flex items-center gap-2">
                <span className="text-2xl">💶</span>
                <div>
                  <div className="font-semibold text-[#d4a574]">
                    {formatPriceLevel(place.priceLevel)}
                  </div>
                  <div className="text-xs text-[#6b6560]">Prix</div>
                </div>
              </div>
            )}

            {place.distance !== undefined && (
              <div className="flex items-center gap-2">
                <span className="text-2xl">📏</span>
                <div>
                  <div className="font-semibold text-[#2a2520]">
                    {formatDistance(place.distance)}
                  </div>
                  <div className="text-xs text-[#6b6560]">Distance</div>
                </div>
              </div>
            )}

            {place.isOpen !== undefined && (
              <div className="flex items-center gap-2">
                <span className="text-2xl">🕒</span>
                <div>
                  <div
                    className={`font-semibold ${
                      place.isOpen ? 'text-green-600' : 'text-red-600'
                    }`}
                  >
                    {place.isOpen ? 'Ouvert' : 'Fermé'}
                  </div>
                  <div className="text-xs text-[#6b6560]">Maintenant</div>
                </div>
              </div>
            )}
          </div>

          {/* Categories */}
          {place.categories.length > 0 && (
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2a2520] mb-3">
                Type de cuisine
              </h3>
              <div className="flex flex-wrap gap-2">
                {place.categories.map((category) => (
                  <span
                    key={category}
                    className="px-3 py-1 bg-[#2c5530] text-white rounded-full text-sm"
                  >
                    {category}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Contact info */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#2a2520]">
              Coordonnées
            </h3>

            {place.address && (
              <div className="flex gap-3">
                <span className="text-xl">📍</span>
                <div>
                  <div className="text-sm font-medium text-[#2a2520]">Adresse</div>
                  <div className="text-sm text-[#6b6560]">{place.address}</div>
                </div>
              </div>
            )}

            {place.phone && (
              <div className="flex gap-3">
                <span className="text-xl">📞</span>
                <div>
                  <div className="text-sm font-medium text-[#2a2520]">Téléphone</div>
                  <a
                    href={`tel:${place.phone}`}
                    className="text-sm text-[#2c5530] hover:underline"
                  >
                    {place.phone}
                  </a>
                </div>
              </div>
            )}

            {place.website && (
              <div className="flex gap-3">
                <span className="text-xl">🌐</span>
                <div>
                  <div className="text-sm font-medium text-[#2a2520]">Site web</div>
                  <a
                    href={place.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[#2c5530] hover:underline"
                  >
                    Visiter le site
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Hours */}
          {place.hours && place.hours.display && (
            <div>
              <h3 className="font-display text-lg font-semibold text-[#2a2520] mb-3">
                Horaires
              </h3>
              <div className="text-sm text-[#6b6560] space-y-1">
                {place.hours.display.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-[#e8e3dc]">
            <button
              onClick={() => onToggleFavorite?.(place)}
              className={`flex-1 py-3 rounded-xl font-medium transition-all ${
                isFavorite
                  ? 'bg-[#d4a574] text-white hover:bg-[#c89460]'
                  : 'bg-[#faf8f4] text-[#2a2520] hover:bg-[#e8e3dc]'
              }`}
            >
              {isFavorite ? '❤️ Retiré des favoris' : '🤍 Ajouter aux favoris'}
            </button>

            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 rounded-xl font-medium bg-[#2c5530] text-white hover:bg-[#1a3d1f] transition-colors text-center"
            >
              🗺️ Itinéraire
            </a>
          </div>

          {/* Source badge */}
          <div className="text-xs text-[#6b6560] text-center">
            {place.source === 'enriched'
              ? 'Données enrichies avec Foursquare'
              : 'Données OpenStreetMap'}
          </div>
        </div>
      </div>
    </div>
  );
}
