/**
 * ZENERA TRIPS — Dynamic City Trip & Location Navigation Service
 *
 * Automatically detects the visitor's location using browser Geolocation + Reverse Geocoding,
 * dynamically generates reachable outstation destinations from that city,
 * and handles permission denial with local persistence and manual city selection.
 */

import { DESTINATIONS } from "../data/destinations.js";
import {
  CANONICAL_COORDINATES,
  Coordinates,
  resolveLocationCoordinates,
  haversineDistanceKm,
} from "./routeValidation.service";
import { KNOWN_ROAD_DISTANCES } from "./route.service";

export interface TripRoute {
  id: string;
  origin: string;
  destination: string;
  destinationId: string;
  distanceKm: number;
  distanceDisplay: string;
  durationDisplay: string;
  state: string;
  url: string;
  guideUrl: string;
}

export interface CityLocation {
  city: string;
  state?: string;
  country?: string;
  isDetected: boolean;
  isManual: boolean;
  latitude?: number;
  longitude?: number;
}

// Key for persisting user's manual city choice
export const SAVED_CITY_STORAGE_KEY = "zenera_user_city";
export const LOCATION_PROMPTED_STORAGE_KEY = "zenera_geo_prompted";

// Major supported hub cities with canonical coordinates
export const POPULAR_ORIGIN_CITIES = [
  { name: "Bangalore", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { name: "Mumbai", state: "Maharashtra", lat: 19.0760, lng: 72.8777 },
  { name: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567 },
  { name: "Hyderabad", state: "Telangana", lat: 17.3850, lng: 78.4867 },
  { name: "Chennai", state: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
  { name: "Delhi", state: "Delhi", lat: 28.6139, lng: 77.2090 },
  { name: "Mysore", state: "Karnataka", lat: 12.2958, lng: 76.6394 },
  { name: "Mangalore", state: "Karnataka", lat: 12.9141, lng: 74.8560 },
  { name: "Coimbatore", state: "Tamil Nadu", lat: 11.0168, lng: 76.9558 },
  { name: "Kochi", state: "Kerala", lat: 9.9312, lng: 76.2673 },
  { name: "Goa", state: "Goa", lat: 15.2993, lng: 74.1240 },
  { name: "Hubli", state: "Karnataka", lat: 15.3647, lng: 75.1240 },
  { name: "Kolkata", state: "West Bengal", lat: 22.5726, lng: 88.3639 },
  { name: "Ahmedabad", state: "Gujarat", lat: 23.0225, lng: 72.5714 },
];

/**
 * Standardize city names (e.g. "Bengaluru" -> "Bangalore")
 */
export function normalizeCityName(rawName: string): string {
  if (!rawName) return "Bangalore";
  const clean = rawName.trim();
  const lower = clean.toLowerCase();

  if (lower.includes("bengaluru") || lower.includes("bangalore")) return "Bangalore";
  if (lower.includes("mysuru") || lower.includes("mysore")) return "Mysore";
  if (lower.includes("mangaluru") || lower.includes("mangalore")) return "Mangalore";
  if (lower.includes("bombay") || lower.includes("mumbai")) return "Mumbai";
  if (lower.includes("madras") || lower.includes("chennai")) return "Chennai";
  if (lower.includes("new delhi") || lower.includes("delhi")) return "Delhi";
  if (lower.includes("puducherry") || lower.includes("pondicherry")) return "Pondicherry";
  if (lower.includes("hubballi") || lower.includes("hubli")) return "Hubli";
  if (lower.includes("calicut") || lower.includes("kozhikode")) return "Kozhikode";
  if (lower.includes("cochin") || lower.includes("kochi")) return "Kochi";
  if (lower.includes("trivandrum") || lower.includes("thiruvananthapuram")) return "Trivandrum";
  if (lower.includes("chikkamagaluru") || lower.includes("chikmagalur")) return "Chikmagalur";

  // Return capitalized name
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/**
 * Reverse geocodes latitude and longitude into City & State using multi-tier resolution:
 * 1. BigDataCloud Client API (fast, free, CORS-enabled, no API key required)
 * 2. OpenStreetMap Nominatim API
 * 3. Geodesic distance to closest canonical Indian hub coordinate (100% offline guarantee)
 */
export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number,
  allowNearestHub = true
): Promise<{ city: string; state?: string }> {
  // 1. Try BigDataCloud API
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (res.ok) {
      const data = await res.json();
      const rawCity = data.city || data.locality || (allowNearestHub && data.principalSubdivision);
      if (rawCity && typeof rawCity === "string") {
        return {
          city: normalizeCityName(rawCity),
          state: data.principalSubdivision,
        };
      }
    }
  } catch (_) {
    // Continue to next tier
  }

  // 2. Try OpenStreetMap Nominatim
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      {
        headers: { "Accept-Language": "en" },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};
      const rawCity = addr.city || addr.town || addr.village || addr.county || addr.state_district;
      if (rawCity && typeof rawCity === "string") {
        return {
          city: normalizeCityName(rawCity),
          state: addr.state,
        };
      }
    }
  } catch (_) {
    // Continue to next tier
  }

  if (!allowNearestHub) throw new Error("Could not resolve pickup city");

  // 3. Robust Offline Fallback: Find closest canonical Indian city by Haversine distance
  let closestCity = "Bangalore";
  let minDistance = Infinity;

  for (const hub of POPULAR_ORIGIN_CITIES) {
    const d = haversineDistanceKm({ lat, lng }, { lat: hub.lat, lng: hub.lng });
    if (d < minDistance) {
      minDistance = d;
      closestCity = hub.name;
    }
  }

  return { city: closestCity };
}

/**
 * Detects visitor's current city with browser Geolocation API
 */
export function detectUserCity(): Promise<CityLocation> {
  return new Promise((resolve) => {
    // 1. Check local storage for previously saved manual preference
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(SAVED_CITY_STORAGE_KEY);
      if (saved && saved.trim()) {
        const city = normalizeCityName(saved);
        resolve({
          city,
          isDetected: false,
          isManual: true,
        });
        return;
      }
    }

    // 2. Check if Geolocation is supported
    if (typeof window === "undefined" || !navigator.geolocation) {
      resolve({
        city: "Bangalore",
        isDetected: false,
        isManual: false,
      });
      return;
    }

    // 3. Request Geolocation
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const result = await reverseGeocodeCoordinates(latitude, longitude);
          resolve({
            city: result.city,
            state: result.state,
            isDetected: true,
            isManual: false,
            latitude,
            longitude,
          });
        } catch {
          resolve({
            city: "Bangalore",
            isDetected: false,
            isManual: false,
          });
        }
      },
      (_err) => {
        // Geolocation denied, timed out, or unavailable
        try {
          if (typeof window !== "undefined") {
            sessionStorage.setItem(LOCATION_PROMPTED_STORAGE_KEY, "denied");
          }
        } catch (_) {}

        resolve({
          city: "Bangalore",
          isDetected: false,
          isManual: false,
        });
      },
      {
        timeout: 6000,
        maximumAge: 300000, // 5 min cache
        enableHighAccuracy: false,
      }
    );
  });
}

/**
 * Calculates road distance between a starting city and a destination
 */
export function getEstimatedDistance(
  originCity: string,
  destName: string
): { distanceKm: number; distanceDisplay: string; durationDisplay: string } {
  const normOrigin = originCity.toLowerCase().trim();
  const normDest = destName.toLowerCase().trim();

  // 1. Check direct known road distance table
  const key1 = `${normOrigin}-${normDest}`;
  const key2 = `${normDest}-${normOrigin}`;
  if (KNOWN_ROAD_DISTANCES[key1]) {
    const km = KNOWN_ROAD_DISTANCES[key1];
    return formatDistanceResult(km);
  }
  if (KNOWN_ROAD_DISTANCES[key2]) {
    const km = KNOWN_ROAD_DISTANCES[key2];
    return formatDistanceResult(km);
  }

  // 2. Geodesic calculation via coordinates
  const originCoord = resolveLocationCoordinates(originCity);
  const destCoord = resolveLocationCoordinates(destName);

  if (originCoord && destCoord) {
    const airDist = haversineDistanceKm(originCoord, destCoord);
    // Indian road multiplier: ~1.25x haversine distance
    const roadDist = Math.round(airDist * 1.25);
    return formatDistanceResult(roadDist);
  }

  // 3. Fallback default
  return {
    distanceKm: 250,
    distanceDisplay: "~250 km",
    durationDisplay: "~5 hrs",
  };
}

function formatDistanceResult(km: number) {
  // Average highway speed ~50-55 km/h
  const hours = Math.round((km / 52) * 2) / 2;
  return {
    distanceKm: km,
    distanceDisplay: `~${km} km`,
    durationDisplay: hours < 1 ? "< 1 hr" : `~${hours} hrs`,
  };
}

/**
 * Dynamically generates all reachable outstation destinations from a given city
 * based on the authoritative Zenera trip dataset.
 *
 * Requirements:
 * - Never includes the starting city itself as a destination
 * - Prioritizes valid outstation routes within practical travel radius
 * - Connects to the existing booking and destination detail page routes
 */
export function getDynamicTripsForCity(originCity: string): TripRoute[] {
  const cleanOrigin = normalizeCityName(originCity);
  const originCoord = resolveLocationCoordinates(cleanOrigin);

  const trips: TripRoute[] = [];

  for (const dest of DESTINATIONS) {
    // Never trip to same city (e.g. Bangalore and Bengaluru are the same city)
    const normOrigin = normalizeCityName(cleanOrigin).toLowerCase();
    const normDest = normalizeCityName(dest.name).toLowerCase();
    if (
      normOrigin === normDest ||
      dest.name.toLowerCase() === cleanOrigin.toLowerCase() ||
      dest.id.toLowerCase() === cleanOrigin.toLowerCase()
    ) {
      continue;
    }

    const distInfo = getEstimatedDistance(cleanOrigin, dest.name);

    if (distInfo.distanceKm < 30) {
      continue;
    }

    // If city coordinate is known, filter destinations that are within 850 km
    // If city is farther (e.g. Delhi), keep destinations so recommendations are always available
    const isWithinRadius = distInfo.distanceKm >= 35 && distInfo.distanceKm <= 900;

    trips.push({
      id: `${cleanOrigin.toLowerCase()}-${dest.id}`,
      origin: cleanOrigin,
      destination: dest.name,
      destinationId: dest.id,
      distanceKm: distInfo.distanceKm,
      distanceDisplay: distInfo.distanceDisplay,
      durationDisplay: distInfo.durationDisplay,
      state: dest.state || "South India",
      url: `/book?pickup=${encodeURIComponent(cleanOrigin)}&destination=${encodeURIComponent(dest.name)}`,
      guideUrl: `/destinations/${dest.id}?from=${encodeURIComponent(cleanOrigin)}`,
    });
  }

  // Sort: First by proximity, then popularity
  trips.sort((a, b) => a.distanceKm - b.distanceKm);

  // Return top 16 most relevant destinations from this city
  return trips.slice(0, 16);
}

