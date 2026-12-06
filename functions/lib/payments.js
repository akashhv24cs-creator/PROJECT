/**
 * ZENERA TRIPS — Authoritative Payments & Fare Engine Library
 * Modular library for trip fare computation and authoritative payment verification.
 */

const crypto = require("crypto");
const { HttpsError } = require("firebase-functions/v2/https");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

if (!getApps().length) {
  initializeApp();
}
const db = getFirestore();

// ============================================================
// CANONICAL VEHICLE MATRIX & PRICING RULES CACHE
// ============================================================

let cachedPricingRules = null;
let cacheExpiryTime = 0;
const PRICING_CACHE_TTL_MS = 60 * 1000;

async function getBackendPricingRules(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedPricingRules && Array.isArray(cachedPricingRules) && cachedPricingRules.length > 0 && now < cacheExpiryTime) {
    return cachedPricingRules;
  }

  try {
    const snap = await db.collection("pricing_rules").get();
    const rules = [];
    snap.forEach((doc) => {
      const data = doc.data() || {};
      const id = doc.id;
      let vehicleType = data.vehicleType || id;
      if (id.toLowerCase() === "hatchback" && String(vehicleType).trim().toLowerCase() === "bus") {
        vehicleType = "Hatchback";
      }

      const pricePerKm = typeof data.pricePerKm === "number" ? data.pricePerKm : Number(data.pricePerKm) || 0;
      const dailyAllowance = typeof data.dailyAllowance === "number" ? data.dailyAllowance : Number(data.dailyAllowance) || 500;
      const minKmPerDay = typeof data.minKmPerDay === "number" ? data.minKmPerDay : Number(data.minKmPerDay) || 300;

      rules.push({
        id: id,
        vehicleType: String(vehicleType).trim(),
        pricePerKm: pricePerKm,
        dailyAllowance: dailyAllowance,
        minKmPerDay: minKmPerDay,
      });
    });

    if (rules.length > 0) {
      cachedPricingRules = rules;
      cacheExpiryTime = now + PRICING_CACHE_TTL_MS;
      return rules;
    }
  } catch (err) {
    console.error("SAFE DIAGNOSTIC LOG — Error reading pricing_rules from Firestore:", err?.message);
  }

  if (cachedPricingRules && Array.isArray(cachedPricingRules) && cachedPricingRules.length > 0) {
    return cachedPricingRules;
  }

  return [];
}

function resolveBackendPricingRule(rules, param) {
  if (!rules || rules.length === 0) {
    return { id: "innova-crysta", vehicleType: "Innova Crysta", pricePerKm: 19, dailyAllowance: 500, minKmPerDay: 300 };
  }
  if (!param) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("innova")) || rules[0];
  }

  const p = String(param).trim().toLowerCase();
  const exact = rules.find((r) => r.id.toLowerCase() === p || r.vehicleType.toLowerCase() === p);
  if (exact) return exact;

  if (p.includes("sedan") || p.includes("etios") || p.includes("dzire")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("sedan") || r.id.toLowerCase().includes("sedan")) || rules[0];
  }
  if (p.includes("crysta") || p.includes("innova") || p.includes("suv")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("crysta") || r.id.toLowerCase().includes("crysta") || r.id.toLowerCase().includes("innova")) || rules[0];
  }
  if (p.includes("tempo") || p.includes("traveller") || p.includes("tt")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("tempo") || r.id.toLowerCase().includes("tempo")) || rules[0];
  }

  const partial = rules.find((r) => r.vehicleType.toLowerCase().includes(p) || p.includes(r.vehicleType.toLowerCase()) || r.id.toLowerCase().includes(p));
  if (partial) return partial;

  return rules[0];
}

// ============================================================
// CANONICAL COORDINATES & ROAD NETWORK
// ============================================================

const CANONICAL_COORDINATES = {
  "bangalore": { lat: 12.9716, lng: 77.5946 },
  "bengaluru": { lat: 12.9716, lng: 77.5946 },
  "kempegowda-international-airport": { lat: 13.1986, lng: 77.7066 },
  "whitefield": { lat: 12.9698, lng: 77.7500 },
  "electronic-city": { lat: 12.8399, lng: 77.6770 },
  "indiranagar": { lat: 12.9784, lng: 77.6408 },
  "koramangala": { lat: 12.9352, lng: 77.6245 },
  "hsr-layout": { lat: 12.9121, lng: 77.6446 },
  "majestic": { lat: 12.9767, lng: 77.5713 },
  "mysore": { lat: 12.2958, lng: 76.6394 },
  "mysuru": { lat: 12.2958, lng: 76.6394 },
  "coorg": { lat: 12.4244, lng: 75.7382 },
  "kodagu": { lat: 12.4244, lng: 75.7382 },
  "madikeri": { lat: 12.4244, lng: 75.7382 },
  "chikmagalur": { lat: 13.3161, lng: 75.7720 },
  "chikkamagaluru": { lat: 13.3161, lng: 75.7720 },
  "ooty": { lat: 11.4102, lng: 76.6950 },
  "udhagamandalam": { lat: 11.4102, lng: 76.6950 },
  "hampi": { lat: 15.3350, lng: 76.4600 },
  "gokarna": { lat: 14.5479, lng: 74.3188 },
  "goa": { lat: 15.2993, lng: 74.1240 },
  "wayanad": { lat: 11.6854, lng: 76.1320 },
  "sakleshpur": { lat: 12.9438, lng: 75.7876 },
  "kabini": { lat: 11.9333, lng: 76.2500 },
  "bandipur": { lat: 11.6664, lng: 76.6291 },
  "nagarhole": { lat: 12.0312, lng: 76.1264 },
  "pondicherry": { lat: 11.9416, lng: 79.8083 },
  "puducherry": { lat: 11.9416, lng: 79.8083 },
  "kodaikanal": { lat: 10.2381, lng: 77.4892 },
  "munnar": { lat: 10.0889, lng: 77.0595 },
  "dandeli": { lat: 15.2361, lng: 74.6173 },
  "shravanabelagola": { lat: 12.8586, lng: 76.4856 },
  "belur": { lat: 13.1623, lng: 75.8596 },
  "halebidu": { lat: 13.2185, lng: 75.9926 },
  "badami": { lat: 15.9189, lng: 75.6775 },
  "tirupati": { lat: 13.6288, lng: 79.4192 },
  "tirumala": { lat: 13.6833, lng: 79.3500 },
  "hassan": { lat: 13.0033, lng: 76.1004 },
  "mandya": { lat: 12.5242, lng: 76.8958 },
  "ramanagara": { lat: 12.7209, lng: 77.2799 },
  "channapatna": { lat: 12.6518, lng: 77.2089 },
  "maddur": { lat: 12.5844, lng: 77.0450 },
  "srirangapatna": { lat: 12.4237, lng: 76.6947 },
  "ranganathittu": { lat: 12.4249, lng: 76.6775 },
  "brindavan-gardens": { lat: 12.4228, lng: 76.5724 },
  "chamundi-hills": { lat: 12.2741, lng: 76.6713 },
  "nanjangud": { lat: 12.1194, lng: 76.6806 },
};

const KNOWN_ROAD_DISTANCES = {
  "bangalore-mysore": 145,
  "mysore-bangalore": 145,
  "bangalore-mandya": 100,
  "mandya-bangalore": 100,
  "bangalore-srirangapatna": 130,
  "srirangapatna-bangalore": 130,
  "bangalore-coorg": 260,
  "coorg-bangalore": 260,
  "bangalore-madikeri": 260,
  "madikeri-bangalore": 260,
  "bangalore-chikmagalur": 245,
  "chikmagalur-bangalore": 245,
  "bangalore-ooty": 270,
  "ooty-bangalore": 270,
  "bangalore-wayanad": 280,
  "wayanad-bangalore": 280,
  "bangalore-sakleshpur": 220,
  "sakleshpur-bangalore": 220,
  "bangalore-kabini": 215,
  "kabini-bangalore": 215,
  "bangalore-bandipur": 220,
  "bandipur-bangalore": 220,
  "bangalore-hampi": 340,
  "hampi-bangalore": 340,
  "bangalore-gokarna": 490,
  "gokarna-bangalore": 490,
  "bangalore-goa": 580,
  "goa-bangalore": 580,
  "bangalore-pondicherry": 310,
  "pondicherry-bangalore": 310,
  "bangalore-tirupati": 250,
  "tirupati-bangalore": 250,
  "bangalore-munnar": 475,
  "munnar-bangalore": 475,
};

function resolveLocationCoordinates(loc) {
  if (!loc) return null;
  if (typeof loc === "object") {
    if (typeof loc.lat === "number" && typeof loc.lng === "number") return { lat: loc.lat, lng: loc.lng };
    if (typeof loc.lat === "number" && typeof loc.lon === "number") return { lat: loc.lat, lng: loc.lon };
    if (loc.coordinates && typeof loc.coordinates.lat === "number") return loc.coordinates;
  }
  const clean = String(loc).trim().toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
  if (!clean) return null;
  if (CANONICAL_COORDINATES[clean]) return CANONICAL_COORDINATES[clean];

  for (const [key, coords] of Object.entries(CANONICAL_COORDINATES)) {
    if (clean.includes(key) || key.includes(clean)) return coords;
  }
  return null;
}

function haversineDistanceKm(c1, c2) {
  const R = 6371;
  const dLat = ((c2.lat - c1.lat) * Math.PI) / 180;
  const dLon = ((c2.lng - c1.lng) * Math.PI) / 180;
  const lat1 = (c1.lat * Math.PI) / 180;
  const lat2 = (c2.lat * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function toSlug(name) {
  if (!name) return "";
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function calculatePointToPointRoadDistance(p1, p2) {
  const name1 = typeof p1 === "object" ? p1.name || p1.id || "" : String(p1);
  const name2 = typeof p2 === "object" ? p2.name || p2.id || "" : String(p2);

  const slug1 = toSlug(name1);
  const slug2 = toSlug(name2);

  if (!slug1 || !slug2 || slug1 === slug2) return 0;

  const key1 = `${slug1}-${slug2}`;
  if (typeof KNOWN_ROAD_DISTANCES[key1] === "number") return KNOWN_ROAD_DISTANCES[key1];

  for (const [tableKey, dist] of Object.entries(KNOWN_ROAD_DISTANCES)) {
    const [partA, partB] = tableKey.split("-");
    if (
      (slug1.includes(partA) && slug2.includes(partB)) ||
      (slug1.includes(partB) && slug2.includes(partA))
    ) {
      return dist;
    }
  }

  if (typeof p2 === "object" && typeof p2.distanceKm === "number" && p2.distanceKm > 0) return p2.distanceKm;
  if (typeof p1 === "object" && typeof p1.distanceKm === "number" && p1.distanceKm > 0) return p1.distanceKm;

  const coords1 = resolveLocationCoordinates(p1);
  const coords2 = resolveLocationCoordinates(p2);

  if (coords1 && coords2) {
    const straightLine = haversineDistanceKm(coords1, coords2);
    const roadKm = Math.round(straightLine * 1.25);
    return Math.max(5, roadKm);
  }

  return 20;
}

function buildOrderedItinerary(params = {}) {
  if (Array.isArray(params.orderedItinerary) && params.orderedItinerary.length > 0) {
    return params.orderedItinerary.map((pt, idx) => {
      const name = typeof pt === "object" ? pt.name || pt.id || `Stop ${idx + 1}` : String(pt);
      const coords = resolveLocationCoordinates(pt);
      const isNumDist = typeof pt === "object" && typeof pt.distanceKm === "number" && Number.isFinite(pt.distanceKm);
      return {
        id: typeof pt === "object" && pt.id ? pt.id : idx === 0 ? "origin" : `point-${idx}`,
        type: typeof pt === "object" && pt.type ? pt.type : idx === 0 ? "origin" : "destination",
        name,
        lat: coords?.lat || 0,
        lng: coords?.lng || 0,
        distanceKm: isNumDist ? pt.distanceKm : 0,
        isPrimary: typeof pt === "object" && pt.isPrimary !== undefined ? Boolean(pt.isPrimary) : true,
      };
    });
  }

  const rawOrigin = params.origin || params.pickupLocation || params.startLocation || "Bangalore, Karnataka";
  const originName = typeof rawOrigin === "object" ? rawOrigin.name : String(rawOrigin);
  const originCoords = resolveLocationCoordinates(rawOrigin);

  const originPoint = {
    id: "origin",
    type: "origin",
    name: originName || "Bangalore, Karnataka",
    lat: originCoords?.lat || 12.9716,
    lng: originCoords?.lng || 77.5946,
    distanceKm: 0,
    isPrimary: true,
  };

  const rawDests = [];
  if (params.destination) rawDests.push(params.destination);
  if (Array.isArray(params.destinations)) rawDests.push(...params.destinations);

  const primaryDestPoints = [];
  for (let i = 0; i < rawDests.length; i++) {
    const dest = rawDests[i];
    const destName = typeof dest === "object" ? dest.name || dest.id : String(dest);
    if (!destName || destName.toLowerCase() === originName.toLowerCase()) continue;

    const coords = resolveLocationCoordinates(dest);
    primaryDestPoints.push({
      id: `dest-${i + 1}`,
      type: "destination",
      name: destName,
      lat: coords?.lat || 0,
      lng: coords?.lng || 0,
      distanceKm: 0,
      isPrimary: true,
    });
  }

  if (primaryDestPoints.length === 0) {
    const coords = resolveLocationCoordinates("Mysore");
    primaryDestPoints.push({
      id: "dest-mysore",
      type: "destination",
      name: "Mysore",
      lat: coords?.lat || 12.2958,
      lng: coords?.lng || 76.6394,
      distanceKm: 0,
      isPrimary: true,
    });
  }

  const result = [originPoint, ...primaryDestPoints];

  const tripType = params.tripType || "round-trip";
  if (tripType !== "one-way") {
    result.push({
      id: "return",
      type: "return",
      name: originName || "Bangalore, Karnataka",
      lat: originCoords?.lat || 12.9716,
      lng: originCoords?.lng || 77.5946,
      distanceKm: 0,
      isPrimary: true,
    });
  }

  return result;
}

function calculateRouteLegs(itinerary) {
  if (!Array.isArray(itinerary) || itinerary.length === 0) {
    return { legs: [], totalDistanceKm: 0, orderedItinerary: [] };
  }

  const enrichedItinerary = itinerary.map((pt, idx) => {
    const rawName = typeof pt === "object" ? pt.name || pt.id || `Stop ${idx + 1}` : String(pt);
    const coords = resolveLocationCoordinates(pt);
    return {
      id: typeof pt === "object" && pt.id ? pt.id : idx === 0 ? "origin" : `point-${idx}`,
      type: typeof pt === "object" && pt.type ? pt.type : idx === 0 ? "origin" : "destination",
      name: rawName,
      lat: coords?.lat || 0,
      lng: coords?.lng || 0,
      distanceKm: 0,
      isPrimary: true,
    };
  });

  if (enrichedItinerary.length === 1) {
    enrichedItinerary[0].distanceKm = 0;
    return { legs: [], totalDistanceKm: 0, orderedItinerary: enrichedItinerary };
  }

  const legs = [];
  let totalDistanceKm = 0;
  enrichedItinerary[0].distanceKm = 0;

  for (let i = 0; i < enrichedItinerary.length - 1; i++) {
    const from = enrichedItinerary[i];
    const to = enrichedItinerary[i + 1];

    const legDist = calculatePointToPointRoadDistance(from, to);
    legs.push({
      from: from.name,
      to: to.name,
      distanceKm: legDist,
    });
    totalDistanceKm += legDist;
    enrichedItinerary[i + 1].distanceKm = legDist;
  }

  return { legs, totalDistanceKm: Math.round(totalDistanceKm), orderedItinerary: enrichedItinerary };
}

function calculateTripDays(startRaw, endRaw) {
  if (!startRaw || !endRaw) return 1;

  const parseCalendarDate = (val) => {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) {
      return new Date(val.getFullYear(), val.getMonth(), val.getDate());
    }
    if (typeof val === "string") {
      const cleanVal = val.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(cleanVal)) {
        const parts = cleanVal.split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
      }
      const d = new Date(cleanVal);
      if (!isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
    }
    return null;
  };

  const d1 = parseCalendarDate(startRaw);
  const d2 = parseCalendarDate(endRaw);

  if (!d1 || !d2) return 1;
  const diffDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}

// ============================================================
// AUTHORITATIVE TRIP FARE COMPUTATION ENGINE
// ============================================================

async function computeBackendTripFare(params = {}) {
  const rules = await getBackendPricingRules();
  const vehicle = resolveBackendPricingRule(rules, params.vehicleId || params.vehicleType || params.vehicleName);

  const pricePerKm = Number(vehicle?.pricePerKm) || 17;
  const dailyAllowanceRate = Number(vehicle?.dailyAllowance) || 500;
  const minKmPerDay = Number(vehicle?.minKmPerDay) || 300;

  const startRaw = params.requestedStartDate || params.startDate;
  const endRaw = params.requestedEndDate || params.endDate;
  const tripDays = calculateTripDays(startRaw, endRaw);
  const packageKmIncluded = minKmPerDay * tripDays;

  let routeDistanceKm = 0;
  let legs = [];
  let orderedItinerary = [];

  const hasExplicitItinerary = Array.isArray(params.orderedItinerary) && params.orderedItinerary.length > 0;
  const hasRouteContext = Boolean(params.destination || params.destinations);

  const origin = (params.origin || params.pickupLocation || params.startLocation || "").trim();
  const destination = (params.destination || (Array.isArray(params.destinations) && params.destinations[0]) || "").trim();

  if (!origin || (!destination && (!Array.isArray(params.orderedItinerary) || params.orderedItinerary.length === 0))) {
    throw new HttpsError(
      "invalid-argument",
      "Server was unable to calculate authoritative route distance: origin and destination are required."
    );
  }

  if (hasExplicitItinerary || hasRouteContext) {
    const rawItinerary = buildOrderedItinerary({
      origin: origin,
      destination: destination,
      destinations: params.destinations,
      orderedItinerary: params.orderedItinerary,
      tripType: params.tripType || "round-trip",
    });
    const legRes = calculateRouteLegs(rawItinerary);
    legs = legRes.legs;
    routeDistanceKm = legRes.totalDistanceKm;
    orderedItinerary = legRes.orderedItinerary;
  } else {
    routeDistanceKm = 0;
  }

  if (!routeDistanceKm || routeDistanceKm <= 0) {
    throw new HttpsError(
      "invalid-argument",
      "Server was unable to calculate authoritative route distance for the provided itinerary. Please verify your origin and destination."
    );
  }

  const billableDistanceKm = Math.max(routeDistanceKm, packageKmIncluded);
  const baseVehicleFare = Math.round(billableDistanceKm * pricePerKm);
  const driverAllowance = Math.round(dailyAllowanceRate * tripDays);
  const platformFee = 95;
  const taxableAmount = baseVehicleFare + driverAllowance + platformFee;
  const subtotal = taxableAmount;
  const gstRate = 0.05;
  const gst = Math.round(taxableAmount * gstRate);

  const MINIMUM_FARE_FLOOR = 2500;
  const calculatedTotal = taxableAmount + gst;
  const totalEstimate = Math.max(MINIMUM_FARE_FLOOR, calculatedTotal);

  const validAdvanceTiers = [25, 50, 100];
  const requestedAdvance = Number(params.advancePercent);
  const advancePercent = validAdvanceTiers.includes(requestedAdvance) ? requestedAdvance : 25;
  const advanceAmount = Math.round((totalEstimate * advancePercent) / 100);
  const balanceDue = Math.max(0, totalEstimate - advanceAmount);

  const expectedTotal = Math.max(MINIMUM_FARE_FLOOR, baseVehicleFare + driverAllowance + platformFee + gst);
  if (Math.abs(expectedTotal - totalEstimate) > 0.01) {
    throw new Error(`Mathematical inconsistency in fare engine: expected ₹${expectedTotal}, got ₹${totalEstimate}`);
  }

  return {
    vehicleId: vehicle?.id || "sedan",
    vehicleName: vehicle?.vehicleType || "Sedan",
    vehicleType: vehicle?.vehicleType || "Sedan",
    pricePerKm,
    dailyAllowance: dailyAllowanceRate,
    tripDays,
    orderedItinerary,
    legs,
    actualDistanceKm: routeDistanceKm,
    routeDistanceKm,
    billableDistanceKm,
    baseFare: baseVehicleFare,
    baseVehicleFare,
    driverAllowance,
    platformFee,
    taxableAmount,
    subtotal,
    gstRate,
    gstAmount: gst,
    gst,
    totalEstimate,
    totalFare: totalEstimate,
    minimumFareFloor: MINIMUM_FARE_FLOOR,
    minimumFareFloorApplied: calculatedTotal < MINIMUM_FARE_FLOOR,
    advancePercent,
    advanceAmount,
    balanceDue,
    remainingBalance: balanceDue,
  };
}

// ============================================================
// AUTHORITATIVE PAYMENT VERIFICATION LOGIC
// ============================================================

function verifyPaymentAuthoritative({ authUid, data, bookingData, gatewayPayment, keySecret }) {
  if (!authUid) {
    throw new HttpsError("unauthenticated", "User must be authenticated");
  }

  const { bookingId, razorpayPaymentId, razorpayOrderId, razorpaySignature } = data || {};

  if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
    throw new HttpsError("invalid-argument", "Missing or invalid bookingId.");
  }
  if (!razorpayPaymentId || typeof razorpayPaymentId !== "string" || !razorpayPaymentId.trim()) {
    throw new HttpsError("invalid-argument", "Missing or invalid razorpayPaymentId.");
  }
  if (!razorpayOrderId || typeof razorpayOrderId !== "string" || !razorpayOrderId.trim()) {
    throw new HttpsError("invalid-argument", "Missing or invalid razorpayOrderId. Orders must be created via createRazorpayOrder.");
  }
  if (!razorpaySignature || typeof razorpaySignature !== "string" || !razorpaySignature.trim()) {
    throw new HttpsError("invalid-argument", "Missing or invalid razorpaySignature.");
  }

  if (!bookingData) {
    throw new HttpsError("not-found", "Booking does not exist in authoritative records");
  }

  // Strict ownership assertion
  if (!bookingData.userId || bookingData.userId !== authUid) {
    throw new HttpsError("permission-denied", "Unauthorized: you do not have permission to verify payment for this booking");
  }

  // Authoritative order ID match
  const storedOrderId = String(bookingData.orderId || bookingData.razorpayOrderId || "").trim();
  if (!storedOrderId || storedOrderId !== razorpayOrderId) {
    throw new HttpsError(
      "invalid-argument",
      "Order ID mismatch: supplied razorpayOrderId does not match the authoritative order assigned to this booking."
    );
  }

  // Requirement 2: Idempotent success check if already confirmed with the same paymentId
  if (bookingData.status === "confirmed") {
    const storedPaymentId = String(bookingData.paymentId || bookingData.razorpayPaymentId || "").trim();
    if (storedPaymentId && storedPaymentId === razorpayPaymentId) {
      return {
        status: "success",
        message: "Payment already verified and confirmed",
        bookingId,
        paymentId: razorpayPaymentId,
        idempotent: true,
      };
    }
    throw new HttpsError(
      "failed-precondition",
      `Booking is already confirmed with payment ID "${storedPaymentId}". Cannot re-verify with payment ID "${razorpayPaymentId}".`
    );
  }

  // Still throw for cancelled or refunded
  if (bookingData.status === "cancelled" || bookingData.status === "refunded") {
    throw new HttpsError("failed-precondition", `Booking status is already ${bookingData.status}; cannot verify payment.`);
  }

  // Requirement 3: Only allow transition to 'confirmed' when current status is 'pending'
  const bookingStatus = bookingData.status || "pending";
  if (bookingStatus !== "pending") {
    throw new HttpsError(
      "failed-precondition",
      `Cannot confirm booking: current status is "${bookingData.status}". Only bookings in "pending" status can be confirmed.`
    );
  }

  // Requirement 3: Don't fall back to paidAmount for totalFare; throw if missing
  const authoritativeTotal = Number(bookingData.totalAmount ?? bookingData.totalFare ?? 0);
  if (!authoritativeTotal || authoritativeTotal <= 0) {
    throw new HttpsError("failed-precondition", "Booking is missing authoritative total fare; cannot verify payment.");
  }

  const authoritativeAdvance = Number(bookingData.advanceAmount ?? bookingData.advanceFare ?? 0);
  const expectedAmount = authoritativeAdvance > 0 ? authoritativeAdvance : authoritativeTotal;

  if (!keySecret) {
    throw new HttpsError("failed-precondition", "Payment gateway credentials not configured on server.");
  }

  // Cryptographic HMAC-SHA256 signature verification
  const shasum = crypto.createHmac("sha256", keySecret);
  shasum.update(`${razorpayOrderId}|${razorpayPaymentId}`);
  const generated_signature = shasum.digest("hex");

  const isSigValid =
    generated_signature.length === razorpaySignature.length &&
    crypto.timingSafeEqual(Buffer.from(generated_signature), Buffer.from(razorpaySignature));

  if (!isSigValid) {
    throw new HttpsError("invalid-argument", "Invalid payment signature");
  }

  // Gateway response validation
  if (gatewayPayment) {
    if (gatewayPayment.status !== "captured" && gatewayPayment.status !== "authorized") {
      throw new HttpsError("invalid-argument", `Payment has status ${gatewayPayment.status}, expected captured or authorized`);
    }
    if (!gatewayPayment.order_id || gatewayPayment.order_id !== razorpayOrderId) {
      throw new HttpsError("invalid-argument", "Payment gateway order ID missing or does not match authoritative razorpayOrderId");
    }
    const capturedAmountRupees = gatewayPayment.amount ? gatewayPayment.amount / 100 : 0;
    if (Math.abs(capturedAmountRupees - expectedAmount) > 1) {
      throw new HttpsError(
        "invalid-argument",
        `Captured amount mismatch: gateway captured ₹${capturedAmountRupees}, but required booking amount is ₹${expectedAmount}`
      );
    }
  }

  return {
    status: "success",
    valid: true,
    bookingId: String(bookingId).trim(),
    paymentId: razorpayPaymentId,
    paidAmount: expectedAmount,
    expectedAmount,
    authoritativeTotal,
    currency: bookingData.currency || "INR",
  };
}

module.exports = {
  computeBackendTripFare,
  verifyPaymentAuthoritative,
  getBackendPricingRules,
  resolveBackendPricingRule,
  calculateTripDays,
  buildOrderedItinerary,
  calculateRouteLegs,
  resolveLocationCoordinates,
};
