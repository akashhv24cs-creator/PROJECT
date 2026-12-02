import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import {
  detectUserCity,
  getDynamicTripsForCity,
  POPULAR_ORIGIN_CITIES,
  SAVED_CITY_STORAGE_KEY,
  normalizeCityName,
} from "../../services/cityTrip.service";

export default function CityTripNavigation() {
  // Start with saved city or Bangalore (ensures crawlers see full HTML links immediately)
  const [currentCity, setCurrentCity] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(SAVED_CITY_STORAGE_KEY);
      if (saved && saved.trim()) {
        return normalizeCityName(saved);
      }
    }
    return "Bangalore";
  });

  const [isDetected, setIsDetected] = useState(false);
  const [hasPrompted, setHasPrompted] = useState(false);
  const [isCitySelectorOpen, setIsCitySelectorOpen] = useState(false);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsCitySelectorOpen(false);
      }
    };
    if (isCitySelectorOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isCitySelectorOpen]);

  // Automatic Location Detection on Mount
  useEffect(() => {
    let isMounted = true;

    // Check if user already manually chose a city
    const saved = localStorage.getItem(SAVED_CITY_STORAGE_KEY);
    if (saved && saved.trim()) {
      setCurrentCity(normalizeCityName(saved));
      setHasPrompted(true);
      return;
    }

    // Try automatic browser geolocation
    detectUserCity().then((loc) => {
      if (!isMounted) return;
      if (loc.city) {
        setCurrentCity(loc.city);
        setIsDetected(loc.isDetected);
      }
      setHasPrompted(true);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // Handle manual city selection
  const handleSelectCity = (cityName) => {
    const normalized = normalizeCityName(cityName);
    setCurrentCity(normalized);
    setIsDetected(false);
    setIsCitySelectorOpen(false);
    setCitySearchQuery("");

    // Persist user preference so they don't have to select it again
    if (typeof window !== "undefined") {
      localStorage.setItem(SAVED_CITY_STORAGE_KEY, normalized);
    }
  };

  // Re-run location detection if user taps "Detect My Location"
  const handleReDetect = () => {
    if (navigator.geolocation) {
      setIsCitySelectorOpen(false);
      detectUserCity().then((loc) => {
        if (loc.city) {
          setCurrentCity(loc.city);
          setIsDetected(loc.isDetected);
          if (typeof window !== "undefined") {
            localStorage.setItem(SAVED_CITY_STORAGE_KEY, loc.city);
          }
        }
      });
    }
  };

  // Dynamically generate outstation trip routes from the current starting city
  const trips = useMemo(() => {
    return getDynamicTripsForCity(currentCity);
  }, [currentCity]);

  // Filter available cities for manual selector
  const filteredCities = useMemo(() => {
    const q = citySearchQuery.trim().toLowerCase();
    if (!q) return POPULAR_ORIGIN_CITIES;
    return POPULAR_ORIGIN_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.state && c.state.toLowerCase().includes(q))
    );
  }, [citySearchQuery]);

  // JSON-LD Structured Data for Search Engine Crawlers
  const jsonLdData = useMemo(() => {
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": `Outstation Road Trips from ${currentCity} — Zenera Trips`,
      "description": `Discover popular outstation car rentals, tempo travellers and road trips originating from ${currentCity}.`,
      "itemListElement": trips.map((trip, idx) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "name": `${trip.origin} to ${trip.destination}`,
        "url": `https://zenera-trips.web.app${trip.url}`,
      })),
    };
  }, [currentCity, trips]);

  return (
    <section
      id="city-trips"
      aria-label="City-based Trip Navigation"
      className="py-12 sm:py-16 bg-[#F8FAFC] dark:bg-[#060D17] border-t border-[#E2E8F0] dark:border-[#1E2E42] transition-colors duration-200 select-none sm:select-auto"
    >
      {/* Schema.org Structured Data with XSS-safe encoding */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdData).replace(/</g, "\\u003c"),
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8 pb-5 border-b border-[#E2E8F0] dark:border-[#1E2E42]">
          <div>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-charcoal dark:text-white tracking-tight">
              Explore Trips From Your City
            </h2>

            {/* Location Indicator & City Switcher */}
            <div className="flex items-center gap-2 mt-1.5 text-xs sm:text-sm">
              <span className="text-slate-500 dark:text-slate-400">
                {isDetected ? "Your location:" : "Discover trips from:"}
              </span>

              {/* Active City Button (Triggers City Selector Dropdown) */}
              <div className="relative inline-block" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsCitySelectorOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 font-bold text-charcoal dark:text-white hover:text-orange dark:hover:text-orange underline decoration-slate-300 dark:decoration-slate-600 underline-offset-4 cursor-pointer transition-colors"
                  aria-expanded={isCitySelectorOpen}
                  aria-label={`Change current city: currently ${currentCity}`}
                >
                  <span>{currentCity}</span>
                  <span className="text-[11px] font-normal text-slate-400 hover:text-orange">
                    (Change)
                  </span>
                  <svg
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                      isCitySelectorOpen ? "rotate-180 text-orange" : ""
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {/* City Selection Dropdown Popover */}
                {isCitySelectorOpen && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-[#0E1A29] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Select Starting City
                      </span>
                      <button
                        type="button"
                        onClick={handleReDetect}
                        className="text-[11px] font-semibold text-orange hover:text-orangeLight cursor-pointer flex items-center gap-1"
                      >
                        Auto-Detect
                      </button>
                    </div>

                    {/* Search Input */}
                    <div className="mb-2.5">
                      <input
                        type="text"
                        value={citySearchQuery}
                        onChange={(e) => setCitySearchQuery(e.target.value)}
                        placeholder="Search city (e.g. Mumbai, Delhi...)"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#07111F] border border-slate-200 dark:border-slate-700 text-xs text-charcoal dark:text-white placeholder-slate-400 focus:outline-none focus:border-orange"
                        autoFocus
                      />
                    </div>

                    {/* City List */}
                    <div className="max-h-56 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
                      {filteredCities.map((city) => {
                        const isSelected = city.name.toLowerCase() === currentCity.toLowerCase();
                        return (
                          <button
                            key={city.name}
                            type="button"
                            onClick={() => handleSelectCity(city.name)}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-orange/10 text-orange font-bold"
                                : "text-charcoal dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#152436]"
                            }`}
                          >
                            <span>{city.name}</span>
                            <span className="text-[10px] text-slate-400">
                              {city.state}
                            </span>
                          </button>
                        );
                      })}

                      {filteredCities.length === 0 && citySearchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => handleSelectCity(citySearchQuery.trim())}
                          className="w-full text-left px-3 py-2 rounded-xl text-xs text-orange hover:bg-orange/10 font-bold transition-colors cursor-pointer"
                        >
                          Use "{citySearchQuery.trim()}"
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Notice */}
          <div className="text-xs text-slate-400 dark:text-slate-500">
            <span>Direct roundtrip and outstation chauffeur rides</span>
          </div>
        </div>

        {/* Dynamic Trip Navigation Links Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-3.5">
          {trips.map((trip) => (
            <div key={trip.id} className="min-w-0">
              <Link
                to={trip.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-baseline gap-1.5 text-xs sm:text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors truncate max-w-full"
                title={`Book outstation ride from ${trip.origin} to ${trip.destination} (opens in new tab)`}
              >
                <span className="group-hover:underline truncate">
                  {trip.origin} → {trip.destination}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 font-normal">
                  ({trip.distanceDisplay})
                </span>
              </Link>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

