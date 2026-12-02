import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getAllAvailableStops } from "../../data/destinations.js";
import { searchPlaces } from "../../services/places.service.js";

/**
 * InlineCustomStopInput
 * 
 * Renders an intelligent custom stop input directly inside the Journey / Itinerary timeline.
 * Features:
 * - Instant automatic focus on mount
 * - Live Places Autocomplete (cities, towns, attractions, hotels, landmarks)
 * - Keyboard navigation (Arrow keys, Enter, Escape)
 * - Safe addition of any custom stop without restricting to predefined locations
 * - Cancel / Dismiss action
 */
export default function InlineCustomStopInput({
  slotLetter = "C",
  primaryWaypoints = [],
  currentDestination,
  pickupLocation = "Bangalore",
  existingStops = [],
  onSelectStop,
  onCancel,
  className = "",
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [validationError, setValidationError] = useState("");
  const inputRef = useRef(null);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  // Auto-focus input immediately upon mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Existing stop IDs & names to avoid duplicates
  const existingStopNames = new Set(
    existingStops.map((s) => (s.name || s.id || "").toLowerCase().trim())
  );

  // Quick recommendations when query is empty
  const [quickRecommendations, setQuickRecommendations] = useState([]);
  useEffect(() => {
    try {
      const allStops = getAllAvailableStops();
      const destName = (
        typeof currentDestination === "object"
          ? currentDestination?.name
          : currentDestination || ""
      ).toLowerCase();

      const filtered = allStops
        .filter(
          (s) =>
            !existingStopNames.has(s.name?.toLowerCase().trim()) &&
            s.name?.toLowerCase().trim() !== destName
        )
        .slice(0, 5);
      setQuickRecommendations(filtered);
    } catch (_) {}
  }, [currentDestination, existingStops]);

  // Live Places Search when query changes
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setHighlightedIndex(-1);
      setIsLoading(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        const places = await searchPlaces(q, { isStop: true });
        // Deduplicate against existing stops
        const annotated = places.map((item) => ({
          ...item,
          isAlreadyAdded: existingStopNames.has((item.name || "").toLowerCase().trim()),
        }));
        setResults(annotated.slice(0, 8));
        setHighlightedIndex(annotated.findIndex((r) => !r.isAlreadyAdded));
      } catch (err) {
        console.warn("Stop search error:", err);
      } finally {
        setIsLoading(false);
      }
    }, 180);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, existingStops]);

  const handleSelect = (item) => {
    setValidationError("");
    const cleanName = (item.name || item).trim();

    if (!cleanName) {
      setValidationError("Please enter a valid stop name.");
      return;
    }

    const destName = (
      typeof currentDestination === "object"
        ? currentDestination?.name
        : currentDestination || ""
    ).toLowerCase().trim();

    if (cleanName.toLowerCase() === destName) {
      setValidationError(`"${cleanName}" is already your destination.`);
      return;
    }

    if (pickupLocation && cleanName.toLowerCase() === pickupLocation.toLowerCase().split(",")[0].trim()) {
      setValidationError(`"${cleanName}" matches your pickup origin.`);
      return;
    }

    if (existingStopNames.has(cleanName.toLowerCase())) {
      setValidationError(`"${cleanName}" is already in your itinerary.`);
      return;
    }

    if (onSelectStop) {
      onSelectStop({
        id: item.id || `stop-${Date.now()}-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        name: cleanName,
        image: item.image || item.raw?.image,
        alt: item.alt || cleanName,
        distance: item.distance || "En-route",
        distanceKm: item.distanceKm || 0,
        categoryName: item.categoryName || item.type || "Custom Stop",
        isPrimary: Boolean(item.isPrimary),
        isCustom: Boolean(item.isCustom || !item.isCurated),
        lat: item.lat,
        lng: item.lon || item.lng,
      });
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (onCancel) onCancel();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) {
        setHighlightedIndex((prev) =>
          prev <= 0 ? results.length - 1 : prev - 1
        );
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (
        highlightedIndex >= 0 &&
        highlightedIndex < results.length &&
        results[highlightedIndex]
      ) {
        handleSelect(results[highlightedIndex]);
      } else if (query.trim()) {
        handleSelect({
          id: `custom-${query.trim().toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
          name: query.trim(),
          isCustom: true,
          type: "Custom Stop",
        });
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full p-3.5 rounded-2xl bg-orange/5 dark:bg-orange/10 border-2 border-dashed border-orange/40 shadow-sm transition-all ${className}`}
    >
      <div className="flex items-center gap-3">
        {/* Slot Marker */}
        <div className="w-8 h-8 rounded-lg bg-orange text-white flex items-center justify-center font-heading font-black text-xs shrink-0 shadow-xs">
          {slotLetter}
        </div>

        {/* Input Field */}
        <div className="relative flex-1">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setValidationError("");
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type any city, town, attraction, hotel, landmark..."
            className="w-full px-3 py-2 text-xs sm:text-sm font-semibold text-charcoal dark:text-white bg-white dark:bg-[#07111F] border border-orange/40 rounded-xl placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange/30 focus:border-orange pr-8"
          />
          {isLoading && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 border-2 border-orange border-t-transparent rounded-full animate-spin" />
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (query.trim()) {
                handleSelect({
                  id: `custom-${query.trim().toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
                  name: query.trim(),
                  isCustom: true,
                });
              }
            }}
            disabled={!query.trim()}
            className="px-3 py-1.5 rounded-xl bg-orange hover:bg-orangeLight disabled:opacity-40 text-white font-bold text-xs cursor-pointer shadow-xs transition-all"
          >
            Add
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>

      {validationError && (
        <p className="mt-2 text-xs font-semibold text-rose-500 dark:text-rose-400 px-1">
          {validationError}
        </p>
      )}

      {/* Dropdown Suggestions */}
      <AnimatePresence>
        {results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-2.5 p-2 bg-white dark:bg-[#0E1A29] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl max-h-56 overflow-y-auto space-y-1 z-30"
          >
            {results.map((item, idx) => {
              const isSelected = highlightedIndex === idx;
              return (
                <button
                  key={item.id || idx}
                  type="button"
                  disabled={item.isAlreadyAdded}
                  onClick={() => handleSelect(item)}
                  className={`w-full text-left p-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    item.isAlreadyAdded
                      ? "opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-900/40"
                      : isSelected
                      ? "bg-orange/15 text-orange font-bold border border-orange/30"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm shrink-0">{item.icon || "📍"}</span>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{item.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">{item.detail}</p>
                    </div>
                  </div>
                  {item.isAlreadyAdded && (
                    <span className="text-[10px] text-slate-400 shrink-0 font-medium">Added</span>
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Suggestions when query is empty */}
      {!query && quickRecommendations.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-orange/20 flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
            Quick Suggestions:
          </span>
          {quickRecommendations.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelect(s)}
              className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 hover:bg-orange/15 hover:text-orange text-[11px] font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors shadow-2xs"
            >
              + {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
