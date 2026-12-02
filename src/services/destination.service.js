import { useState, useEffect, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../config/firebase";
import { DESTINATIONS as BASELINE_DESTINATIONS } from "../data/destinations.js";

let inMemoryDestinationsCache = null;
let lastDestinationsCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

/**
 * Fetches destinations from Firestore `destinations` collection, merging with
 * baseline `DESTINATIONS` fallback if Firestore is empty or unreachable.
 */
export async function fetchDestinations(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && inMemoryDestinationsCache && now - lastDestinationsCacheTime < CACHE_TTL_MS) {
    return { destinations: inMemoryDestinationsCache, isUsingFallback: false, error: null };
  }

  try {
    const snap = await getDocs(collection(db, "destinations"));
    if (!snap.empty) {
      const firestoreDests = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const firestoreIds = new Set(firestoreDests.map((d) => String(d.id).toLowerCase()));
      const merged = [
        ...firestoreDests,
        ...BASELINE_DESTINATIONS.filter((d) => !firestoreIds.has(String(d.id).toLowerCase())),
      ];
      inMemoryDestinationsCache = merged;
      lastDestinationsCacheTime = now;
      return { destinations: merged, isUsingFallback: false, error: null };
    }
    return { destinations: BASELINE_DESTINATIONS, isUsingFallback: true, error: null };
  } catch (err) {
    console.warn("SAFE DIAGNOSTIC LOG — Firestore destinations fetch failed, using baseline fallback:", err?.message || err);
    if (inMemoryDestinationsCache && inMemoryDestinationsCache.length > 0) {
      return {
        destinations: inMemoryDestinationsCache,
        isUsingFallback: false,
        error: err?.message || "Unable to refresh destinations from Firestore.",
      };
    }
    return {
      destinations: BASELINE_DESTINATIONS,
      isUsingFallback: true,
      error: err?.message || "Unable to load live destinations from Firestore.",
    };
  }
}

/**
 * React hook for consuming Firestore-backed destinations with loading & error states.
 */
export function useDestinations() {
  const [destinations, setDestinations] = useState(() => inMemoryDestinationsCache || BASELINE_DESTINATIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isUsingFallback, setIsUsingFallback] = useState(!inMemoryDestinationsCache);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    const res = await fetchDestinations(force);
    setDestinations(res.destinations);
    setIsUsingFallback(res.isUsingFallback);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  return {
    destinations,
    loading,
    error,
    isUsingFallback,
    refresh: () => load(true),
  };
}
