/**
 * ZENERA TRIPS — Intelligent Places & Geocoding Autocomplete Service
 * 
 * Combines:
 * 1. Curated Zenera destinations & sightseeing spots catalog
 * 2. Google Places Autocomplete API (when VITE_GOOGLE_MAPS_API_KEY is configured)
 * 3. Live high-accuracy Places & Geocoding API (Photon / OpenStreetMap) with South India / India centroid bias
 * 4. Instant custom destination creation for any user-entered location
 */

import { DESTINATIONS, getAllAvailableStops } from "../data/destinations.js";
import { CANONICAL_COORDINATES } from "./routeValidation.service.ts";

// In-memory caches for instant retrieval
const placeCache = new Map();
const geocodeCache = new Map();

// Top recommended pickup locations in/around Bangalore
export const POPULAR_BANGALORE_PICKUPS = [
  {
    id: "pickup-blr-center",
    name: "Bangalore",
    detail: "Karnataka, India",
    type: "city",
    icon: "🏙️",
    lat: 12.9716,
    lon: 77.5946,
  },
  {
    id: "pickup-blr-airport",
    name: "Kempegowda International Airport (BLR)",
    detail: "Devanahalli, Bangalore",
    type: "airport",
    icon: "✈️",
    lat: 13.1986,
    lon: 77.7066,
  },
  {
    id: "pickup-blr-majestic",
    name: "Majestic / Kempegowda Bus Station",
    detail: "Central Bangalore",
    type: "station",
    icon: "🚆",
    lat: 12.9767,
    lon: 77.5713,
  },
  {
    id: "pickup-blr-whitefield",
    name: "Whitefield",
    detail: "East Bangalore, IT Corridor",
    type: "locality",
    icon: "📍",
    lat: 12.9698,
    lon: 77.7499,
  },
  {
    id: "pickup-blr-ecity",
    name: "Electronic City",
    detail: "South Bangalore",
    type: "locality",
    icon: "📍",
    lat: 12.8452,
    lon: 77.6602,
  },
  {
    id: "pickup-blr-indiranagar",
    name: "Indiranagar",
    detail: "East Bangalore",
    type: "locality",
    icon: "📍",
    lat: 12.9784,
    lon: 77.6408,
  },
  {
    id: "pickup-blr-koramangala",
    name: "Koramangala",
    detail: "South Bangalore",
    type: "locality",
    icon: "📍",
    lat: 12.9352,
    lon: 77.6245,
  },
  {
    id: "pickup-blr-hsr",
    name: "HSR Layout",
    detail: "South-East Bangalore",
    type: "locality",
    icon: "📍",
    lat: 12.9121,
    lon: 77.6446,
  },
];

/**
 * Top curated weekend / holiday outstation destinations from Bangalore
 * Generated dynamically from authoritative DESTINATIONS dataset
 */
export const POPULAR_DESTINATIONS = DESTINATIONS.map((dest) => ({
  id: `dest-${dest.id}`,
  destId: dest.id,
  name: dest.name,
  detail: `${dest.state || "Karnataka"}${dest.distance ? ` • ${dest.distance}` : ""}`,
  type: "destination",
  icon: "🌟",
  distance: dest.distance || "",
  isCurated: true,
  raw: dest,
}));

/**
 * Maps OSM place types / properties to user-friendly icons and category labels
 */
function getPlaceMetadata(p) {
  const osmVal = (p.osm_value || p.osm_key || "").toLowerCase();
  const name = (p.name || "").toLowerCase();

  if (osmVal.includes("aerodrome") || osmVal.includes("airport") || name.includes("airport")) {
    return { icon: "✈️", category: "Airport" };
  }
  if (osmVal.includes("hotel") || osmVal.includes("resort") || osmVal.includes("guest_house") || name.includes("resort") || name.includes("hotel")) {
    return { icon: "🏨", category: "Hotel / Resort" };
  }
  if (
    osmVal.includes("attraction") ||
    osmVal.includes("viewpoint") ||
    osmVal.includes("monument") ||
    osmVal.includes("castle") ||
    osmVal.includes("palace") ||
    osmVal.includes("fort") ||
    osmVal.includes("temple") ||
    osmVal.includes("museum") ||
    osmVal.includes("theme_park")
  ) {
    return { icon: "🏛️", category: "Attraction / Landmark" };
  }
  if (osmVal.includes("station") || name.includes("railway") || name.includes("bus stand")) {
    return { icon: "🚆", category: "Transit Station" };
  }
  if (osmVal.includes("city") || osmVal.includes("town")) {
    return { icon: "🏙️", category: "City / Town" };
  }
  if (osmVal.includes("village") || osmVal.includes("hamlet")) {
    return { icon: "🏡", category: "Town / Village" };
  }
  return { icon: "📍", category: "Location" };
}

/**
 * Search local curated destinations and sightseeing spots instantly
 */
function searchLocalDestinationsAndStops(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results = [];
  const seen = new Set();

  // 1. Check primary curated destinations
  DESTINATIONS.forEach((dest) => {
    const matchName = dest.name.toLowerCase().includes(q);
    const matchState = (dest.state || "").toLowerCase().includes(q);
    const matchTagline = (dest.tagline || "").toLowerCase().includes(q);

    if (matchName || matchState || matchTagline) {
      if (!seen.has(dest.name.toLowerCase())) {
        seen.add(dest.name.toLowerCase());
        results.push({
          id: `local-dest-${dest.id}`,
          destId: dest.id,
          name: dest.name,
          detail: `${dest.state || "South India"}${dest.distance ? ` • ${dest.distance}` : ""} • Curated Getaway`,
          type: "destination",
          icon: "🌟",
          distance: dest.distance,
          isCurated: true,
          raw: dest,
        });
      }
    }
  });

  // 2. Check curated sightseeing stops
  try {
    const allStops = getAllAvailableStops();
    allStops.forEach((stop) => {
      const matchName = stop.name.toLowerCase().includes(q);
      const matchCat = (stop.categoryName || "").toLowerCase().includes(q);
      if (matchName || matchCat) {
        if (!seen.has(stop.name.toLowerCase())) {
          seen.add(stop.name.toLowerCase());
          results.push({
            id: `local-stop-${stop.id}`,
            name: stop.name,
            detail: `${stop.categoryName || "Sightseeing Spot"}${stop.distance ? ` • ${stop.distance}` : ""}`,
            type: "attraction",
            icon: "🏛️",
            distance: stop.distance,
            isCurated: true,
            raw: stop,
          });
        }
      }
    });
  } catch (_) {}

  return results;
}

/**
 * Fetch Google Places suggestions if Google Maps API is initialized or configured
 */
async function fetchGooglePlacesSuggestions(query) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey && !(typeof window !== "undefined" && window.google?.maps?.places)) {
    return [];
  }

  // If Google Maps JavaScript SDK is loaded on window
  if (typeof window !== "undefined" && window.google?.maps?.places?.AutocompleteService) {
    return new Promise((resolve) => {
      try {
        const service = new window.google.maps.places.AutocompleteService();
        service.getPlacePredictions(
          {
            input: query,
            componentRestrictions: { country: "in" },
          },
          (predictions, status) => {
            if (status === window.google.maps.places.PlacesServiceStatus.OK && Array.isArray(predictions)) {
              const mapped = predictions.map((p, idx) => ({
                id: `google-place-${p.place_id || idx}`,
                name: p.structured_formatting?.main_text || p.description,
                detail: p.structured_formatting?.secondary_text || "India",
                type: "place",
                icon: "📍",
                placeId: p.place_id,
              }));
              resolve(mapped);
            } else {
              resolve([]);
            }
          }
        );
      } catch {
        resolve([]);
      }
    });
  }

  return [];
}

/**
 * Fetch live place suggestions from Maps API (Photon Geocoder with Bangalore/India centroid bias)
 */
async function fetchMapsApiPlaces(query, signal) {
  const q = query.trim();
  if (!q || q.length < 2) return [];

  try {
    // Photon Geocoder API with South India centroid bias (12.9716, 77.5946)
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lat=12.9716&lon=77.5946`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Maps API response ${res.status}`);

    const data = await res.json();
    if (!data || !Array.isArray(data.features)) return [];

    return data.features
      .map((f, idx) => {
        const p = f.properties || {};
        const name = p.name || p.street || p.city || q;
        const meta = getPlaceMetadata(p);

        const parts = [
          p.city && p.city !== name ? p.city : null,
          p.district && p.district !== name ? p.district : null,
          p.state,
          p.country && p.country !== "India" ? p.country : "India",
        ].filter(Boolean);

        return {
          id: `maps-${p.osm_id || idx}-${name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
          name: name,
          detail: parts.join(", ") || meta.category,
          type: meta.category,
          icon: meta.icon,
          lat: f.geometry?.coordinates?.[1],
          lon: f.geometry?.coordinates?.[0],
          isCustom: true,
        };
      })
      .filter((item) => item.name && item.name.length > 0);
  } catch (err) {
    if (err.name === "AbortError") return [];
    console.warn("SAFE DIAGNOSTIC — Live Maps API fallback:", err.message);
    return [];
  }
}

/**
 * Resolve geocoded coordinates for any place by name
 */
export async function geocodePlace(placeName) {
  if (!placeName) return null;
  const clean = String(typeof placeName === "object" ? placeName.name || placeName.id : placeName).trim();
  if (!clean) return null;

  const cacheKey = clean.toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey);
  }

  // 1. Check known canonical coordinates
  for (const [key, coords] of Object.entries(CANONICAL_COORDINATES)) {
    if (cacheKey.includes(key) || key.includes(cacheKey)) {
      const res = { lat: coords.lat, lng: coords.lng, name: clean };
      geocodeCache.set(cacheKey, res);
      return res;
    }
  }

  // 2. Query Photon Geocoder
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&limit=1&lat=12.9716&lon=77.5946`;
    const response = await fetch(url);
    if (response.ok) {
      const json = await response.json();
      const firstFeature = json?.features?.[0];
      if (firstFeature?.geometry?.coordinates) {
        const [lon, lat] = firstFeature.geometry.coordinates;
        const res = {
          lat: Number(lat),
          lng: Number(lon),
          name: clean,
          city: firstFeature.properties?.city || firstFeature.properties?.name || clean,
          state: firstFeature.properties?.state || "",
        };
        geocodeCache.set(cacheKey, res);
        return res;
      }
    }
  } catch (_) {}

  return null;
}

/**
 * Search places for Pickups, Destinations, or Intermediate Stops.
 * Gives users complete freedom to select curated locations or any custom location in India.
 * 
 * @param {string} query Search input
 * @param {object} options Options { signal, isPickup, isStop }
 */
export async function searchPlaces(query = "", options = {}) {
  const q = (query || "").trim();

  // DEFAULT SUGGESTIONS WHEN EMPTY
  if (!q) {
    if (options.isPickup) {
      return POPULAR_BANGALORE_PICKUPS;
    }
    return POPULAR_DESTINATIONS;
  }

  const cacheKey = `${options.isPickup ? "pickup" : "dest"}:${q.toLowerCase()}`;
  if (placeCache.has(cacheKey)) {
    return placeCache.get(cacheKey);
  }

  const merged = [];
  const seenNames = new Set();

  // 1. Curated destinations & stops (always fast and high priority)
  const localMatches = searchLocalDestinationsAndStops(q);
  localMatches.forEach((item) => {
    const key = item.name.toLowerCase().trim();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      merged.push(item);
    }
  });

  // 2. Google Places (if available)
  try {
    const googleMatches = await fetchGooglePlacesSuggestions(q);
    googleMatches.forEach((item) => {
      const key = item.name.toLowerCase().trim();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        merged.push(item);
      }
    });
  } catch (_) {}

  // 3. Live Maps API (Photon / OpenStreetMap)
  try {
    const apiMatches = await fetchMapsApiPlaces(q, options.signal);
    apiMatches.forEach((item) => {
      const key = item.name.toLowerCase().trim();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        merged.push(item);
      }
    });
  } catch (_) {}

  // 4. Custom Entry Option (allows user to select their exact typed query)
  const isExactMatch = seenNames.has(q.toLowerCase());
  if (!isExactMatch && q.length >= 2) {
    merged.push({
      id: `custom-choice-${q.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
      name: q,
      detail: `Enter "${q}" as custom ${options.isPickup ? "pickup" : options.isStop ? "stop" : "destination"}`,
      type: "Custom Location",
      icon: "✨",
      isCustom: true,
    });
  }

  const finalResults = merged.slice(0, 10);
  if (finalResults.length > 0) {
    placeCache.set(cacheKey, finalResults);
  }

  return finalResults;
}
