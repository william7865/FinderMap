'use client';

/**
 * Filter panel for restaurant search
 */

import { PlaceFilters } from '@/types';

interface FilterPanelProps {
  filters: PlaceFilters;
  availableCuisines: string[];
  onFiltersChange: (filters: PlaceFilters) => void;
  onReset: () => void;
}

export default function FilterPanel({
  filters,
  availableCuisines,
  onFiltersChange,
  onReset,
}: FilterPanelProps) {
  const updateFilter = <K extends keyof PlaceFilters>(
    key: K,
    value: PlaceFilters[K]
  ) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-semibold text-[#2c5530]">
          Filtres
        </h3>
        <button
          onClick={onReset}
          className="text-sm text-[#6b6560] hover:text-[#2c5530] transition-colors"
        >
          Réinitialiser
        </button>
      </div>

      {/* Rating filter */}
      <div>
        <label className="block text-sm font-medium text-[#2a2520] mb-2">
          ⭐ Note minimale
        </label>
        <select
          value={filters.minRating || ''}
          onChange={(e) =>
            updateFilter('minRating', e.target.value ? Number(e.target.value) : undefined)
          }
          className="w-full px-4 py-2 border border-[#e8e3dc] rounded-lg focus:ring-2 focus:ring-[#2c5530] focus:border-transparent outline-none"
        >
          <option value="">Toutes les notes</option>
          <option value="5">5+ / 10</option>
          <option value="6">6+ / 10</option>
          <option value="7">7+ / 10</option>
          <option value="8">8+ / 10</option>
          <option value="9">9+ / 10</option>
        </select>
      </div>

      {/* Reviews filter */}
      <div>
        <label className="block text-sm font-medium text-[#2a2520] mb-2">
          🔢 Nombre d'avis minimum
        </label>
        <select
          value={filters.minReviews || ''}
          onChange={(e) =>
            updateFilter('minReviews', e.target.value ? Number(e.target.value) : undefined)
          }
          className="w-full px-4 py-2 border border-[#e8e3dc] rounded-lg focus:ring-2 focus:ring-[#2c5530] focus:border-transparent outline-none"
        >
          <option value="">Tous les avis</option>
          <option value="5">5+ avis</option>
          <option value="10">10+ avis</option>
          <option value="25">25+ avis</option>
          <option value="50">50+ avis</option>
          <option value="100">100+ avis</option>
        </select>
      </div>

      {/* Price level filter */}
      <div>
        <label className="block text-sm font-medium text-[#2a2520] mb-2">
          💶 Niveau de prix
        </label>
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((level) => {
            const isSelected = filters.priceLevel?.includes(level);
            return (
              <button
                key={level}
                onClick={() => {
                  const current = filters.priceLevel || [];
                  const updated = isSelected
                    ? current.filter((l) => l !== level)
                    : [...current, level];
                  updateFilter('priceLevel', updated.length > 0 ? updated : undefined);
                }}
                className={`flex-1 py-2 rounded-lg font-medium transition-all ${
                  isSelected
                    ? 'bg-[#2c5530] text-white'
                    : 'bg-[#faf8f4] text-[#6b6560] hover:bg-[#e8e3dc]'
                }`}
              >
                {'€'.repeat(level)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cuisine filter */}
      {availableCuisines.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-[#2a2520] mb-2">
            🍽️ Type de cuisine
          </label>
          <div className="max-h-48 overflow-y-auto space-y-2 border border-[#e8e3dc] rounded-lg p-3">
            {availableCuisines.slice(0, 20).map((cuisine) => {
              const isSelected = filters.cuisines?.includes(cuisine);
              return (
                <label key={cuisine} className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={(e) => {
                      const current = filters.cuisines || [];
                      const updated = e.target.checked
                        ? [...current, cuisine]
                        : current.filter((c) => c !== cuisine);
                      updateFilter('cuisines', updated.length > 0 ? updated : undefined);
                    }}
                    className="w-4 h-4 text-[#2c5530] border-[#e8e3dc] rounded focus:ring-[#2c5530]"
                  />
                  <span className="text-sm text-[#2a2520] group-hover:text-[#2c5530] transition-colors">
                    {cuisine}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Open now filter */}
      <div>
        <label className="flex items-center gap-2 cursor-pointer group">
          <input
            type="checkbox"
            checked={filters.openNow || false}
            onChange={(e) => updateFilter('openNow', e.target.checked || undefined)}
            className="w-4 h-4 text-[#2c5530] border-[#e8e3dc] rounded focus:ring-[#2c5530]"
          />
          <span className="text-sm font-medium text-[#2a2520] group-hover:text-[#2c5530] transition-colors">
            🕒 Ouvert maintenant
          </span>
        </label>
      </div>

      {/* Distance filter */}
      <div>
        <label className="block text-sm font-medium text-[#2a2520] mb-2">
          📏 Distance maximale
        </label>
        <div className="space-y-2">
          <input
            type="range"
            min="100"
            max="5000"
            step="100"
            value={filters.maxDistance || 5000}
            onChange={(e) =>
              updateFilter('maxDistance', Number(e.target.value))
            }
            className="w-full accent-[#2c5530]"
          />
          <div className="text-sm text-[#6b6560] text-center">
            {filters.maxDistance
              ? `${filters.maxDistance >= 1000
                  ? `${(filters.maxDistance / 1000).toFixed(1)} km`
                  : `${filters.maxDistance} m`}`
              : 'Illimitée'}
          </div>
        </div>
      </div>
    </div>
  );
}
