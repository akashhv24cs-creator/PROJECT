import { useState, useEffect, useCallback } from "react";
import { collection, getDocs, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../config/firebase";
import { TOUR_PACKAGES } from "../data/packages.js";

let inMemoryPackagesCache = null;
let lastPackagesCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

/**
 * Normalizes a Firestore package document to match the frontend package schema.
 */
export function normalizePackageDoc(id, data = {}) {
  return {
    id,
    name: data.name || data.title || "Curated Package",
    title: data.title || data.name || "Curated Package",
    destination: data.destination || data.category || "Karnataka",
    category: data.category || "Hill Stations",
    duration: data.duration || "2 Days / 1 Night",
    startingPrice: Number(data.startingPrice || data.price || 4999),
    tagline: data.tagline || data.overview || "Private chauffeur-driven outstation tour",
    overview: data.overview || data.tagline || "",
    image: data.image || "/destinations/coorg.jpg",
    suggestedVehicle: data.suggestedVehicle || "Innova Crysta",
    majorDestinations: Array.isArray(data.majorDestinations) ? data.majorDestinations : [data.destination || data.category || "Outstation"],
    highlights: Array.isArray(data.highlights) ? data.highlights : [],
    status: data.status || "live",
    ...data,
  };
}

/**
 * Fetches tour packages from Firestore `packages` collection, merging with
 * baseline `TOUR_PACKAGES` fallback when needed.
 */
export async function fetchPackages(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && inMemoryPackagesCache && now - lastPackagesCacheTime < CACHE_TTL_MS) {
    return { packages: inMemoryPackagesCache, isUsingFallback: false, error: null };
  }

  try {
    const snap = await getDocs(collection(db, "packages"));
    if (!snap.empty) {
      const firestorePkgs = snap.docs.map((d) => normalizePackageDoc(d.id, d.data()));
      const firestoreIds = new Set(firestorePkgs.map((p) => p.id));
      const merged = [
        ...firestorePkgs,
        ...TOUR_PACKAGES.filter((p) => !firestoreIds.has(p.id)),
      ];
      inMemoryPackagesCache = merged;
      lastPackagesCacheTime = now;
      return { packages: merged, isUsingFallback: false, error: null };
    }
    return { packages: TOUR_PACKAGES, isUsingFallback: true, error: null };
  } catch (err) {
    console.warn("SAFE DIAGNOSTIC LOG — Firestore packages fetch failed, using baseline fallback:", err?.message || err);
    if (inMemoryPackagesCache && inMemoryPackagesCache.length > 0) {
      return {
        packages: inMemoryPackagesCache,
        isUsingFallback: false,
        error: err?.message || "Unable to refresh packages from Firestore.",
      };
    }
    return {
      packages: TOUR_PACKAGES,
      isUsingFallback: true,
      error: err?.message || "Unable to load live packages from Firestore.",
    };
  }
}

/**
 * Saves or updates a tour package document in Firestore `packages/{id}`.
 */
export async function savePackageToFirestore(pkg) {
  const pkgId = String(pkg.id || `pkg-${Date.now().toString().slice(-5)}`).trim();
  const payload = {
    ...pkg,
    id: pkgId,
    name: pkg.name || pkg.title,
    title: pkg.title || pkg.name,
    destination: pkg.destination || pkg.category || "Outstation",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, "packages", pkgId), payload);
  inMemoryPackagesCache = null; // Invalidate cache so customer views refresh
  return normalizePackageDoc(pkgId, payload);
}

/**
 * React hook for consuming Firestore-backed tour packages with loading & error states.
 */
export function usePackages() {
  const [packages, setPackages] = useState(() => inMemoryPackagesCache || TOUR_PACKAGES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isUsingFallback, setIsUsingFallback] = useState(!inMemoryPackagesCache);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    const res = await fetchPackages(force);
    setPackages(res.packages);
    setIsUsingFallback(res.isUsingFallback);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  return {
    packages,
    loading,
    error,
    isUsingFallback,
    refresh: () => load(true),
  };
}
