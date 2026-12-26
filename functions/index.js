/**
 * ZENERA TRIPS — Firebase Cloud Functions
 * Backend Operations & Razorpay Payment Gateway Integration
 * Credentials: functions/.env (with fallback to environment variables / Secret Manager)
 */

const fs = require("fs");
const path = require("path");
const {
  ZENAI_SYSTEM_INSTRUCTION,
  generateConciergeResponse,
} = require("./zenai_logic");

// Robust .env / .secret.local loader executed ONLY under Firebase Emulator or test suites
function loadEnvFallback() {
  const isEmulator =
    process.env.FUNCTIONS_EMULATOR === "true" ||
    Boolean(process.env.FIREBASE_EMULATOR_HUB) ||
    process.env.NODE_ENV === "test";

  if (!isEmulator) {
    return; // Do NOT read fallback env files in production; rely authoritatively on Secret Manager / injected environment
  }

  const candidateFiles = [
    path.join(__dirname, ".secret.local"),
    path.join(__dirname, ".env"),
  ];

  for (const filePath of candidateFiles) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf8");
        content.split("\n").forEach((line) => {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith("#")) {
            const eqIdx = trimmed.indexOf("=");
            if (eqIdx !== -1) {
              const key = trimmed.slice(0, eqIdx).trim();
              const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
              if (key && val && !process.env[key]) {
                process.env[key] = val;
              }
            }
          }
        });
      }
    } catch (_) {}
  }
}
loadEnvFallback();

// Authoritative Payments & Fare Engine Library (Requirement 4)
const {
  computeBackendTripFare,
  verifyPaymentAuthoritative,
} = require("./lib/payments");

// Gen 2 HTTPS APIs for payment and webhook functions
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");

// Authoritative Secret Manager credentials
const securityAlertWebhookUrl = defineSecret("SECURITY_ALERT_WEBHOOK_URL");

// Gen 1 functions import preserved for existing shared functions
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

if (!getApps().length) {
  initializeApp();
}

const db = getFirestore();

// Provide compatibility bridge for admin.firestore.FieldValue
if (!admin.firestore) {
  admin.firestore = { FieldValue };
} else if (!admin.firestore.FieldValue) {
  admin.firestore.FieldValue = FieldValue;
}

// ============================================================
// FALLBACK DATA (In case Firestore fails)
// ============================================================

const FALLBACK_FLEETS = [
  {
    id: "sedan-ac",
    name: "Sedan (AC Sanitized Outstation Fleet)",
    description: "Comfortable 4-seater sedan for long-distance trips",
    seats: 4,
    ac: true,
    basePrice: 1000,
    perKmPrice: 8,
    perDayPrice: 800,
    minKmCharge: 50,
    cancellationCharge: 200,
  },
  {
    id: "suv-ac",
    name: "SUV (AC Sanitized Outstation Fleet)",
    description: "Spacious 6-seater SUV for group trips",
    seats: 6,
    ac: true,
    basePrice: 1200,
    perKmPrice: 10,
    perDayPrice: 1000,
    minKmCharge: 50,
    cancellationCharge: 300,
  },
  {
    id: "tempo-traveller",
    name: "Tempo Traveller (AC Sanitized Outstation Fleet)",
    description: "Large 13-seater for big groups",
    seats: 13,
    ac: true,
    basePrice: 1500,
    perKmPrice: 12,
    perDayPrice: 1200,
    minKmCharge: 50,
    cancellationCharge: 400,
  },
];

// ============================================================
// SAFE STRUCTURED LOGGING & CORRELATION ENGINE
// ============================================================

function sanitizeLogDetails(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const sensitiveKeys = new Set([
    "secretkey",
    "secret_key",
    "xclientsecret",
    "x-client-secret",
    "token",
    "idtoken",
    "id_token",
    "password",
    "authorization",
    "auth",
    "headers",
    "card",
    "card_number",
    "cardnumber",
    "cvv",
    "cvc",
    "otp",
    "refreshtoken",
    "refresh_token"
  ]);

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeLogDetails(item));
  }

  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (
      sensitiveKeys.has(normalizedKey) ||
      normalizedKey.includes("secret") ||
      normalizedKey.includes("password") ||
      normalizedKey.includes("token") ||
      normalizedKey.includes("auth")
    ) {
      result[key] = "[REDACTED]";
    } else if (value && typeof value === "object") {
      result[key] = sanitizeLogDetails(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Emits safe structured JSON logs for observability in Cloud Logging.
 * STRICTLY SCRUBS all sensitive tokens, secrets, passwords, and card credentials.
 */
function safeStructuredLog(stage, correlationId, details = {}) {
  const sanitized = sanitizeLogDetails(details);
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      system: "ZENERA_PAYMENT_ENGINE",
      stage,
      correlationId: correlationId || "none",
      ...sanitized,
    })
  );
}

// ============================================================
// CONFIGURATION & RAZORPAY ENVIRONMENT
// ============================================================

/**
 * Retrieves Razorpay configuration directly from functions/.env, process.env,
 * or Firebase Secret Manager parameters.
 */
function getRazorpayConfig() {
  loadEnvFallback();

  let keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  let keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

  return {
    keyId,
    keySecret,
  };
}

/**
 * Sanitizes phone numbers strictly to 10 digits as required by Indian PG APIs.
 * Strips '+91', '91', country codes, spaces, dashes, and invalid characters.
 * Validates Indian 10-digit mobile series [6-9]XXXXXXXXX.
 */
function sanitizeCustomerPhone(rawPhone) {
  if (rawPhone === undefined || rawPhone === null) return "";
  const str = String(rawPhone).trim();
  if (!str) return "";
  const digits = str.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) return digits;
  if (digits.length === 12 && digits.startsWith("91")) {
    const stripped = digits.slice(2);
    if (/^[6-9]\d{9}$/.test(stripped)) return stripped;
  }
  if (digits.length > 10) {
    const last10 = digits.slice(-10);
    if (/^[6-9]\d{9}$/.test(last10)) return last10;
  }
  return "";
}

/**
 * Normalizes customer ID to alphanumeric string (length 3-50).
 */
function sanitizeCustomerId(rawUid) {
  if (!rawUid || typeof rawUid !== "string") return "cust_anonymous";
  const cleaned = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned.length >= 3 ? cleaned.slice(0, 50) : `cust_${cleaned.padEnd(3, "0")}`;
}

// ============================================================
// CANONICAL VEHICLE MATRIX & AUTHORITATIVE PRICING ENGINE
// Single Source of Truth: Firestore `pricing_rules` collection
// ============================================================

let cachedPricingRules = null;
let cacheExpiryTime = 0;
const PRICING_CACHE_TTL_MS = 60 * 1000; // 60s cache for high throughput while staying real-time

/**
 * Loads authoritative fleet pricing rules from Firestore `pricing_rules` collection.
 * Normalizes all documents and guarantees consistent schema.
 */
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

      // Step 6: Fix vehicle name mapping safely
      // If doc id is "Hatchback" but vehicleType had a historical copy-paste "Bus" value, normalize to "Hatchback"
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

/**
 * Authoritatively resolves any vehicle identifier, vehicleType, or name to its matching pricing rule.
 */
function resolveBackendPricingRule(rules, param) {
  if (!rules || rules.length === 0) {
    return { id: "innova-crysta", vehicleType: "Innova Crysta", pricePerKm: 19, dailyAllowance: 500, minKmPerDay: 300 };
  }
  if (!param) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("innova")) || rules[0];
  }

  const p = (typeof param === "object" && param.id ? String(param.id) : String(param)).trim().toLowerCase();

  // 1. Direct ID match
  const byId = rules.find((r) => r.id.toLowerCase() === p);
  if (byId) return byId;

  // 2. Direct vehicleType match
  const byType = rules.find((r) => r.vehicleType.toLowerCase() === p);
  if (byType) return byType;

  // 3. Substring & Alias Matching
  if (p.includes("crysta") || p.includes("innova crysta")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("crysta") || r.id.toLowerCase().includes("crysta")) ||
      rules.find((r) => r.vehicleType.toLowerCase() === "innova crysta") ||
      rules.find((r) => r.vehicleType.toLowerCase().includes("innova")) ||
      rules[0];
  }
  if (p.includes("innova")) {
    return rules.find((r) => r.vehicleType.toLowerCase() === "innova" || r.id.toLowerCase() === "innova") ||
      rules.find((r) => r.vehicleType.toLowerCase().includes("innova")) ||
      rules[0];
  }
  if (p.includes("ertiga")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("ertiga") || r.id.toLowerCase().includes("ertiga")) || rules[0];
  }
  if (p.includes("dzire") || p.includes("etios") || p.includes("sedan")) {
    return rules.find((r) => r.vehicleType.toLowerCase() === "sedan" || r.id.toLowerCase() === "sedan") ||
      rules.find((r) => r.vehicleType.toLowerCase().includes("sedan")) ||
      rules[0];
  }
  if (p.includes("hatchback")) {
    return rules.find((r) => r.id.toLowerCase() === "hatchback" || r.vehicleType.toLowerCase() === "hatchback") ||
      rules.find((r) => r.vehicleType.toLowerCase().includes("hatchback")) ||
      rules[0];
  }
  if (p.includes("honda")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("honda") || r.id.toLowerCase().includes("honda")) || rules[0];
  }
  if (p.includes("toyota")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("toyota") || r.id.toLowerCase().includes("toyota")) || rules[0];
  }
  if (p.includes("mini bus") || p.includes("minibus") || p.includes("mini-bus")) {
    return rules.find((r) => r.vehicleType.toLowerCase().includes("mini bus") || r.id.toLowerCase().includes("mini bus")) || rules[0];
  }
  if (p.includes("tempo") || p.includes("traveller") || p.includes("urbania") || p === "tt") {
    return rules.find((r) => r.id.toLowerCase() === "tt" || r.vehicleType.toLowerCase() === "tt" || r.vehicleType.toLowerCase().includes("tempo") || r.vehicleType.toLowerCase().includes("traveller")) || rules[0];
  }
  if (p.includes("luxury bus") || p.includes("bus")) {
    return rules.find((r) => r.vehicleType.toLowerCase() === "bus" || r.id.toLowerCase() === "bus") ||
      rules.find((r) => r.vehicleType.toLowerCase().includes("bus")) ||
      rules[0];
  }
  if (p.includes("suv")) {
    return rules.find((r) => r.vehicleType.toLowerCase() === "suv" || r.id.toLowerCase() === "suv") ||
      rules.find((r) => r.vehicleType.toLowerCase().includes("crysta") || r.vehicleType.toLowerCase().includes("innova")) ||
      rules[0];
  }

  // 4. Partial substring in vehicleType or id
  const partial = rules.find((r) => r.vehicleType.toLowerCase().includes(p) || p.includes(r.vehicleType.toLowerCase()) || r.id.toLowerCase().includes(p));
  if (partial) return partial;

  return rules[0];
}

// ============================================================
// CANONICAL COORDINATES & GEODESIC ROUTE VALIDATION ENGINE
// ============================================================

const CANONICAL_COORDINATES = {
  // Transit Hubs & Origins
  "bangalore": { lat: 12.9716, lng: 77.5946 },
  "bengaluru": { lat: 12.9716, lng: 77.5946 },
  "kempegowda-international-airport": { lat: 13.1986, lng: 77.7066 },
  "whitefield": { lat: 12.9698, lng: 77.7500 },
  "electronic-city": { lat: 12.8399, lng: 77.6770 },
  "indiranagar": { lat: 12.9784, lng: 77.6408 },
  "koramangala": { lat: 12.9352, lng: 77.6245 },
  "hsr-layout": { lat: 12.9121, lng: 77.6446 },
  "majestic": { lat: 12.9767, lng: 77.5713 },

  // Primary Destinations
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

  // Intermediate Corridor Towns & Spots
  "hassan": { lat: 13.0033, lng: 76.1004 },
  "tumakuru": { lat: 13.3422, lng: 77.1017 },
  "tumkur": { lat: 13.3422, lng: 77.1017 },
  "mandya": { lat: 12.5242, lng: 76.8958 },
  "ramanagara": { lat: 12.7209, lng: 77.2799 },
  "channapatna": { lat: 12.6518, lng: 77.2089 },
  "maddur": { lat: 12.5844, lng: 77.0450 },
  "srirangapatna": { lat: 12.4237, lng: 76.6947 },
  "ranganathittu": { lat: 12.4249, lng: 76.6775 },
  "brindavan-gardens": { lat: 12.4228, lng: 76.5724 },
  "chamundi-hills": { lat: 12.2741, lng: 76.6713 },
  "nanjangud": { lat: 12.1194, lng: 76.6806 },
  "somnathpur": { lat: 12.2758, lng: 76.9048 },
  "talakadu": { lat: 12.1969, lng: 77.0319 },
  "shivanasamudra": { lat: 12.2961, lng: 77.1706 },
  "kushalnagar": { lat: 12.4578, lng: 75.9614 },
  "bylakuppe": { lat: 12.4344, lng: 75.9644 },
  "bylakuppe-temple": { lat: 12.4344, lng: 75.9644 },
  "dubare-camp": { lat: 12.3683, lng: 75.9056 },
  "abbey-falls": { lat: 12.4539, lng: 75.7178 },
  "rajas-seat": { lat: 12.4189, lng: 75.7378 },
  "mandalpatti": { lat: 12.5028, lng: 75.7003 },
  "iruppu-falls": { lat: 12.0347, lng: 75.9861 },
  "mullayanagiri": { lat: 13.3912, lng: 75.7214 },
  "baba-budangiri": { lat: 13.4244, lng: 75.7656 },
  "jhari-falls": { lat: 13.3764, lng: 75.7489 },
  "hirekolale-lake": { lat: 13.3417, lng: 75.7333 },
  "kudremukh": { lat: 13.2167, lng: 75.2667 },
  "horanadu": { lat: 13.2667, lng: 75.3333 },
  "sringeri": { lat: 13.4167, lng: 75.2500 },
  "doddabetta": { lat: 11.4011, lng: 76.7361 },
  "pykara-lake": { lat: 11.4589, lng: 76.5989 },
  "coonoor": { lat: 11.3530, lng: 76.7959 },
  "kotagiri": { lat: 11.4200, lng: 76.8800 },
  "mudumalai": { lat: 11.5623, lng: 76.5342 },
  "gundlupet": { lat: 11.8089, lng: 76.6894 },
  "vittala-temple": { lat: 15.3358, lng: 76.4789 },
  "virupaksha-temple": { lat: 15.3353, lng: 76.4600 },
  "om-beach": { lat: 14.5186, lng: 74.3161 },
  "kudle-beach": { lat: 14.5294, lng: 74.3167 },
  "murudeshwar": { lat: 14.0944, lng: 74.4897 },
  "banasura-dam": { lat: 11.6689, lng: 75.9575 },
  "edakkal-caves": { lat: 11.6289, lng: 76.2344 },
  "chembra-peak": { lat: 11.5125, lng: 76.0883 },
  "channarayapatna": { lat: 12.9039, lng: 76.3900 },
  "kunigal": { lat: 13.0239, lng: 77.0319 },
  "nelamangala": { lat: 13.0989, lng: 77.3917 },
  "kanakapura": { lat: 12.5467, lng: 77.4178 },
  "hosur": { lat: 12.7409, lng: 77.8253 },
  "krishnagiri": { lat: 12.5266, lng: 78.2144 },
  "vellore": { lat: 12.9165, lng: 79.1325 },
  "kanchipuram": { lat: 12.8342, lng: 79.7036 },
  "mahabalipuram": { lat: 12.6269, lng: 80.1927 },
  "salem": { lat: 11.6643, lng: 78.1460 },
  "coimbatore": { lat: 11.0168, lng: 76.9558 },
  "yelagiri": { lat: 12.5786, lng: 78.6394 },

  // Distant Cities (Explicitly mapped to guarantee rejection outside route)
  "mumbai": { lat: 19.0760, lng: 72.8777 },
  "delhi": { lat: 28.6139, lng: 77.2090 },
  "new-delhi": { lat: 28.6139, lng: 77.2090 },
  "chennai": { lat: 13.0827, lng: 80.2707 },
  "hyderabad": { lat: 17.3850, lng: 78.4867 },
  "kolkata": { lat: 22.5726, lng: 88.3639 },
  "pune": { lat: 18.5204, lng: 73.8567 },
  "ahmedabad": { lat: 23.0225, lng: 72.5714 },
  "jaipur": { lat: 26.9124, lng: 75.7873 },
  "lucknow": { lat: 26.8467, lng: 80.9462 },
  "chandigarh": { lat: 30.7333, lng: 76.7794 },
};

const MAX_CUSTOM_STOP_ROUTE_DEVIATION_KM = 50;
const MAX_CUSTOM_STOP_DESTINATION_RADIUS_KM = 45;
const MAX_CUSTOM_STOP_DETOUR_KM = 75;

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

function pointToSegmentDistanceKm(p, a, b) {
  const midLat = ((a.lat + b.lat) / 2) * (Math.PI / 180);
  const cosMidLat = Math.cos(midLat);
  const degToKm = 111.32;
  const bx = (b.lng - a.lng) * cosMidLat * degToKm;
  const by = (b.lat - a.lat) * degToKm;
  const px = (p.lng - a.lng) * cosMidLat * degToKm;
  const py = (p.lat - a.lat) * degToKm;

  const segLengthSq = bx * bx + by * by;
  if (segLengthSq < 0.01) return haversineDistanceKm(p, a);

  const t = (px * bx + py * by) / segLengthSq;
  const clampedT = Math.max(0, Math.min(1, t));
  const dx = px - clampedT * bx;
  const dy = py - clampedT * by;

  return Math.round(Math.sqrt(dx * dx + dy * dy) * 10) / 10;
}

function validateCustomStopAgainstRoute(stop, primaryWaypoints) {
  const stopCoords = resolveLocationCoordinates(stop);
  const stopName = typeof stop === "object" ? stop.name || stop.id : String(stop);

  if (!stopCoords) {
    return {
      isValid: false,
      reason: `Location coordinates could not be determined for "${stopName}". Please choose a verified nearby location.`,
    };
  }

  const resolvedWaypoints = [];
  for (const wp of primaryWaypoints) {
    if (!wp) continue;
    const coords = resolveLocationCoordinates(wp);
    const name = typeof wp === "object" ? wp.name || wp.id : String(wp);
    if (coords) resolvedWaypoints.push({ name, coords });
  }

  if (resolvedWaypoints.length === 0) {
    return { isValid: true, distanceToRouteKm: 0 };
  }

  // Check destination proximity
  let minDestDist = Infinity;
  let nearestDestName = "";
  for (const wp of resolvedWaypoints) {
    const dist = haversineDistanceKm(stopCoords, wp.coords);
    if (dist < minDestDist) {
      minDestDist = dist;
      nearestDestName = wp.name;
    }
  }

  if (minDestDist <= MAX_CUSTOM_STOP_DESTINATION_RADIUS_KM) {
    return { isValid: true, distanceToNearestDestKm: minDestDist, nearestDestName };
  }

  // Check corridor segment distance & detour
  let minRouteDist = Infinity;
  let minDetour = Infinity;

  if (resolvedWaypoints.length >= 2) {
    for (let i = 0; i < resolvedWaypoints.length - 1; i++) {
      const wpA = resolvedWaypoints[i];
      const wpB = resolvedWaypoints[i + 1];
      const segDist = pointToSegmentDistanceKm(stopCoords, wpA.coords, wpB.coords);
      if (segDist < minRouteDist) minRouteDist = segDist;

      const directDist = haversineDistanceKm(wpA.coords, wpB.coords);
      const detourDist =
        haversineDistanceKm(wpA.coords, stopCoords) +
        haversineDistanceKm(stopCoords, wpB.coords) -
        directDist;
      if (detourDist < minDetour) minDetour = detourDist;
    }
  } else {
    minRouteDist = minDestDist;
  }

  if (minRouteDist <= MAX_CUSTOM_STOP_ROUTE_DEVIATION_KM || minDetour <= MAX_CUSTOM_STOP_DETOUR_KM) {
    return { isValid: true, distanceToRouteKm: minRouteDist };
  }

  const originName = resolvedWaypoints[0]?.name || "origin";
  const destName = resolvedWaypoints[resolvedWaypoints.length - 1]?.name || "destination";

  return {
    isValid: false,
    distanceToRouteKm: minRouteDist,
    reason: `Stop "${stopName}" is too far from your ${originName} → ${destName} route (${Math.round(minRouteDist)} km away). Please choose a nearby stop or a location along your trip corridor.`,
  };
}

// ============================================================
// KNOWN ROAD DISTANCES & ITINERARY CALCULATION ENGINE
// ============================================================

const KNOWN_ROAD_DISTANCES = {
  // Bangalore to Destinations
  "bangalore-mysore": 145,
  "mysore-bangalore": 145,
  "bangalore-srirangapatna": 130,
  "srirangapatna-bangalore": 130,
  "bangalore-nanjangud": 170,
  "nanjangud-bangalore": 170,
  "bangalore-coorg": 260,
  "coorg-bangalore": 260,
  "bangalore-madikeri": 260,
  "madikeri-bangalore": 260,
  "bangalore-chikmagalur": 245,
  "chikmagalur-bangalore": 245,
  "bangalore-chikkamagaluru": 245,
  "chikkamagaluru-bangalore": 245,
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
  "bangalore-puducherry": 310,
  "puducherry-bangalore": 310,
  "bangalore-tirupati": 250,
  "tirupati-bangalore": 250,
  "bangalore-kodaikanal": 465,
  "kodaikanal-bangalore": 465,
  "bangalore-munnar": 475,
  "munnar-bangalore": 475,
  "bangalore-dandeli": 460,
  "dandeli-bangalore": 460,
  "bangalore-hassan": 185,
  "hassan-bangalore": 185,
  "bangalore-shravanabelagola": 140,
  "shravanabelagola-bangalore": 140,
  "bangalore-belur": 220,
  "belur-bangalore": 220,
  "bangalore-halebidu": 210,
  "halebidu-bangalore": 210,

  // Mysore Region Secondary Stops
  "srirangapatna-mysore": 18,
  "mysore-srirangapatna": 18,
  "mysore-nanjangud": 24,
  "nanjangud-mysore": 24,
  "srirangapatna-nanjangud": 42,
  "nanjangud-srirangapatna": 42,
  "mysore-ranganathittu": 19,
  "ranganathittu-mysore": 19,
  "srirangapatna-ranganathittu": 6,
  "ranganathittu-srirangapatna": 6,
  "mysore-brindavan-gardens": 20,
  "brindavan-gardens-mysore": 20,
  "mysore-chamundi-hills": 11,
  "chamundi-hills-mysore": 11,
  "mysore-somnathpur": 35,
  "somnathpur-mysore": 35,
  "mysore-talakadu": 45,
  "talakadu-mysore": 45,
  "mysore-shivanasamudra": 75,
  "shivanasamudra-mysore": 75,
  "mysore-coorg": 120,
  "coorg-mysore": 120,
  "mysore-madikeri": 120,
  "madikeri-mysore": 120,
  "mysore-ooty": 125,
  "ooty-mysore": 125,
  "mysore-wayanad": 140,
  "wayanad-mysore": 140,
  "mysore-bandipur": 75,
  "bandipur-mysore": 75,
  "mysore-kabini": 70,
  "kabini-mysore": 70,

  // Coorg Region Stops
  "madikeri-kushalnagar": 30,
  "kushalnagar-madikeri": 30,
  "madikeri-bylakuppe": 35,
  "bylakuppe-madikeri": 35,
  "madikeri-dubare-camp": 38,
  "dubare-camp-madikeri": 38,
  "madikeri-abbey-falls": 8,
  "abbey-falls-madikeri": 8,
  "madikeri-rajas-seat": 2,
  "rajas-seat-madikeri": 2,
  "madikeri-mandalpatti": 20,
  "mandalpatti-madikeri": 20,
  "madikeri-iruppu-falls": 75,
  "iruppu-falls-madikeri": 75,

  // Chikmagalur Region Stops
  "chikmagalur-mullayanagiri": 22,
  "mullayanagiri-chikmagalur": 22,
  "chikmagalur-baba-budangiri": 30,
  "baba-budangiri-chikmagalur": 30,
  "chikmagalur-jhari-falls": 23,
  "jhari-falls-chikmagalur": 23,
  "chikmagalur-hirekolale-lake": 10,
  "hirekolale-lake-chikmagalur": 10,
  "chikmagalur-belur": 25,
  "belur-chikmagalur": 25,
  "chikmagalur-halebidu": 35,
  "halebidu-chikmagalur": 35,
  "belur-halebidu": 16,
  "halebidu-belur": 16,
  "hassan-belur": 38,
  "belur-hassan": 38,
  "hassan-halebidu": 31,
  "halebidu-hassan": 31,

  // Ooty Region Stops
  "ooty-doddabetta": 9,
  "doddabetta-ooty": 9,
  "ooty-pykara-lake": 21,
  "pykara-lake-ooty": 21,
  "ooty-coonoor": 19,
  "coonoor-ooty": 19,
  "ooty-kotagiri": 28,
  "kotagiri-ooty": 28,
  "ooty-mudumalai": 40,
  "mudumalai-ooty": 40,
  "bandipur-ooty": 50,
  "ooty-bandipur": 50,
};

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

  if (!slug1 || !slug2 || slug1 === slug2) {
    return 0;
  }

  // 1. Direct match in known road distances table
  const key1 = `${slug1}-${slug2}`;
  if (typeof KNOWN_ROAD_DISTANCES[key1] === "number") {
    return KNOWN_ROAD_DISTANCES[key1];
  }

  // Substring key check in table
  for (const [tableKey, dist] of Object.entries(KNOWN_ROAD_DISTANCES)) {
    const [partA, partB] = tableKey.split("-");
    if (
      (slug1.includes(partA) && slug2.includes(partB)) ||
      (slug1.includes(partB) && slug2.includes(partA))
    ) {
      return dist;
    }
  }

  // 2. Check predefined distanceKm property
  if (typeof p2 === "object" && typeof p2.distanceKm === "number" && p2.distanceKm > 0) {
    return p2.distanceKm;
  }
  if (typeof p1 === "object" && typeof p1.distanceKm === "number" && p1.distanceKm > 0) {
    return p1.distanceKm;
  }

  // 3. Geodesic coordinates calculation with road network curvature factor (1.25x)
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
  // 1. If explicit ordered itinerary array is already provided, sanitize and preserve exact user order
  if (Array.isArray(params.orderedItinerary) && params.orderedItinerary.length > 0) {
    return params.orderedItinerary.map((pt, idx) => {
      const name = typeof pt === "object" ? pt.name || pt.id || `Stop ${idx + 1}` : String(pt);
      const coords = resolveLocationCoordinates(pt);
      const isNumDist = typeof pt === "object" && typeof pt.distanceKm === "number" && Number.isFinite(pt.distanceKm);
      const item = {
        id: typeof pt === "object" && pt.id ? pt.id : idx === 0 ? "origin" : idx === params.orderedItinerary.length - 1 && (pt.type === "return" || name.toLowerCase().includes("bangalore")) ? "return" : `point-${idx}`,
        type: typeof pt === "object" && pt.type ? pt.type : idx === 0 ? "origin" : "destination",
        name,
        lat: (typeof pt === "object" && typeof pt.lat === "number" && Number.isFinite(pt.lat)) ? pt.lat : coords?.lat || 0,
        lng: (typeof pt === "object" && typeof pt.lng === "number" && Number.isFinite(pt.lng)) ? pt.lng : coords?.lng || 0,
        distanceKm: isNumDist ? pt.distanceKm : 0,
        isPrimary: typeof pt === "object" && pt.isPrimary !== undefined ? Boolean(pt.isPrimary) : true,
      };
      if (typeof pt === "object" && pt.categoryName) {
        item.categoryName = pt.categoryName;
      }
      return item;
    });
  }

  // 2. Resolve Origin / Pickup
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

  // 3. Collect Primary Destination(s)
  const rawDests = [];
  if (params.destination) rawDests.push(params.destination);
  if (Array.isArray(params.destinations)) rawDests.push(...params.destinations);
  if (Array.isArray(params.primaryDestinations)) rawDests.push(...params.primaryDestinations);
  if (Array.isArray(params.majorDestinations)) rawDests.push(...params.majorDestinations);

  const primaryDestPoints = [];
  for (let i = 0; i < rawDests.length; i++) {
    const dest = rawDests[i];
    const destName = typeof dest === "object" ? dest.name || dest.id : String(dest);
    if (!destName || destName.toLowerCase() === originName.toLowerCase()) continue;

    const coords = resolveLocationCoordinates(dest);
    primaryDestPoints.push({
      id: typeof dest === "object" && dest.id ? dest.id : `dest-${i + 1}`,
      type: "destination",
      name: destName,
      lat: coords?.lat || 0,
      lng: coords?.lng || 0,
      distanceKm: 0,
      isPrimary: true,
      categoryName: "Primary Destination",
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
      categoryName: "Primary Destination",
    });
  }

  // 4. Collect Secondary / Custom Stops
  const rawStops = [];
  if (Array.isArray(params.userStops)) rawStops.push(...params.userStops);
  if (Array.isArray(params.secondaryStops)) rawStops.push(...params.secondaryStops);
  if (Array.isArray(params.stops)) rawStops.push(...params.stops);
  if (Array.isArray(params.detailedDestinations)) rawStops.push(...params.detailedDestinations);

  const stopPoints = [];
  for (let i = 0; i < rawStops.length; i++) {
    const stop = rawStops[i];
    const stopName = typeof stop === "object" ? stop.name || stop.id : String(stop);
    if (!stopName || stopName.toLowerCase() === originName.toLowerCase()) continue;
    if (primaryDestPoints.some((p) => p.name.toLowerCase() === stopName.toLowerCase())) continue;

    const coords = resolveLocationCoordinates(stop);
    const isPrimary = typeof stop === "object" && stop.isPrimary;
    stopPoints.push({
      id: typeof stop === "object" && stop.id ? stop.id : `stop-${i + 1}`,
      type: isPrimary ? "destination" : "secondary-stop",
      name: stopName,
      lat: coords?.lat || 0,
      lng: coords?.lng || 0,
      distanceKm: 0,
      isPrimary,
      categoryName: typeof stop === "object" && stop.categoryName ? stop.categoryName : undefined,
    });
  }

  // Build clean sequence: Origin -> [En-route Stops] -> Primary Destinations -> [Post-Destination Stops] -> (Return)
  const firstDest = primaryDestPoints[0];
  const originToDestDist = calculatePointToPointRoadDistance(originPoint, firstDest);

  const preDestStops = [];
  const postDestStops = [];

  for (const sp of stopPoints) {
    const distFromOrigin = calculatePointToPointRoadDistance(originPoint, sp);
    const distToDest = calculatePointToPointRoadDistance(sp, firstDest);

    // If stop is located between origin and first destination (en-route corridor)
    if (distFromOrigin < originToDestDist && distToDest < originToDestDist) {
      preDestStops.push(sp);
    } else {
      postDestStops.push(sp);
    }
  }

  // Sort pre-destination stops ascending by distance from origin
  preDestStops.sort((a, b) => {
    const distA = calculatePointToPointRoadDistance(originPoint, a);
    const distB = calculatePointToPointRoadDistance(originPoint, b);
    return distA - distB;
  });

  const result = [
    originPoint,
    ...preDestStops,
    ...primaryDestPoints,
    ...postDestStops,
  ];

  // 5. Append Return Leg for round trips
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
    const item = {
      id: typeof pt === "object" && pt.id ? pt.id : idx === 0 ? "origin" : idx === itinerary.length - 1 && (pt.type === "return" || rawName.toLowerCase().includes("bangalore")) ? "return" : `point-${idx}`,
      type: typeof pt === "object" && pt.type ? pt.type : idx === 0 ? "origin" : "destination",
      name: rawName,
      lat: (typeof pt === "object" && typeof pt.lat === "number" && Number.isFinite(pt.lat)) ? pt.lat : coords?.lat || 0,
      lng: (typeof pt === "object" && typeof pt.lng === "number" && Number.isFinite(pt.lng)) ? pt.lng : coords?.lng || 0,
      distanceKm: 0,
      isPrimary: typeof pt === "object" && pt.isPrimary !== undefined ? Boolean(pt.isPrimary) : true,
    };
    if (typeof pt === "object" && pt.categoryName) {
      item.categoryName = pt.categoryName;
    }
    return item;
  });

  if (enrichedItinerary.length === 1) {
    enrichedItinerary[0].distanceKm = 0;
    return { legs: [], totalDistanceKm: 0, orderedItinerary: enrichedItinerary };
  }

  const legs = [];
  let totalDistanceKm = 0;

  // Point 0 (origin): starting point distance is 0 km
  enrichedItinerary[0].distanceKm = 0;

  for (let i = 0; i < enrichedItinerary.length - 1; i++) {
    const from = enrichedItinerary[i];
    const to = enrichedItinerary[i + 1];

    const legDist = calculatePointToPointRoadDistance(from, to);
    legs.push({
      from: from.name,
      to: to.name,
      fromType: from.type,
      toType: to.type,
      distanceKm: legDist,
    });
    totalDistanceKm += legDist;

    // Segment distance from previous stop to current stop
    enrichedItinerary[i + 1].distanceKm = legDist;
  }

  // Double check that every point has a valid finite numeric distanceKm
  for (let idx = 0; idx < enrichedItinerary.length; idx++) {
    if (typeof enrichedItinerary[idx].distanceKm !== "number" || !Number.isFinite(enrichedItinerary[idx].distanceKm)) {
      enrichedItinerary[idx].distanceKm = 0;
    }
  }

  return { legs, totalDistanceKm: Math.round(totalDistanceKm), orderedItinerary: enrichedItinerary };
}

/**
 * Calculates inclusive calendar days for outstation trips.
 * Ensures consistent day counts across client and server.
 * E.g.
 * - Same day (2026-09-27 to 2026-09-27) => 1 Day
 * - 2-day trip (2026-09-27 to 2026-09-28) => 2 Days
 * - 3-day trip (2026-09-27 to 2026-09-29) => 3 Days
 */
function calculateTripDays(startRaw, endRaw) {
  if (!startRaw || !endRaw) return 1;

  const parseCalendarDate = (val) => {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) {
      return new Date(val.getFullYear(), val.getMonth(), val.getDate());
    }
    if (typeof val === "string") {
      const cleanVal = val.trim();
      // If pure date string "YYYY-MM-DD"
      if (/^\d{4}-\d{2}-\d{2}$/.test(cleanVal)) {
        const parts = cleanVal.split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
      }
      // If ISO timestamp string, construct Date and extract local calendar date
      const d = new Date(cleanVal);
      if (!isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
    }
    return null;
  };

  const start = parseCalendarDate(startRaw);
  const end = parseCalendarDate(endRaw);

  if (!start || !end) return 1;

  const diffMs = end.getTime() - start.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const days = diffDays >= 0 ? diffDays + 1 : 1;
  return Math.max(1, days);
}



// ============================================================
// SERVER-SIDE NOTIFICATION DISPATCHER (BUG-017)
// ============================================================

async function createServerNotification(userId, { bookingId, title, message, type, actionUrl }) {
  if (!userId) return;
  try {
    await db.collection("notifications").add({
      userId,
      bookingId: bookingId || "",
      title: title || "Trip Notification",
      message: message || "",
      type: type || "general",
      category: "bookings",
      status: "delivered",
      read: false,
      actionUrl: actionUrl || (bookingId ? `/bookings/${bookingId}` : "/bookings"),
      sentAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.warn("SAFE DIAGNOSTIC LOG — createServerNotification notice:", err.message);
  }
}

// ============================================================
// Earlier order creation stored the binding only in the server-written payment record.
function requireBookingTotal(booking) {
  for (const value of [booking.totalAmount, booking.totalFare, booking.totalEstimate]) {
    if (typeof value !== "number" && typeof value !== "string") continue;
    const total = Number(value);
    if (Number.isFinite(total) && total > 0) return total;
  }
  throw new HttpsError("failed-precondition", "Booking is missing authoritative total fare; contact support before paying.");
}

function expectedOrderAmount(record, booking, bookingId, orderId, currency, total) {
  if (record?.amountInPaise != null) {
    if (record.bookingId !== bookingId || record.userId !== booking.userId ||
        (record.orderId || record.razorpayOrderId) !== orderId ||
        record.currency !== currency || !Number.isSafeInteger(record.amountInPaise) ||
        record.amountInPaise <= 0 || record.amountInPaise > Math.round(total * 100)) {
      throw new HttpsError("failed-precondition", "Payment order details require reconciliation.");
    }
    return record.amountInPaise / 100;
  }
  return Number(booking.advanceAmount ?? booking.advanceFare ?? 0) || total;
}

async function storedBookingOrder(tx, booking, bookingId) {
  if (booking.orderId || booking.razorpayOrderId) return booking.orderId || booking.razorpayOrderId;
  const payment = (await tx.get(db.collection("payments").doc(bookingId))).data();
  if (payment?.bookingId === bookingId && payment.userId === booking.userId) {
    return payment.orderId || payment.razorpayOrderId;
  }
  return null;
}

// 1. `createRazorpayOrder`
// ============================================================

/**
 * CREATE RAZORPAY ORDER
 * Called from frontend to create payment order
 */
exports.createRazorpayOrder = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
    secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
  },
  async (request) => {
    try {
      // STEP 1: Verify authentication
      if (!request.auth || !request.auth.uid) {
        throw new HttpsError("unauthenticated", "User must be authenticated");
      }

      const userId = request.auth.uid;
      const reqData = request.data || {};

      // STEP 2: Validate input & Authoritative Booking Price Cross-Reference
      const bookingId = reqData.bookingId || reqData.id || reqData.orderId;
      const amount = Number(reqData.amount || reqData.advanceFare || reqData.advanceAmount);
      const currency = reqData.currency || "INR";

      if (!bookingId) {
        throw new HttpsError("invalid-argument", "Booking ID is required");
      }

      if (!amount || amount <= 0) {
        throw new HttpsError("invalid-argument", "Amount must be greater than 0");
      }

      let cleanBookingId = String(bookingId).trim();
      let bookingSnap = await db.collection("bookings").doc(cleanBookingId).get();
      if (!bookingSnap.exists) {
        const altSnap = await db.collection("bookings").where("bookingId", "==", cleanBookingId).limit(1).get();
        if (!altSnap.empty) {
          bookingSnap = altSnap.docs[0];
        }
      }

      if (!bookingSnap.exists) {
        throw new HttpsError("not-found", `Booking "${cleanBookingId}" does not exist in authoritative records`);
      }

      cleanBookingId = bookingSnap.id;
      const bookingData = bookingSnap.data() || {};
      if (bookingData.userId && bookingData.userId !== userId) {
        throw new HttpsError("permission-denied", "Unauthorized: you do not have permission to pay for this booking");
      }

      // Apply the pickup cutoff only to initial orders. Existing customers
      // can still settle an outstanding balance after departure.
      if (bookingData.bookingChannel === "Website" && bookingData.paymentStatus === "pending" &&
          Number(bookingData.amountPaid || 0) === 0 &&
          parseTripStartDateTimeServer(bookingData).getTime() <= Date.now()) {
        throw new HttpsError("failed-precondition", "Pickup time has passed. Please select a new schedule.");
      }

      if (bookingData.status === "cancelled" || bookingData.status === "refunded") {
        throw new HttpsError("failed-precondition", "Booking has been cancelled and cannot accept new payments");
      }

      const start = bookingData.requestedStartDate || bookingData.startDate;
      const end = bookingData.requestedEndDate || bookingData.endDate;
      if (typeof start === "string" && typeof end === "string" && bookingData.tripDays != null &&
          Number(bookingData.tripDays) !== calculateTripDays(start, end)) {
        throw new HttpsError("failed-precondition", "The saved trip duration differs from its dates. Review the itinerary in Fleets before paying.");
      }

      // Authoritative Price Verification (Zero-Trust Anti-Tampering Protection)
      const authoritativeTotal = requireBookingTotal(bookingData);
      const savedAdvance = [bookingData.advanceAmount, bookingData.advanceFare]
        .map(Number).find(value => Number.isFinite(value) && value > 0);
      const tier = Number(bookingData.advancePercent);
      const authoritativeAdvance = savedAdvance ??
        Math.round(authoritativeTotal * ([25, 50, 100].includes(tier) ? tier : 25) / 100);
      const authoritativeBalance = Number(bookingData.balanceDue ?? bookingData.remainingBalance ?? 0);

      let validatedAmount = amount;
      const isAdvanceMatch = authoritativeAdvance > 0 && Math.abs(amount - authoritativeAdvance) <= 1;
      const isTotalMatch = authoritativeTotal > 0 && Math.abs(amount - authoritativeTotal) <= 1;
      const isBalanceMatch = authoritativeBalance > 0 && Math.abs(amount - authoritativeBalance) <= 1;

      if (isAdvanceMatch) {
        validatedAmount = authoritativeAdvance;
      } else if (isTotalMatch) {
        validatedAmount = authoritativeTotal;
      } else if (isBalanceMatch) {
        validatedAmount = authoritativeBalance;
      } else {
        console.error("SAFE DIAGNOSTIC LOG — Price tampering rejected. Requested:", amount, "Authoritative advance:", authoritativeAdvance);
        throw new HttpsError(
          "invalid-argument",
          `Payment amount mismatch. Expected authoritative payment of ₹${authoritativeAdvance}, received ₹${amount}`
        );
      }

      console.log("SAFE DIAGNOSTIC LOG — createRazorpayOrder Called:", {
        userId: userId,
        bookingId: cleanBookingId,
        amount: validatedAmount,
        currency: currency,
      });

      safeStructuredLog("CREATE_RAZORPAY_ORDER_START", `corr_ord_${cleanBookingId}_${Date.now()}`, {
        userId,
        bookingId: cleanBookingId,
        amount: validatedAmount,
        currency,
      });

      // STEP 3: Get Razorpay credentials from secrets or environment
      const { keyId, keySecret } = getRazorpayConfig();

      if (!keyId || !keySecret) {
        throw new HttpsError("failed-precondition", "Razorpay credentials not configured");
      }

      // STEP 4: Create Razorpay order
      // Convert amount to paise (Razorpay uses smallest currency unit)
      const amountInPaise = Math.round(validatedAmount * 100);

      const orderData = {
        amount: amountInPaise,
        currency: currency,
        receipt: String(cleanBookingId).slice(-40),
        notes: {
          bookingId: String(cleanBookingId),
          userId: String(userId),
        },
      };

      // Create basic auth header
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

      console.log("SAFE DIAGNOSTIC LOG — Creating Razorpay Order:", {
        amount: amount,
        amountInPaise: amountInPaise,
      });

      const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${authHeader}`,
        },
        body: JSON.stringify(orderData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error("SAFE DIAGNOSTIC LOG — Razorpay API Error:", {
          status: response.status,
          error: errorData,
        });
        throw new HttpsError("internal", errorData?.error?.description || `Razorpay API error: ${response.status}`);
      }

      const razorpayOrder = await response.json();

      console.log("SAFE DIAGNOSTIC LOG — Razorpay Order Created:", {
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        status: razorpayOrder.status,
      });

      if (!razorpayOrder.id) throw new HttpsError("internal", "Gateway returned an incomplete order.");

      const paymentRef = db.collection("payments").doc(cleanBookingId);
      const orderId = await db.runTransaction(async (tx) => {
        const booking = (await tx.get(bookingSnap.ref)).data();
        const existing = (await tx.get(paymentRef)).data();
        if (!booking || booking.userId !== userId || booking.status !== "pending") {
          throw new HttpsError("failed-precondition", "This booking cannot accept a new payment.");
        }

        // Concurrent checkout attempts must return the same payable order.
        if (existing?.status === "pending" && existing.orderId && existing.userId === userId) {
          if (existing.amountInPaise !== amountInPaise || existing.currency !== currency) {
            throw new HttpsError("failed-precondition", "An order with a different amount already exists for this booking.");
          }
          tx.update(bookingSnap.ref, { orderId: existing.orderId });
          return existing.orderId;
        }

        tx.update(bookingSnap.ref, { orderId: razorpayOrder.id });
        tx.set(paymentRef, {
          bookingId: cleanBookingId, userId,
          razorpayOrderId: razorpayOrder.id, orderId: razorpayOrder.id,
          amount: validatedAmount, amountInPaise, currency,
          status: "pending", paymentStatus: "pending",
          paymentMethod: "razorpay", paymentGateway: "razorpay",
          createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        return razorpayOrder.id;
      });

      // STEP 6: Return order details to frontend
      return {
        status: "success",
        message: "Razorpay order created",
        bookingId: cleanBookingId,
        orderId,
        amount: validatedAmount,
        amountInPaise: amountInPaise,
        currency: currency,
        keyId: keyId, // Send to frontend for checkout
      };

    } catch (error) {
      console.error("SAFE DIAGNOSTIC LOG — createRazorpayOrder Error:", {
        message: error.message,
        code: error.code,
      });

      if (error instanceof HttpsError) {
        throw error;
      }

      throw new HttpsError("internal", error.message || "Failed to create payment order");
    }
  }
);

/**
 * Authoritative payment payload and signature validator.
 * Validates authentication, parameter completeness, booking ownership,
 * orderId matching, HMAC-SHA256 timing-safe signature, and gateway status/amount.
 * Exported for unit-testing verification logic against mocked gateway responses.
 */
/**
 * VERIFY RAZORPAY PAYMENT (v2)
 * Called from frontend after payment completion
 */
exports.verifyRazorpayPayment = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
    secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
  },
  async (request) => {
    try {
      // 1. Verify authentication
      if (!request.auth || !request.auth.uid) {
        throw new HttpsError("unauthenticated", "User must be authenticated");
      }

      const userId = request.auth.uid;
      const reqData = request.data || {};

      // 2. Validate input parameters
      const { bookingId, razorpayPaymentId, razorpayOrderId, razorpaySignature } = reqData;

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

      const cleanBookingId = String(bookingId).trim();

      // 3. Cryptographic timing-safe HMAC-SHA256 signature verification (Fail Closed)
      const { keyId, keySecret } = getRazorpayConfig();
      if (!keyId || !keySecret) {
        throw new HttpsError("failed-precondition", "Payment gateway credentials not configured on server.");
      }

      const crypto = require("crypto");
      const shasum = crypto.createHmac("sha256", keySecret);
      shasum.update(`${razorpayOrderId}|${razorpayPaymentId}`);
      const generated_signature = shasum.digest("hex");

      const isSigValid =
        generated_signature.length === razorpaySignature.length &&
        crypto.timingSafeEqual(Buffer.from(generated_signature), Buffer.from(razorpaySignature));

      if (!isSigValid) {
        console.error("SAFE DIAGNOSTIC LOG — Signature Verification Failed for bookingId:", cleanBookingId);
        throw new HttpsError("invalid-argument", "Invalid payment signature");
      }

      // 4. Authoritative verification cross-check directly via Razorpay Payments API (Unconditional)
      let paymentDetail = null;
      try {
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
        const rzpVerifyRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpayPaymentId}`, {
          headers: { Authorization: `Basic ${auth}` },
        });
        if (!rzpVerifyRes.ok) {
          throw new HttpsError("failed-precondition", `Payment gateway returned status ${rzpVerifyRes.status} for payment ${razorpayPaymentId}`);
        }
        paymentDetail = await rzpVerifyRes.json();
        if (paymentDetail.status !== "captured" && paymentDetail.status !== "authorized") {
          throw new HttpsError("invalid-argument", `Payment has status ${paymentDetail.status}, expected captured or authorized`);
        }
        if (!paymentDetail.order_id || paymentDetail.order_id !== razorpayOrderId) {
          throw new HttpsError("invalid-argument", "Payment gateway order ID missing or does not match authoritative razorpayOrderId");
        }
      } catch (apiErr) {
        if (apiErr instanceof HttpsError) throw apiErr;
        console.error("SAFE DIAGNOSTIC LOG — Razorpay API direct payment lookup failure:", apiErr?.message);
        throw new HttpsError("internal", "Failed to communicate with payment gateway to verify payment authenticity.");
      }

      // 5. Booking read and state mutation INSIDE db.runTransaction (Requirement 2 & 3)
      const bookingDocRef = db.collection("bookings").doc(cleanBookingId);
      let committed = false;
      let isIdempotentSuccess = false;

      await db.runTransaction(async (transaction) => {
        // Booking read INSIDE transaction via transaction.get()
        const bookingSnap = await transaction.get(bookingDocRef);
        if (!bookingSnap.exists) {
          throw new HttpsError("not-found", `Booking "${cleanBookingId}" does not exist in authoritative records`);
        }

        const bookingData = bookingSnap.data() || {};

        // Strict ownership assertion
        if (!bookingData.userId || bookingData.userId !== userId) {
          throw new HttpsError("permission-denied", "Unauthorized: you do not have permission to verify payment for this booking");
        }

        // Assert razorpayOrderId matches authoritative stored orderId
        const storedOrderId = await storedBookingOrder(transaction, bookingData, cleanBookingId);
        if (!storedOrderId || storedOrderId !== razorpayOrderId) {
          throw new HttpsError(
            "invalid-argument",
            "Order ID mismatch: supplied razorpayOrderId does not match the authoritative order assigned to this booking."
          );
        }

        // Idempotent success check if already confirmed with the same paymentId (Requirement 2)
        if (bookingData.status === "confirmed") {
          const storedPaymentId = String(bookingData.paymentId || bookingData.razorpayPaymentId || "").trim();
          if (storedPaymentId && storedPaymentId === razorpayPaymentId) {
            isIdempotentSuccess = true;
            return;
          }
          throw new HttpsError(
            "failed-precondition",
            `Booking is already confirmed with payment ID "${storedPaymentId}". Cannot re-verify with payment ID "${razorpayPaymentId}".`
          );
        }

        // Still throw for cancelled or refunded
        if (
          bookingData.status === "cancelled" ||
          bookingData.status === "refunded"
        ) {
          throw new HttpsError(
            "failed-precondition",
            `Booking status is already ${bookingData.status}; cannot verify payment.`
          );
        }

        // Requirement 3: Only allow transition to 'confirmed' when current status is 'pending'
        if (bookingData.status !== "pending") {
          throw new HttpsError(
            "failed-precondition",
            `Cannot confirm booking: current status is "${bookingData.status}". Only bookings in "pending" status can be confirmed.`
          );
        }

        // Requirement 3: Don't fall back to paidAmount for totalFare; throw if missing
        const authoritativeTotal = requireBookingTotal(bookingData);

        const currency = bookingData.currency || "INR";
        const paymentOrder = (await transaction.get(db.collection("payments").doc(cleanBookingId))).data();
        const expectedAmount = expectedOrderAmount(paymentOrder, bookingData, cleanBookingId, razorpayOrderId, currency, authoritativeTotal);
        if (paymentDetail.status !== "captured" || paymentDetail.currency !== currency ||
            !Number.isSafeInteger(paymentDetail.amount) || paymentDetail.amount !== Math.round(expectedAmount * 100)) {
          throw new HttpsError("failed-precondition", "Captured payment does not match the stored order amount or currency.");
        }
        const paidAmount = paymentDetail.amount / 100;
        const balanceDue = Math.max(0, authoritativeTotal - paidAmount);

        // Atomic writes inside transaction
        transaction.set(db.collection("payments").doc(cleanBookingId), {
          bookingId: cleanBookingId,
          userId: userId,
          paymentId: razorpayPaymentId,
          orderId: razorpayOrderId,
          razorpayPaymentId: razorpayPaymentId,
          razorpayOrderId: razorpayOrderId,
          razorpaySignature: razorpaySignature,
          amount: paidAmount,
          amountInPaise: Math.round(paidAmount * 100),
          currency: currency,
          status: "completed",
          paymentStatus: "completed",
          paymentGateway: "razorpay",
          transactionReference: razorpayPaymentId,
          paidAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });

        transaction.update(bookingDocRef, {
          status: "confirmed",
          bookingStatus: "confirmed",
          paymentStatus: "completed",
          paymentMethod: "razorpay",
          paymentGateway: "razorpay",
          paymentId: razorpayPaymentId,
          orderId: razorpayOrderId,
          transactionReference: razorpayPaymentId,
          amountPaid: paidAmount,
          advanceAmount: paidAmount,
          advanceFare: paidAmount,
          totalAmount: authoritativeTotal,
          totalFare: authoritativeTotal,
          balanceDue: balanceDue,
          remainingBalance: balanceDue,
          currency: currency,
          confirmedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        committed = true;
      });

      if (isIdempotentSuccess) {
        return {
          status: "success",
          message: "Payment already verified and confirmed",
          bookingId: cleanBookingId,
          idempotent: true,
        };
      }

      // 6. Dispatch notification ONLY AFTER successful commit (Requirement 2)
      if (committed) {
        try {
          await createServerNotification(userId, {
            bookingId: cleanBookingId,
            title: "Booking Confirmed! 🎉",
            message: `Your payment was verified and booking #${cleanBookingId.slice(-6).toUpperCase()} is confirmed. Dedicated chauffeur assignment in progress.`,
            type: "booking_confirmed",
            actionUrl: `/bookings/${cleanBookingId}`,
          });
        } catch (notifErr) {
          console.warn("SAFE DIAGNOSTIC LOG — Notification dispatch notice:", notifErr.message);
        }
      }

      return {
        status: "success",
        message: "Payment verified successfully",
        bookingId: cleanBookingId,
      };

    } catch (error) {
      console.error("SAFE DIAGNOSTIC LOG — verifyRazorpayPayment Error:", {
        message: error.message,
      });

      if (error instanceof HttpsError) {
        throw error;
      }

      throw new HttpsError("internal", error.message || "Payment verification failed");
    }
  }
);

/**
 * RAZORPAY ASYNCHRONOUS WEBHOOK HANDLER
 * Processes server-to-server webhook notifications directly from Razorpay.
 * Supported events: payment.captured, payment.failed, refund.processed
 */
async function razorpayWebhookHandler(req, res) {
  // Only accept POST requests from Razorpay
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

    try {
      const webhookSignature = req.headers["x-razorpay-signature"];
      if (!webhookSignature) {
        console.warn("SAFE DIAGNOSTIC LOG — Webhook missing x-razorpay-signature header");
        return res.status(400).json({ error: "Missing x-razorpay-signature header" });
      }

      loadEnvFallback();
      const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
      if (!webhookSecret) {
        console.error("SAFE DIAGNOSTIC LOG — Webhook secret (RAZORPAY_WEBHOOK_SECRET) is not configured. Rejecting request.");
        return res.status(500).json({ error: "Webhook secret not configured" });
      }

      // Verify HMAC-SHA256 signature against raw request body
      const crypto = require("crypto");
      const rawBody = req.rawBody ? req.rawBody : Buffer.from(JSON.stringify(req.body));
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      const isSigValid =
        expectedSignature.length === webhookSignature.length &&
        crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(webhookSignature));

      if (!isSigValid) {
        console.error("SAFE DIAGNOSTIC LOG — Razorpay webhook signature verification failed");
        return res.status(400).json({ error: "Invalid webhook signature" });
      }

      const eventPayload = req.body || {};
      const eventType = eventPayload.event;
      const paymentEntity = eventPayload.payload?.payment?.entity || {};
      const refundEntity = eventPayload.payload?.refund?.entity || {};

      console.log("SAFE DIAGNOSTIC LOG — Razorpay Webhook Event Received:", {
        event: eventType,
        paymentId: paymentEntity.id || refundEntity.payment_id,
        orderId: paymentEntity.order_id,
      });

      // Extract bookingId from notes with fallback to payments lookup by order_id
      let resolvedBookingId = (paymentEntity.notes?.bookingId || paymentEntity.notes?.booking_id || "").trim();
      let resolvedUserId = (paymentEntity.notes?.userId || paymentEntity.notes?.user_id || "").trim();

      if (!resolvedBookingId && paymentEntity.order_id) {
        try {
          const payQuery = await db.collection("payments").where("razorpayOrderId", "==", paymentEntity.order_id).limit(1).get();
          if (!payQuery.empty) {
            resolvedBookingId = payQuery.docs[0].id;
            resolvedUserId = resolvedUserId || payQuery.docs[0].data()?.userId || "";
          }
        } catch (findErr) {
          console.warn("SAFE DIAGNOSTIC LOG — Failed fallback lookup for bookingId:", findErr.message);
        }
      }

      if (eventType === "payment.captured") {
        // Requirement 4: Require paymentEntity.currency === 'INR'
        if (paymentEntity.currency !== "INR") {
          console.error("SAFE DIAGNOSTIC LOG — Webhook rejected: currency must be INR, got:", paymentEntity.currency);
          return res.status(400).json({ error: "Invalid currency: currency must be INR" });
        }

        const paymentId = paymentEntity.id;
        const orderId = paymentEntity.order_id;
        const amountPaise = paymentEntity.amount;
        const amountRupees = amountPaise ? amountPaise / 100 : 0;
        const currency = paymentEntity.currency || "INR";

        if (resolvedBookingId) {
          const cleanBookingId = String(resolvedBookingId).trim();
          const bookingDocRef = db.collection("bookings").doc(cleanBookingId);

          let notificationRecipient = null;
          let shouldSendNotification = false;

          let txResult = null;
          try {
            txResult = await db.runTransaction(async (transaction) => {
              // Booking read INSIDE db.runTransaction via transaction.get() (Requirement 2)
              const bookingSnap = await transaction.get(bookingDocRef);
              if (!bookingSnap.exists) {
                console.warn("SAFE DIAGNOSTIC LOG — Webhook captured funds for non-existent booking; writing payments_review:", {
                  bookingId: cleanBookingId,
                  paymentId,
                  orderId,
                  amountRupees,
                });
                transaction.set(db.collection("payments_review").doc(paymentId), {
                  bookingId: cleanBookingId,
                  userId: resolvedUserId || null,
                  paymentId: paymentId,
                  orderId: orderId || null,
                  razorpayPaymentId: paymentId,
                  razorpayOrderId: orderId || null,
                  status: "requires_refund_review",
                  paymentStatus: "requires_refund_review",
                  requiresRefundReview: true,
                  refundReviewReason: `Payment captured but booking #${cleanBookingId} was not found in bookings collection`,
                  bookingStatusAtCapture: "not_found",
                  existingPaymentId: null,
                  amount: amountRupees,
                  amountInPaise: amountPaise,
                  currency: currency,
                  paymentMethod: paymentEntity.method || "razorpay",
                  paymentGateway: "razorpay",
                  transactionReference: paymentId,
                  paidAt: FieldValue.serverTimestamp(),
                  createdAt: FieldValue.serverTimestamp(),
                  updatedAt: FieldValue.serverTimestamp(),
                });
                return { aborted: true, reason: "requires_refund_review", status: 200, requiresRefundReview: true, unresolvableBooking: true };
              }

              const currentBooking = bookingSnap.data() || {};

              // Webhook handling for already confirmed bookings (Requirement 1)
              if (currentBooking.status === "confirmed") {
                let storedPaymentId = currentBooking.paymentId || currentBooking.razorpayPaymentId;
                if (!storedPaymentId) {
                  try {
                    const existingPaySnap = await transaction.get(db.collection("payments").doc(cleanBookingId));
                    if (existingPaySnap.exists) {
                      storedPaymentId = existingPaySnap.data()?.paymentId || existingPaySnap.data()?.razorpayPaymentId;
                    }
                  } catch (_) {}
                }

                // If SAME paymentId: do nothing (no writes, no notifications)
                if (storedPaymentId && storedPaymentId === paymentId) {
                  console.warn("SAFE DIAGNOSTIC LOG — Webhook idempotent replay: same paymentId on confirmed booking:", {
                    bookingId: cleanBookingId,
                    paymentId,
                  });
                  return { aborted: true, reason: "already_confirmed", status: 200 };
                }

                // If DIFFERENT paymentId on confirmed booking:
                // Write a separate record to payments_review/{paymentId} with requiresRefundReview: true
                // WITHOUT touching existing payments doc or booking doc.
                console.warn("SAFE DIAGNOSTIC LOG — Webhook captured conflicting payment on already confirmed booking; writing separate payments_review doc:", {
                  bookingId: cleanBookingId,
                  existingPaymentId: storedPaymentId,
                  incomingPaymentId: paymentId,
                  amountRupees,
                });

                transaction.set(db.collection("payments_review").doc(paymentId), {
                  bookingId: cleanBookingId,
                  userId: resolvedUserId || currentBooking.userId || null,
                  paymentId: paymentId,
                  orderId: orderId,
                  razorpayPaymentId: paymentId,
                  razorpayOrderId: orderId,
                  status: "requires_refund_review",
                  paymentStatus: "requires_refund_review",
                  requiresRefundReview: true,
                  refundReviewReason: `Duplicate/conflicting payment captured for already confirmed booking (existing payment: ${storedPaymentId || "unknown"})`,
                  bookingStatusAtCapture: "confirmed",
                  existingPaymentId: storedPaymentId || null,
                  amount: amountRupees,
                  amountInPaise: amountPaise,
                  currency: currency,
                  paymentMethod: paymentEntity.method || "razorpay",
                  paymentGateway: "razorpay",
                  transactionReference: paymentId,
                  paidAt: FieldValue.serverTimestamp(),
                  createdAt: FieldValue.serverTimestamp(),
                  updatedAt: FieldValue.serverTimestamp(),
                });

                return { aborted: true, reason: "requires_refund_review", status: 200, requiresRefundReview: true, conflictingPayment: true };
              }

              // Requirement 1: for non-pending/cancelled/refunded bookings:
              // If stored paymentId (booking or payments doc) equals incoming paymentId: do nothing (no writes, return 200).
              // If different paymentId: write ONLY to payments_review/{paymentId} and NEVER modify payments/{bookingId}.
              const isNonPendingOrCancelled =
                currentBooking.status === "cancelled" ||
                currentBooking.status === "refunded" ||
                currentBooking.status !== "pending";

              if (isNonPendingOrCancelled) {
                let storedPaymentId = currentBooking.paymentId || currentBooking.razorpayPaymentId;
                if (!storedPaymentId) {
                  try {
                    const existingPaySnap = await transaction.get(db.collection("payments").doc(cleanBookingId));
                    if (existingPaySnap.exists) {
                      storedPaymentId = existingPaySnap.data()?.paymentId || existingPaySnap.data()?.razorpayPaymentId;
                    }
                  } catch (_) {}
                }

                // If storedPaymentId equals incoming paymentId: do nothing (no writes, return 200)
                if (storedPaymentId && storedPaymentId === paymentId) {
                  console.warn("SAFE DIAGNOSTIC LOG — Webhook idempotent replay: same paymentId on non-pending/cancelled booking:", {
                    bookingId: cleanBookingId,
                    status: currentBooking.status,
                    paymentId,
                  });
                  return { aborted: true, reason: "replay_after_cancellation", status: 200 };
                }

                // If DIFFERENT paymentId: write ONLY to payments_review/{paymentId} and NEVER modify payments/{cleanBookingId}
                console.warn("SAFE DIAGNOSTIC LOG — Webhook captured funds with different paymentId on non-pending/cancelled booking; writing ONLY to payments_review:", {
                  bookingId: cleanBookingId,
                  status: currentBooking.status,
                  storedPaymentId,
                  incomingPaymentId: paymentId,
                  amountRupees,
                });

                transaction.set(db.collection("payments_review").doc(paymentId), {
                  bookingId: cleanBookingId,
                  userId: resolvedUserId || currentBooking.userId || null,
                  paymentId: paymentId,
                  orderId: orderId,
                  razorpayPaymentId: paymentId,
                  razorpayOrderId: orderId,
                  status: "requires_refund_review",
                  paymentStatus: "requires_refund_review",
                  requiresRefundReview: true,
                  refundReviewReason: `Payment captured after booking was ${currentBooking.status || "non-pending"} (stored payment: ${storedPaymentId || "none"})`,
                  bookingStatusAtCapture: currentBooking.status || "unknown",
                  existingPaymentId: storedPaymentId || null,
                  amount: amountRupees,
                  amountInPaise: amountPaise,
                  currency: currency,
                  paymentMethod: paymentEntity.method || "razorpay",
                  paymentGateway: "razorpay",
                  transactionReference: paymentId,
                  paidAt: FieldValue.serverTimestamp(),
                  createdAt: FieldValue.serverTimestamp(),
                  updatedAt: FieldValue.serverTimestamp(),
                });

                // CRITICAL: NO booking status change and NO modification to payments/{cleanBookingId}!
                return { aborted: true, reason: "requires_refund_review", status: 200, requiresRefundReview: true, conflictingPayment: true };
              }

              // Requirement 1: require storedOrderId AND event order_id to exist and match (no conditional skip)
              const storedOrderId = await storedBookingOrder(transaction, currentBooking, cleanBookingId);
              if (!orderId || !storedOrderId || storedOrderId !== orderId) {
                console.error("SAFE DIAGNOSTIC LOG — Webhook rejected: order_id requirement failed. Stored:", storedOrderId, "Event:", orderId);
                return { aborted: true, reason: "order_id_mismatch", status: 400 };
              }

              const paymentOrder = (await transaction.get(db.collection("payments").doc(cleanBookingId))).data();
              // Legacy bookings without a stored order amount must specify the advance.
              if (paymentOrder?.amountInPaise == null) {
                const advance = Number(currentBooking.advanceAmount ?? currentBooking.advanceFare);
                if (!Number.isFinite(advance) || advance <= 0) {
                  return { aborted: true, reason: "missing_advance_amount", status: 400 };
                }
              }

              const totalAmount = requireBookingTotal(currentBooking);
              const authoritativeAdvance = expectedOrderAmount(paymentOrder, currentBooking, cleanBookingId, orderId, currency, totalAmount);
              if (amountPaise > Math.round(authoritativeAdvance * 100)) {
                return { aborted: true, reason: "amount_mismatch", status: 400 };
              }

              // Anti-tampering underpayment check
              if (amountPaise < Math.round(authoritativeAdvance * 100)) {
                console.warn("SAFE DIAGNOSTIC LOG — Webhook underpayment detected on booking:", cleanBookingId, {
                  received: amountRupees,
                  expectedAdvance: authoritativeAdvance,
                });
                transaction.update(bookingDocRef, {
                  paymentStatus: "partially_paid",
                  requiresPaymentReview: true,
                  amountPaid: amountRupees,
                  balanceDue: Math.max(0, totalAmount - amountRupees),
                  underpaidNote: `Received payment ₹${amountRupees} is less than required advance ₹${authoritativeAdvance}. Flagged for review.`,
                  updatedAt: FieldValue.serverTimestamp(),
                });
                return { underpaid: true, status: 200 };
              }

              // Amount verified — write payment doc and confirm booking atomically inside transaction
              const balanceDue = Math.max(0, totalAmount - amountRupees);
              transaction.set(db.collection("payments").doc(cleanBookingId), {
                bookingId: cleanBookingId,
                userId: resolvedUserId || currentBooking.userId || null,
                paymentId: paymentId,
                orderId: orderId,
                razorpayPaymentId: paymentId,
                razorpayOrderId: orderId,
                status: "completed",
                paymentStatus: "completed",
                amount: amountRupees,
                amountInPaise: amountPaise,
                currency: currency,
                paymentMethod: paymentEntity.method || "razorpay",
                paymentGateway: "razorpay",
                transactionReference: paymentId,
                paidAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
              }, { merge: true });

              transaction.update(bookingDocRef, {
                status: "confirmed",
                bookingStatus: "confirmed",
                paymentStatus: "completed",
                paymentMethod: "razorpay",
                paymentGateway: "razorpay",
                paymentId: paymentId,
                orderId: orderId,
                transactionReference: paymentId,
                amountPaid: amountRupees,
                currency: currency,
                balanceDue: balanceDue,
                remainingBalance: balanceDue,
                confirmedAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
              });

              notificationRecipient = resolvedUserId || currentBooking.userId;
              shouldSendNotification = true;
              return { success: true, status: 200 };
            });
          } catch (txErr) {
            console.error("SAFE DIAGNOSTIC LOG — Webhook transaction failed:", txErr.message);
            return res.status(500).json({ error: "Transaction failed" });
          }

          if (txResult?.aborted) {
            return res.status(txResult.status || 200).json({ status: txResult.reason });
          }

          if (txResult?.underpaid) {
            return res.status(200).json({ status: "underpayment_flagged" });
          }

          // Send notification ONLY after a successful commit (Requirement 2)
          if (shouldSendNotification && notificationRecipient) {
            try {
              await createServerNotification(notificationRecipient, {
                bookingId: cleanBookingId,
                title: "Payment Confirmed via Webhook! 🎉",
                message: `Payment of ₹${amountRupees.toLocaleString("en-IN")} was received and booking #${cleanBookingId.slice(-6).toUpperCase()} is confirmed.`,
                type: "booking_confirmed",
                actionUrl: `/bookings/${cleanBookingId}`,
              });
            } catch (notifErr) {
              console.warn("SAFE DIAGNOSTIC LOG — Webhook notification failed:", notifErr.message);
            }
          }

          return res.status(200).json({ status: "success", received: true });
        } else {
          // Requirement 3: if payment.captured arrives and no booking can be resolved,
          // write payments_review/{paymentId} with requiresRefundReview: true and return 200.
          console.warn("SAFE DIAGNOSTIC LOG — Webhook captured funds with unresolvable booking; writing payments_review:", {
            paymentId,
            orderId,
            amountRupees,
          });
          await db.collection("payments_review").doc(paymentId).set({
            bookingId: null,
            userId: resolvedUserId || null,
            paymentId: paymentId,
            orderId: orderId || null,
            razorpayPaymentId: paymentId,
            razorpayOrderId: orderId || null,
            status: "requires_refund_review",
            paymentStatus: "requires_refund_review",
            requiresRefundReview: true,
            refundReviewReason: "Payment captured but no booking could be resolved from notes or order ID",
            bookingStatusAtCapture: "unresolved",
            existingPaymentId: null,
            amount: amountRupees,
            amountInPaise: amountPaise,
            currency: currency,
            paymentMethod: paymentEntity.method || "razorpay",
            paymentGateway: "razorpay",
            transactionReference: paymentId,
            paidAt: FieldValue.serverTimestamp(),
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          return res.status(200).json({ status: "requires_refund_review", unresolvableBooking: true });
        }
      } else if (eventType === "payment.failed") {
        if (resolvedBookingId) {
          const cleanBookingId = String(resolvedBookingId).trim();
          
          const existingPaymentSnap = await db.collection("payments").doc(cleanBookingId).get();
          const existingPaymentData = existingPaymentSnap.exists ? existingPaymentSnap.data() : null;

          if (existingPaymentData?.status === "completed") {
            console.warn("SAFE DIAGNOSTIC LOG — Out-of-order payment.failed event received for already completed payment. Preserving completed state:", cleanBookingId);
          } else {
            await db.collection("payments").doc(cleanBookingId).set({
              bookingId: cleanBookingId,
              status: "failed",
              paymentStatus: "failed",
              paymentGateway: "razorpay",
              paymentId: paymentEntity.id || null,
              transactionReference: paymentEntity.id || null,
              errorDescription: paymentEntity.error_description || "Payment failed",
              errorCode: paymentEntity.error_code || null,
              updatedAt: FieldValue.serverTimestamp(),
            }, { merge: true });
          }
        }
      } else if (eventType === "refund.processed") {
        // Resolve booking from refundEntity.payment_id when notes-based lookup fails
        let refundBookingId = resolvedBookingId;
        if (!refundBookingId && refundEntity.payment_id) {
          try {
            const payLookup = await db.collection("payments")
              .where("razorpayPaymentId", "==", refundEntity.payment_id)
              .limit(1).get();
            if (!payLookup.empty) {
              refundBookingId = payLookup.docs[0].id;
            }
          } catch (refundLookupErr) {
            console.warn("SAFE DIAGNOSTIC LOG — refund.processed: failed payment_id lookup:", refundLookupErr.message);
          }
        }
        if (refundBookingId) {
          const cleanBookingId = String(refundBookingId).trim();
          await db.collection("payments").doc(cleanBookingId).set({
            refundStatus: "processed",
            refundId: refundEntity.id || null,
            refundAmount: refundEntity.amount ? refundEntity.amount / 100 : 0,
            refundPaymentId: refundEntity.payment_id || null,
            paymentGateway: "razorpay",
            updatedAt: FieldValue.serverTimestamp(),
          }, { merge: true });
        }
      }

      return res.status(200).json({ status: "success", received: true });

    } catch (err) {
      console.error("SAFE DIAGNOSTIC LOG — Razorpay Webhook Processing Error:", err);
      return res.status(500).json({ error: "Internal webhook processing error" });
    }
}

exports.razorpayWebhookHandler = razorpayWebhookHandler;
exports.razorpayWebhook = onRequest(
  {
    region: "us-central1",
    secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
  },
  razorpayWebhookHandler
);

/**
 * CLOUD FUNCTION TRIGGER: payments_review Alert Dispatcher (Requirement 2)
 * Triggered automatically when a new record is created in /payments_review
 * Sends an email or Slack alert to administrators for review
 */
async function onPaymentsReviewCreatedHandler(event) {
  const snap = event.data;
  if (!snap) return;
  const reviewData = snap.data() || {};
  const reviewId = event.params.reviewId;

  // Requirement 2: Read the real field names (amount, refundReviewReason)
  const amount = Number(reviewData.amount || 0);
  const refundReviewReason = reviewData.refundReviewReason || "Captured funds requiring review";

  console.warn("ADMIN SECURITY ALERT — Captured funds requiring review created in /payments_review:", {
    reviewId,
    bookingId: reviewData.bookingId,
    paymentId: reviewData.paymentId,
    amount,
    refundReviewReason,
  });

  // Write alert notification to admin notifications ledger (targetRole == 'admin')
  try {
    await db.collection("notifications").add({
      type: "PAYMENTS_REVIEW_ALERT",
      title: "⚠️ Action Required: Duplicate/Conflicting Payment Captured",
      message: `Payment ${reviewData.paymentId || reviewId} for ₹${amount} requires review: ${refundReviewReason}`,
      reviewId,
      bookingId: reviewData.bookingId || null,
      paymentId: reviewData.paymentId || null,
      amount,
      refundReviewReason,
      createdAt: FieldValue.serverTimestamp(),
      read: false,
      priority: "high",
      targetRole: "admin",
    });
  } catch (err) {
    console.warn("SAFE DIAGNOSTIC LOG — Failed to write notification for payments_review alert:", err.message);
  }

  // Dispatch Slack / Webhook alert if configured
  // SECURITY_ALERT_WEBHOOK_URL is a defineSecret; wrapped in try/catch so Slack outage never causes retries
  let alertWebhookUrl = "";
  try {
    alertWebhookUrl = (typeof securityAlertWebhookUrl.value === "function" ? securityAlertWebhookUrl.value() : null) || process.env.SECURITY_ALERT_WEBHOOK_URL || "";
  } catch (_) {
    alertWebhookUrl = process.env.SECURITY_ALERT_WEBHOOK_URL || "";
  }

  if (alertWebhookUrl && typeof fetch === "function") {
    try {
      await fetch(alertWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `🚨 *ZENERA SECURITY ALERT: Payment Review Required*\n*Review ID:* ${reviewId}\n*Booking ID:* ${reviewData.bookingId || "unresolved"}\n*Payment ID:* ${reviewData.paymentId}\n*Amount:* ₹${amount}\n*Reason:* ${refundReviewReason}`,
        }),
      });
    } catch (alertErr) {
      // Safe swallow: Slack or webhook outage must never cause Cloud Function retry
      console.warn("SAFE DIAGNOSTIC LOG — Failed to dispatch alert webhook for payments_review (swallowed to prevent retries):", alertErr.message);
    }
  }
}

exports.onPaymentsReviewCreatedHandler = onPaymentsReviewCreatedHandler;
exports.onPaymentsReviewCreated = onDocumentCreated(
  {
    document: "payments_review/{reviewId}",
    region: "us-central1",
    secrets: [securityAlertWebhookUrl],
  },
  onPaymentsReviewCreatedHandler
);

exports.getPaymentStatus = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
  },
  async (request) => {
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError("unauthenticated", "Must be logged in.");
    }
    const bookingId = request.data?.bookingId;
    if (!bookingId) {
      throw new HttpsError("invalid-argument", "bookingId is required");
    }

    const bookingDoc = await db.collection("bookings").doc(String(bookingId)).get();
    if (bookingDoc.exists) {
      const data = bookingDoc.data();
      return {
        bookingStatus: data.status || "pending",
        status: data.status || "pending",
        totalPaidPercent: data.status === "confirmed" ? (data.advancePercent || 25) : 0,
      };
    }
    return { bookingStatus: "pending", status: "pending", totalPaidPercent: 0 };
  }
);

// ============================================================
// 3. `createBooking`
// ============================================================

const bookingCallable = (isWeb) => onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
  },
  async (request) => {
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to create a booking."
      );
    }

    const uid = request.auth.uid;
    const data = { ...request.data };

    if (isWeb) {
      const { webSchedule } = await import("./webSchedule.mjs");
      const start = data.requestedStartDate || data.startDate;
      const end = data.requestedEndDate || data.endDate;
      const time = data.tripTime || data.time;
      const schedule = webSchedule(start, end, time);
      if (schedule.error) throw new HttpsError("invalid-argument", schedule.error);
      // Keep the aliases used for cancellation and display consistent.
      Object.assign(data, { departureDate: start, departureTime: time, travelDate: start, tripTime: time, time });
    }

    // Status categories for robust booking lifecycle & idempotency evaluation (OBS-001)
    const TERMINAL_BOOKING_STATUSES = ["cancelled", "completed", "trip_completed", "reviewed", "refunded"];

    // Older clients can reuse a key across itineraries. Reuse a web booking
    // only if it represents the calendar dates and duration being requested.
    const matchesRequestedSchedule = (saved) => {
      if (!isWeb) return true;
      const start = data.requestedStartDate || data.startDate;
      const end = data.requestedEndDate || data.endDate;
      if ((saved.tripTime || saved.time) !== data.tripTime) return false;
      return String(saved.requestedStartDate || saved.startDate).slice(0, 10) === String(start).slice(0, 10) &&
        String(saved.requestedEndDate || saved.endDate).slice(0, 10) === String(end).slice(0, 10) &&
        (saved.tripDays == null || Number(saved.tripDays) === calculateTripDays(start, end));
    };

    // Duplicate booking prevention via Idempotency Key (Atomic & Transactional)
    const idempotencyKey = typeof data?.idempotencyKey === "string" ? data.idempotencyKey.trim().slice(0, 128) : null;
    if (idempotencyKey) {
      try {
        const existingDocs = await db.collection("bookings")
          .where("userId", "==", uid)
          .where("idempotencyKey", "==", idempotencyKey)
          .limit(5)
          .get();

        if (!existingDocs.empty) {
          // Find any existing booking that is still active (not cancelled, completed, etc.)
          const activeDoc = existingDocs.docs.find((d) => {
            const st = d.data()?.status || "pending";
            return !TERMINAL_BOOKING_STATUSES.includes(st) && matchesRequestedSchedule(d.data());
          });

          if (activeDoc) {
            const bData = activeDoc.data();
            console.log("SAFE DIAGNOSTIC LOG — Duplicate active booking prevented, returning existing booking:", activeDoc.id);
            return {
              bookingId: activeDoc.id,
              id: activeDoc.id,
              status: bData.status || "pending",
              totalAmount: bData.totalAmount || bData.totalFare,
              advanceAmount: bData.advanceAmount,
              actualDistanceKm: bData.actualDistanceKm,
              billableDistanceKm: bData.billableDistanceKm,
              routeLegs: bData.routeLegs || bData.legs,
              legs: bData.legs || bData.routeLegs,
              orderedItinerary: bData.orderedItinerary,
              createdAt: bData.createdAt?.toDate ? bData.createdAt.toDate().toISOString() : new Date().toISOString(),
              isDuplicatePrevented: true,
            };
          } else {
            console.log("SAFE DIAGNOSTIC LOG — Existing bookings with idempotencyKey are terminal (cancelled/completed). Proceeding with new booking creation.");
          }
        }
      } catch (err) {
        console.warn("SAFE DIAGNOSTIC LOG — Idempotency pre-check notice:", err.message);
      }
    }
    const vehicleType = data?.vehicleType || "Sedan";
    const startLocation = data?.startLocation || data?.pickupLocation || "Bangalore";
    const majorDestinations = Array.isArray(data?.majorDestinations) ? data.majorDestinations : [];
    const rawStops = Array.isArray(data?.detailedDestinations) ? data.detailedDestinations : [];
    const requestedStartDate = data?.requestedStartDate || data?.startDate || new Date().toISOString();
    const requestedEndDate = data?.requestedEndDate || data?.endDate || new Date().toISOString();

    // 1. Authoritative Backend Custom Stop Route Corridor Validation
    const primaryRouteWaypoints = [startLocation, ...majorDestinations];
    for (const stopName of rawStops) {
      if (typeof stopName === "string" && stopName.trim()) {
        const check = validateCustomStopAgainstRoute(stopName, primaryRouteWaypoints);
        if (!check.isValid) {
          safeStructuredLog("CUSTOM_STOP_REJECTED", `corr_bk_${uid}_${Date.now()}`, {
            stop: stopName,
            route: primaryRouteWaypoints,
            reason: check.reason,
          });
          throw new HttpsError(
            "invalid-argument",
            check.reason || `Stop "${stopName}" is too far from your selected route. Please choose a nearby stop or a location along your trip.`
          );
        }
      }
    }

    // Authoritatively calculate pricing ledger from server rules
    const fare = await computeBackendTripFare({
      vehicleId: data?.vehicleId,
      vehicleType: data?.vehicleType,
      vehicleName: data?.vehicleName,
      origin: startLocation,
      pickupLocation: startLocation,
      destination: data?.destination,
      destinations: majorDestinations,
      majorDestinations: majorDestinations,
      detailedDestinations: rawStops,
      secondaryStops: rawStops,
      orderedItinerary: data?.orderedItinerary,
      tripType: data?.tripType || "round-trip",
      destinationDistanceKm: data?.destinationDistanceKm || data?.distanceKm,
      stopsDistanceKm: data?.stopsDistanceKm,
      routeDistanceKm: data?.routeDistanceKm,
      startDate: requestedStartDate,
      endDate: requestedEndDate,
      advancePercent: data?.advancePercent,
    });

    const finalTotal = fare.totalEstimate;
    const finalAdvance = fare.advanceAmount;

    const newBooking = {
      userId: uid,
      vehicleType,
      startLocation,
      pickupLocation: startLocation,
      origin: startLocation,
      majorDestinations,
      detailedDestinations: Array.isArray(data?.detailedDestinations) ? data.detailedDestinations : [],
      secondaryStops: Array.isArray(data?.detailedDestinations) ? data.detailedDestinations : [],
      orderedItinerary: fare.orderedItinerary || [],
      routeLegs: fare.legs || [],
      legs: fare.legs || [],
      requestedStartDate,
      requestedEndDate,
      startDate: requestedStartDate,
      endDate: requestedEndDate,
      status: "pending",
      tripDays: fare.tripDays,
      ...(isWeb ? {
        bookingChannel: "Website",
        totalEstimate: finalTotal,
        amountPaid: 0,
        paymentStatus: "pending",
      } : {}),
      totalAmount: finalTotal,
      estimatedFare: finalTotal,
      totalFare: finalTotal,
      advancePercent: fare.advancePercent,
      advanceAmount: finalAdvance,
      balanceDue: fare.balanceDue,
      remainingBalance: fare.balanceDue,
      baseFare: fare.baseFare,
      baseVehicleFare: fare.baseFare,
      driverAllowance: fare.driverAllowance,
      totalAllowance: fare.driverAllowance,
      platformFee: fare.platformFee,
      taxableAmount: fare.taxableAmount,
      subtotal: fare.subtotal,
      gstRate: fare.gstRate,
      gstAmount: fare.gst,
      gst: fare.gst,
      taxes: fare.gst,
      discounts: 0,
      actualDistanceKm: fare.actualDistanceKm,
      routeDistanceKm: fare.routeDistanceKm,
      minimumBillableKm: fare.minimumBillableKm,
      billableDistanceKm: fare.billableDistanceKm,
      kmIncluded: fare.kmIncluded,
      ratePerKm: fare.vehicleRatePerKm,
      pricePerKm: fare.pricePerKm,
      dailyAllowance: fare.dailyAllowance,
      minKmPerDay: fare.minKmPerDay,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (data?.vehicleId) newBooking.vehicleId = data.vehicleId;
    if (data?.selectedVehicleId) newBooking.selectedVehicleId = data.selectedVehicleId;
    if (data?.vehicleName) newBooking.vehicleName = data.vehicleName;
    if (data?.category) newBooking.category = data.category;
    if (idempotencyKey) newBooking.idempotencyKey = idempotencyKey;

    // Departure date and time fields (authoritative booking schedule)
    if (data?.departureDate) newBooking.departureDate = String(data.departureDate).trim();
    if (data?.departureTime) newBooking.departureTime = String(data.departureTime).trim();
    if (data?.travelDate) newBooking.travelDate = String(data.travelDate).trim();
    if (data?.tripTime) newBooking.tripTime = String(data.tripTime).trim();
    if (data?.time) newBooking.time = String(data.time).trim();

    // Strict Validation (Requirement 7 & 8): Verify every orderedItinerary item has valid numeric distanceKm
    if (!Array.isArray(newBooking.orderedItinerary) || newBooking.orderedItinerary.length === 0) {
      throw new HttpsError(
        "invalid-argument",
        "Booking validation failed: orderedItinerary must be a non-empty array."
      );
    }

    let calculatedSumDistanceKm = 0;
    for (let idx = 0; idx < newBooking.orderedItinerary.length; idx++) {
      const pt = newBooking.orderedItinerary[idx];
      if (
        pt === undefined ||
        pt === null ||
        typeof pt !== "object" ||
        pt.distanceKm === undefined ||
        pt.distanceKm === null ||
        typeof pt.distanceKm !== "number" ||
        !Number.isFinite(pt.distanceKm)
      ) {
        throw new HttpsError(
          "invalid-argument",
          `Booking validation failed: orderedItinerary[${idx}] (${pt?.name || "unknown"}) has an invalid or undefined distanceKm (${pt?.distanceKm}). All itinerary items must have valid numeric distanceKm.`
        );
      }
      calculatedSumDistanceKm += pt.distanceKm;
    }

    // Clean any undefined properties from newBooking to ensure valid Firestore document
    for (const key of Object.keys(newBooking)) {
      if (newBooking[key] === undefined) {
        delete newBooking[key];
      }
    }

    // Comprehensive structured log before Firestore write
    console.log("=== CREATE BOOKING FIRESTORE WRITE AUDIT ===");
    console.log("totalDistanceKm:", newBooking.routeDistanceKm);
    console.log("sumOfItineraryDistances:", Math.round(calculatedSumDistanceKm));
    console.log("orderedItinerary:", JSON.stringify(newBooking.orderedItinerary, null, 2));
    newBooking.orderedItinerary.forEach((pt, idx) => {
      console.log(`  [${idx}] ${pt.name} (${pt.type}): ${pt.distanceKm} km`);
    });
    console.log("============================================");

    const docRef = db.collection("bookings").doc();
    newBooking.bookingId = docRef.id;
    newBooking.id = docRef.id;

    let duplicateReturnBooking = null;

    if (idempotencyKey) {
      const lockRef = db.collection("idempotency_locks").doc(`${uid}_${idempotencyKey}`);
      await db.runTransaction(async (transaction) => {
        duplicateReturnBooking = null;
        const lockDoc = await transaction.get(lockRef);
        if (lockDoc.exists) {
          const lockData = lockDoc.data() || {};
          if (lockData.bookingId) {
            const existingDoc = await transaction.get(db.collection("bookings").doc(lockData.bookingId));
            if (existingDoc.exists) {
              const bData = existingDoc.data() || {};
              const bStatus = bData.status || "pending";
              if (!TERMINAL_BOOKING_STATUSES.includes(bStatus) && matchesRequestedSchedule(bData)) {
                // Active booking already created by concurrent request
                duplicateReturnBooking = {
                  bookingId: existingDoc.id,
                  id: existingDoc.id,
                  status: bStatus,
                  totalAmount: bData.totalAmount || bData.totalFare,
                  advanceAmount: bData.advanceAmount,
                  actualDistanceKm: bData.actualDistanceKm,
                  billableDistanceKm: bData.billableDistanceKm,
                  routeLegs: bData.routeLegs || bData.legs,
                  legs: bData.legs || bData.routeLegs,
                  orderedItinerary: bData.orderedItinerary,
                  createdAt: bData.createdAt?.toDate ? bData.createdAt.toDate().toISOString() : new Date().toISOString(),
                  isDuplicatePrevented: true,
                };
                return;
              }
            }
          }
        }

        // Set lock and create new booking atomically
        transaction.set(lockRef, {
          bookingId: docRef.id,
          userId: uid,
          idempotencyKey,
          status: "pending",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        transaction.set(docRef, newBooking);
      });
    } else {
      await docRef.set(newBooking);
    }

    if (duplicateReturnBooking) {
      console.log("SAFE DIAGNOSTIC LOG — Concurrency lock caught duplicate booking:", duplicateReturnBooking.bookingId);
      return duplicateReturnBooking;
    }

    // Dispatch booking created notification to user (BUG-017)
    await createServerNotification(uid, {
      bookingId: docRef.id,
      title: "Trip Reservation Created",
      message: `Your trip reservation #${docRef.id.slice(-6).toUpperCase()} to ${data.destination || (majorDestinations[0] || "Outstation")} is ready for secure checkout.`,
      type: "booking_created",
      actionUrl: `/checkout/${docRef.id}`,
    });

    return {
      bookingId: docRef.id,
      id: docRef.id,
      status: "pending",
      totalAmount: finalTotal,
      advanceAmount: finalAdvance,
      actualDistanceKm: fare.actualDistanceKm,
      billableDistanceKm: fare.billableDistanceKm,
      routeLegs: fare.legs,
      legs: fare.legs,
      orderedItinerary: fare.orderedItinerary,
      createdAt: new Date().toISOString(),
    };
  }
);

// Deploy this callable independently for the website.
exports.createBooking = bookingCallable(false);
exports.createWebBooking = bookingCallable(true);

// Helper for parsing trip start date & time on server in IST (+05:30)
function parseTripStartDateTimeServer(booking) {
  if (!booking) {
    throw new HttpsError("invalid-argument", "Missing booking data for departure date/time parsing.");
  }

  const rawDate =
    booking.departureDate ||
    booking.departureDateTime ||
    booking.startDateTime ||
    booking.travelDate ||
    booking.requestedStartDate ||
    booking.startDate ||
    booking.pickupDate ||
    booking.date;

  if (!rawDate) {
    throw new HttpsError("invalid-argument", "Missing departure date on booking.");
  }

  const rawTime =
    booking.departureTime ||
    booking.travelTime ||
    booking.tripTime ||
    booking.time ||
    booking.pickupTime;

  let year, month, day, hours, minutes;
  let hasExtractedTime = false;

  const istOffsetMs = (5 * 60 + 30) * 60 * 1000;

  // Case A: Date object or Firestore Timestamp
  const isBareDateOrTimestamp =
    (rawDate instanceof Date && !isNaN(rawDate.getTime())) ||
    (rawDate && typeof rawDate.toDate === "function") ||
    (rawDate && typeof rawDate.seconds === "number");

  if (isBareDateOrTimestamp) {
    if (!rawTime || typeof rawTime !== "string" || !rawTime.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Authoritative departure time field is required when departure date source is a bare Timestamp or Date object."
      );
    }
    let d;
    if (rawDate instanceof Date) {
      d = rawDate;
    } else if (typeof rawDate.toDate === "function") {
      d = rawDate.toDate();
    } else {
      d = new Date(rawDate.seconds * 1000);
    }
    if (!d || isNaN(d.getTime())) {
      throw new HttpsError("invalid-argument", "Invalid Date or Timestamp provided as departure date.");
    }
    const istDate = new Date(d.getTime() + istOffsetMs);
    year = istDate.getUTCFullYear();
    month = istDate.getUTCMonth() + 1;
    day = istDate.getUTCDate();
  } else if (typeof rawDate === "string") {
    const trimmed = rawDate.trim();
    // Check if it is a full datetime string with T or space
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/);
    if (isoMatch) {
      const tzPart = isoMatch[7];
      if (tzPart) {
        // Has explicit timezone (e.g. Z or +05:30)
        const d = new Date(trimmed);
        if (isNaN(d.getTime())) {
          throw new HttpsError("invalid-argument", `Invalid departure datetime: "${trimmed}".`);
        }
        const istDate = new Date(d.getTime() + istOffsetMs);
        year = istDate.getUTCFullYear();
        month = istDate.getUTCMonth() + 1;
        day = istDate.getUTCDate();
        hours = istDate.getUTCHours();
        minutes = istDate.getUTCMinutes();
      } else {
        // Timezone-less ISO string: treat as IST (+05:30)
        year = parseInt(isoMatch[1], 10);
        month = parseInt(isoMatch[2], 10);
        day = parseInt(isoMatch[3], 10);
        hours = parseInt(isoMatch[4], 10);
        minutes = parseInt(isoMatch[5], 10);
      }
      hasExtractedTime = true;
    } else {
      const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (dateOnlyMatch) {
        year = parseInt(dateOnlyMatch[1], 10);
        month = parseInt(dateOnlyMatch[2], 10);
        day = parseInt(dateOnlyMatch[3], 10);
      } else {
        throw new HttpsError("invalid-argument", `Invalid departure date format: "${trimmed}".`);
      }
    }
  } else {
    throw new HttpsError(
      "invalid-argument",
      `Unsupported departure date type: "${typeof rawDate}". Expected ISO date string, Date, or Timestamp.`
    );
  }

  // If a dedicated time field is provided, it takes precedence or provides the time
  if (rawTime && typeof rawTime === "string" && rawTime.trim()) {
    const timeMatch = rawTime.trim().match(/^(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?$/);
    if (!timeMatch) {
      throw new HttpsError("invalid-argument", `Unparseable trip departure time format: "${rawTime}".`);
    }
    let h = parseInt(timeMatch[1], 10);
    const m = parseInt(timeMatch[2], 10);
    const meridiem = timeMatch[3]?.toUpperCase();

    if (meridiem) {
      if (h < 1 || h > 12 || m < 0 || m > 59) {
        throw new HttpsError("invalid-argument", `Invalid 12-hour time: "${rawTime}".`);
      }
      if (meridiem === "PM" && h < 12) h += 12;
      if (meridiem === "AM" && h === 12) h = 0;
    } else {
      if (h < 0 || h > 23 || m < 0 || m > 59) {
        throw new HttpsError("invalid-argument", `Invalid 24-hour time: "${rawTime}".`);
      }
    }
    hours = h;
    minutes = m;
    hasExtractedTime = true;
  }

  if (!hasExtractedTime) {
    throw new HttpsError("invalid-argument", "Missing authoritative trip departure time.");
  }

  // Build departure point in IST (+05:30) independent of server timezone
  // Date.UTC gives milliseconds in UTC for year, month-1, day, hours, minutes.
  // Since the hours/minutes are in IST (+05:30), UTC time is IST - 5.5 hours.
  const departureUtcMillis = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - istOffsetMs;
  if (isNaN(departureUtcMillis)) {
    throw new HttpsError("invalid-argument", "Calculated departure date is invalid.");
  }

  const finalDepartureDate = new Date(departureUtcMillis);
  if (isNaN(finalDepartureDate.getTime())) {
    throw new HttpsError("invalid-argument", "Calculated departure date is invalid.");
  }

  return finalDepartureDate;
}
exports.parseTripStartDateTimeServer = parseTripStartDateTimeServer;

// ============================================================
// 3b. `cancelBooking`
// Authoritative Server-side Trip Cancellation & Refund Policy Engine
// ============================================================

exports.cancelBooking = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
    secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to cancel a booking."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const bookingId = reqData.bookingId || reqData.id || reqData.booking_id || reqData.orderId;

    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Booking ID is required for cancellation."
      );
    }

    const cleanBookingId = bookingId.trim();

    // 2. Fetch booking document from Firestore
    let bookingDocRef = db.collection("bookings").doc(cleanBookingId);
    let bookingSnap = await bookingDocRef.get();

    if (!bookingSnap.exists) {
      // Fallback query where bookingId == cleanBookingId
      const altQuery = await db.collection("bookings").where("bookingId", "==", cleanBookingId).limit(1).get();
      if (!altQuery.empty) {
        bookingDocRef = altQuery.docs[0].ref;
        bookingSnap = altQuery.docs[0];
      } else {
        throw new HttpsError("not-found", "Booking record not found.");
      }
    }

    const bookingData = bookingSnap.data() || {};

    // 3. Ownership / Authorization Check
    let isAdmin = false;
    try {
      const userDoc = await db.collection("users").doc(authUid).get();
      if (userDoc.exists && userDoc.data()?.isAdmin === true) {
        isAdmin = true;
      }
    } catch (_) {}

    if (bookingData.userId !== authUid && !isAdmin) {
      safeStructuredLog("CANCEL_BOOKING_UNAUTHORIZED", `corr_cncl_${cleanBookingId}_${Date.now()}`, {
        authUid,
        bookingOwnerId: bookingData.userId,
        bookingId: cleanBookingId,
      });
      throw new HttpsError(
        "permission-denied",
        "You do not have permission to cancel this booking."
      );
    }

    // 4. Validate booking lifecycle & status
    const currentStatus = (bookingData.status || "").toLowerCase();
    if (currentStatus === "cancelled") {
      throw new HttpsError(
        "failed-precondition",
        "This booking has already been cancelled."
      );
    }

    const nonCancellable = ["trip_started", "ongoing", "trip_completed", "completed", "reviewed"];
    if (nonCancellable.includes(currentStatus)) {
      throw new HttpsError(
        "failed-precondition",
        "This booking cannot be cancelled because the trip has already commenced or been completed."
      );
    }

    // 5. Server-side scheduled trip start date & time calculation
    const serverNow = new Date();
    const tripStart = parseTripStartDateTimeServer(bookingData);

    if (tripStart && tripStart.getTime() <= serverNow.getTime()) {
      throw new HttpsError(
        "failed-precondition",
        "The scheduled trip departure time has already passed. Online cancellation is no longer permitted."
      );
    }

    const hoursRemaining = tripStart
      ? (tripStart.getTime() - serverNow.getTime()) / (1000 * 60 * 60)
      : 999;

    // 6. Authoritative Refund Policy Bracket Selection
    let bracketId = "";
    let bracketTitle = "";
    let deductionRule = "";
    let deductionAmount = 0;

    const totalFare = Number(
      bookingData.totalAmount ||
      bookingData.totalFare ||
      bookingData.estimatedFare ||
      0
    );

    if (hoursRemaining >= 72) {
      bracketId = "72h_plus";
      bracketTitle = "72 hours or more before trip";
      deductionRule = "Full refund; ₹0 deducted";
      deductionAmount = 0;
    } else if (hoursRemaining >= 48) {
      bracketId = "48_72h";
      bracketTitle = "48 to less than 72 hours before trip";
      deductionRule = "₹200 flat deduction";
      deductionAmount = 200;
    } else if (hoursRemaining >= 24) {
      bracketId = "24_48h";
      bracketTitle = "24 to less than 48 hours before trip";
      deductionRule = "12.5% of total booking fare deducted";
      deductionAmount = Math.round(totalFare * 0.125);
    } else if (hoursRemaining >= 12) {
      bracketId = "12_24h";
      bracketTitle = "12 to less than 24 hours before trip";
      deductionRule = "18.75% of total booking fare deducted";
      deductionAmount = Math.round(totalFare * 0.1875);
    } else {
      bracketId = "under_12h";
      bracketTitle = "Less than 12 hours before trip";
      deductionRule = "25% of total booking fare deducted";
      deductionAmount = Math.round(totalFare * 0.25);
    }

    // 7. Payment ledger reconciliation
    let collectedAmount = 0;
    let paymentDocData = null;

    try {
      const paymentSnap = await db.collection("payments").doc(cleanBookingId).get();
      if (paymentSnap.exists) {
        paymentDocData = paymentSnap.data();
        if ((paymentDocData.status || "").toLowerCase() === "completed") {
          collectedAmount = Number(paymentDocData.amount || 0);
        }
      }
    } catch (_) {}

    if (collectedAmount === 0) {
      if ((bookingData.paymentStatus || "").toLowerCase() === "completed" || bookingData.status === "confirmed") {
        collectedAmount = Number(bookingData.amountPaid || bookingData.advanceAmount || bookingData.advanceFare || 0);
      }
    }

    // Cap refund: cannot exceed collected amount, and cannot result in customer owing negative balance
    const rawRefund = collectedAmount - deductionAmount;
    const finalRefundableAmount = Math.max(0, Math.min(collectedAmount, rawRefund));

    // 8. Sanitize cancellation reason & details
    const reason = String(reqData.reason || reqData.cancellationReason || "").trim().slice(0, 150) || "Change in travel plans";
    const details = String(reqData.additionalDetails || reqData.details || "").trim().slice(0, 500);

    // 9. Process payment gateway refund (Razorpay) if applicable
    let refundStatus = finalRefundableAmount > 0 ? "processing" : "not_applicable";
    let gatewayRefundId = null;
    let gatewayRefundNote = "";

    const paymentId = paymentDocData?.razorpayPaymentId || bookingData.paymentId || bookingData.razorpayPaymentId;

    if (finalRefundableAmount > 0 && paymentId) {
      try {
        const { keyId, keySecret } = getRazorpayConfig();
        if (keyId && keySecret) {
          const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
          const refundResponse = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Basic ${authHeader}`,
            },
            body: JSON.stringify({
              amount: Math.round(finalRefundableAmount * 100),
              notes: {
                bookingId: cleanBookingId,
                cancellationReason: reason,
              },
            }),
          });

          if (refundResponse.ok) {
            const refundResJson = await refundResponse.json();
            gatewayRefundId = refundResJson.id;
            refundStatus = "completed";
            gatewayRefundNote = "Automated gateway refund issued successfully";
          } else {
            const errJson = await refundResponse.json().catch(() => null);
            console.warn("SAFE DIAGNOSTIC LOG — Razorpay refund API notice:", errJson);
            refundStatus = "pending_manual_review";
            gatewayRefundNote = errJson?.error?.description || "Queued for settlement";
          }
        } else {
          refundStatus = "pending_manual_review";
          gatewayRefundNote = "Gateway credentials pending";
        }
      } catch (err) {
        console.warn("SAFE DIAGNOSTIC LOG — Razorpay refund exception:", err.message);
        refundStatus = "pending_manual_review";
        gatewayRefundNote = err.message;
      }
    }

    // 10. Update booking in Firestore
    const cancellationAudit = {
      hoursBeforeTrip: Math.round(hoursRemaining * 10) / 10,
      bracketId,
      bracketTitle,
      deductionRule,
      totalFare,
      amountPaid: collectedAmount,
      deductionAmount,
      refundableAmount: finalRefundableAmount,
      currency: "INR",
      calculatedAt: serverNow.toISOString(),
      gatewayRefundId: gatewayRefundId || null,
      gatewayRefundNote: gatewayRefundNote || null,
    };

    const updatePayload = {
      id: cleanBookingId,
      bookingId: cleanBookingId,
      status: "cancelled",
      bookingStatus: "cancelled",
      isCancelled: true,
      cancelled: true,
      previousStatus: currentStatus,
      cancelledAt: FieldValue.serverTimestamp(),
      cancelledBy: authUid,
      reason: reason,
      cancellationReason: reason,
      cancellationDetails: details,
      cancellationPolicy: cancellationAudit,
      deductionReason: `${bracketTitle}: ${deductionRule}`,
      deductionAmount,
      refund: finalRefundableAmount,
      refundAmount: finalRefundableAmount,
      refundStatus,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (gatewayRefundId) {
      updatePayload.refundId = gatewayRefundId;
      updatePayload.refundedAt = FieldValue.serverTimestamp();
    }

    await bookingDocRef.update(updatePayload);

    // Also update payments document if exists
    if (paymentDocData) {
      try {
        await db.collection("payments").doc(cleanBookingId).set({
          status: "cancelled",
          bookingStatus: "cancelled",
          isCancelled: true,
          refundStatus,
          refund: finalRefundableAmount,
          refundAmount: finalRefundableAmount,
          deductionAmount,
          gatewayRefundId: gatewayRefundId || null,
          updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
      } catch (_) {}
    }

    safeStructuredLog("BOOKING_CANCELLED", `corr_cncl_${cleanBookingId}_${Date.now()}`, {
      bookingId: cleanBookingId,
      userId: authUid,
      reason,
      hoursRemaining,
      totalFare,
      collectedAmount,
      deductionAmount,
      finalRefundableAmount,
      refundStatus,
    });

    // Dispatch cancellation notification (BUG-017)
    await createServerNotification(bookingData.userId || authUid, {
      bookingId: cleanBookingId,
      title: "Booking Cancelled",
      message: finalRefundableAmount > 0
        ? `Booking #${cleanBookingId.slice(-6).toUpperCase()} was cancelled. Refund of ₹${finalRefundableAmount.toLocaleString("en-IN")} is being processed.`
        : `Booking #${cleanBookingId.slice(-6).toUpperCase()} was cancelled.`,
      type: "booking_cancelled",
      actionUrl: `/bookings/${cleanBookingId}`,
    });

    return {
      success: true,
      bookingId: cleanBookingId,
      id: cleanBookingId,
      status: "cancelled",
      refundAmount: finalRefundableAmount,
      refund: finalRefundableAmount,
      deductionAmount,
      deductionReason: `${bracketTitle}: ${deductionRule}`,
      reason: `${bracketTitle}: ${deductionRule}`,
      cancellationReason: reason,
      refundStatus,
      cancellationBracket: bracketTitle,
      message: "Booking cancelled successfully.",
    };
  }
);



// ============================================================
// 3c. `webcancelbooking`
// Dedicated Authoritative Web Booking Cancellation & Refund Policy Engine
// Strictly preserves the mobile app's business logic, rules & security,
// while isolating the website's cancellation flow.
// ============================================================

exports.webcancelbooking = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
    secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to cancel a booking."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const bookingId = reqData.bookingId || reqData.id || reqData.booking_id || reqData.orderId;

    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Booking ID is required for cancellation."
      );
    }

    const cleanBookingId = bookingId.trim();

    try {
      // 2. Fetch booking document from Firestore
      let bookingDocRef = db.collection("bookings").doc(cleanBookingId);
      let bookingSnap = await bookingDocRef.get();

      if (!bookingSnap.exists) {
        // Fallback query where bookingId == cleanBookingId or id == cleanBookingId
        let altQuery = await db.collection("bookings").where("bookingId", "==", cleanBookingId).limit(1).get();
        if (altQuery.empty) {
          altQuery = await db.collection("bookings").where("id", "==", cleanBookingId).limit(1).get();
        }
        if (!altQuery.empty) {
          bookingDocRef = altQuery.docs[0].ref;
          bookingSnap = altQuery.docs[0];
        } else {
          throw new HttpsError("not-found", "Booking record not found.");
        }
      }

      const bookingData = bookingSnap.data() || {};

      // 3. Ownership / Authorization Check
      let isAdmin = false;
      try {
        const userDoc = await db.collection("users").doc(authUid).get();
        if (userDoc.exists && userDoc.data()?.isAdmin === true) {
          isAdmin = true;
        }
      } catch (_) {}

      const isOwner =
        bookingData.userId === authUid ||
        bookingData.uid === authUid ||
        bookingData.customerId === authUid;

      if (!isOwner && !isAdmin) {
        safeStructuredLog("WEB_CANCEL_BOOKING_UNAUTHORIZED", `corr_webcncl_${cleanBookingId}_${Date.now()}`, {
          authUid,
          bookingOwnerId: bookingData.userId,
          bookingId: cleanBookingId,
        });
        throw new HttpsError(
          "permission-denied",
          "You do not have permission to cancel this booking."
        );
      }

    // 4. Validate booking lifecycle & status
    const currentStatus = (bookingData.status || "").toLowerCase();
    if (currentStatus === "cancelled") {
      throw new HttpsError(
        "failed-precondition",
        "This booking has already been cancelled."
      );
    }

    const nonCancellable = ["trip_started", "ongoing", "trip_completed", "completed", "reviewed"];
    if (nonCancellable.includes(currentStatus)) {
      throw new HttpsError(
        "failed-precondition",
        "This booking cannot be cancelled because the trip has already commenced or been completed."
      );
    }

    // 5. Server-side scheduled trip start date & time calculation
    const serverNow = new Date();
    const tripStart = parseTripStartDateTimeServer(bookingData);

    if (tripStart && tripStart.getTime() <= serverNow.getTime()) {
      throw new HttpsError(
        "failed-precondition",
        "The scheduled trip departure time has already passed. Online cancellation is no longer permitted."
      );
    }

    const hoursRemaining = tripStart
      ? (tripStart.getTime() - serverNow.getTime()) / (1000 * 60 * 60)
      : 999;

    // 6. Authoritative Refund Policy Bracket Selection
    let bracketId = "";
    let bracketTitle = "";
    let deductionRule = "";
    let deductionAmount = 0;

    const totalFare = Number(
      bookingData.totalAmount ||
      bookingData.totalFare ||
      bookingData.estimatedFare ||
      0
    );

    if (hoursRemaining >= 72) {
      bracketId = "72h_plus";
      bracketTitle = "72 hours or more before trip";
      deductionRule = "Full refund; ₹0 deducted";
      deductionAmount = 0;
    } else if (hoursRemaining >= 48) {
      bracketId = "48_72h";
      bracketTitle = "48 to less than 72 hours before trip";
      deductionRule = "₹200 flat deduction";
      deductionAmount = 200;
    } else if (hoursRemaining >= 24) {
      bracketId = "24_48h";
      bracketTitle = "24 to less than 48 hours before trip";
      deductionRule = "12.5% of total booking fare deducted";
      deductionAmount = Math.round(totalFare * 0.125);
    } else if (hoursRemaining >= 12) {
      bracketId = "12_24h";
      bracketTitle = "12 to less than 24 hours before trip";
      deductionRule = "18.75% of total booking fare deducted";
      deductionAmount = Math.round(totalFare * 0.1875);
    } else {
      bracketId = "under_12h";
      bracketTitle = "Less than 12 hours before trip";
      deductionRule = "25% of total booking fare deducted";
      deductionAmount = Math.round(totalFare * 0.25);
    }

    // 7. Payment ledger reconciliation
    let collectedAmount = 0;
    let paymentDocData = null;

    try {
      const paymentSnap = await db.collection("payments").doc(cleanBookingId).get();
      if (paymentSnap.exists) {
        paymentDocData = paymentSnap.data();
        if ((paymentDocData.status || "").toLowerCase() === "completed") {
          collectedAmount = Number(paymentDocData.amount || 0);
        }
      }
    } catch (_) {}

    if (collectedAmount === 0) {
      if ((bookingData.paymentStatus || "").toLowerCase() === "completed" || bookingData.status === "confirmed") {
        collectedAmount = Number(bookingData.amountPaid || bookingData.advanceAmount || bookingData.advanceFare || 0);
      }
    }

    // Cap refund: cannot exceed collected amount, and cannot result in customer owing negative balance
    const rawRefund = collectedAmount - deductionAmount;
    const finalRefundableAmount = Math.max(0, Math.min(collectedAmount, rawRefund));

    // 8. Sanitize cancellation reason & details
    const reason = String(reqData.reason || reqData.cancellationReason || "").trim().slice(0, 150) || "Change in travel plans";
    const details = String(reqData.cancellationDetails || reqData.additionalDetails || reqData.details || "").trim().slice(0, 500);

    // 9. Process payment gateway refund (Razorpay) if applicable
    let refundStatus = finalRefundableAmount > 0 ? "processing" : "not_applicable";
    let gatewayRefundId = null;
    let gatewayRefundNote = "";

    const paymentId = paymentDocData?.razorpayPaymentId || bookingData.paymentId || bookingData.razorpayPaymentId;

    if (finalRefundableAmount > 0 && paymentId) {
      try {
        const { keyId, keySecret } = getRazorpayConfig();
        if (keyId && keySecret) {
          const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
          const refundResponse = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Basic ${authHeader}`,
            },
            body: JSON.stringify({
              amount: Math.round(finalRefundableAmount * 100),
              notes: {
                bookingId: cleanBookingId,
                cancellationReason: reason,
                source: "web",
              },
            }),
          });

          if (refundResponse.ok) {
            const refundResJson = await refundResponse.json();
            gatewayRefundId = refundResJson.id;
            refundStatus = "completed";
            gatewayRefundNote = "Automated gateway refund issued successfully";
          } else {
            const errJson = await refundResponse.json().catch(() => null);
            console.warn("SAFE DIAGNOSTIC LOG — Razorpay refund API notice (web):", errJson);
            refundStatus = "pending_manual_review";
            gatewayRefundNote = errJson?.error?.description || "Queued for settlement";
          }
        } else {
          refundStatus = "pending_manual_review";
          gatewayRefundNote = "Gateway credentials pending";
        }
      } catch (err) {
        console.warn("SAFE DIAGNOSTIC LOG — Razorpay refund exception (web):", err.message);
        refundStatus = "pending_manual_review";
        gatewayRefundNote = err.message;
      }
    }

    // 10. Update booking in Firestore
    const cancellationAudit = {
      hoursBeforeTrip: Math.round(hoursRemaining * 10) / 10,
      bracketId,
      bracketTitle,
      deductionRule,
      totalFare,
      amountPaid: collectedAmount,
      deductionAmount,
      refundableAmount: finalRefundableAmount,
      currency: "INR",
      calculatedAt: serverNow.toISOString(),
      gatewayRefundId: gatewayRefundId || null,
      gatewayRefundNote: gatewayRefundNote || null,
      platform: "web",
    };

    const updatePayload = {
      id: cleanBookingId,
      bookingId: cleanBookingId,
      status: "cancelled",
      bookingStatus: "cancelled",
      isCancelled: true,
      cancelled: true,
      previousStatus: currentStatus,
      cancelledAt: FieldValue.serverTimestamp(),
      cancelledBy: authUid,
      reason: reason,
      cancellationReason: reason,
      cancellationDetails: details,
      cancellationPolicy: cancellationAudit,
      deductionReason: `${bracketTitle}: ${deductionRule}`,
      deductionAmount,
      refund: finalRefundableAmount,
      refundAmount: finalRefundableAmount,
      refundStatus,
      updatedAt: FieldValue.serverTimestamp(),
      cancelledVia: "web",
      channel: "web",
    };

    if (gatewayRefundId) {
      updatePayload.refundId = gatewayRefundId;
      updatePayload.refundedAt = FieldValue.serverTimestamp();
    }

    await bookingDocRef.update(updatePayload);

    // Also update payments document if exists
    if (paymentDocData) {
      try {
        await db.collection("payments").doc(cleanBookingId).set({
          status: "cancelled",
          bookingStatus: "cancelled",
          isCancelled: true,
          refundStatus,
          refund: finalRefundableAmount,
          refundAmount: finalRefundableAmount,
          deductionAmount,
          gatewayRefundId: gatewayRefundId || null,
          updatedAt: FieldValue.serverTimestamp(),
          cancelledVia: "web",
        }, { merge: true });
      } catch (_) {}
    }

    safeStructuredLog("WEB_BOOKING_CANCELLED", `corr_webcncl_${cleanBookingId}_${Date.now()}`, {
      bookingId: cleanBookingId,
      userId: authUid,
      reason,
      hoursRemaining,
      totalFare,
      collectedAmount,
      deductionAmount,
      finalRefundableAmount,
      refundStatus,
      channel: "web",
    });

    // Dispatch cancellation notification (BUG-017)
    await createServerNotification(bookingData.userId || authUid, {
      bookingId: cleanBookingId,
      title: "Booking Cancelled",
      message: finalRefundableAmount > 0
        ? `Booking #${cleanBookingId.slice(-6).toUpperCase()} was cancelled. Refund of ₹${finalRefundableAmount.toLocaleString("en-IN")} is being processed.`
        : `Booking #${cleanBookingId.slice(-6).toUpperCase()} was cancelled.`,
      type: "booking_cancelled",
      actionUrl: `/bookings/${cleanBookingId}`,
    });

    return {
      success: true,
      bookingId: cleanBookingId,
      id: cleanBookingId,
      status: "cancelled",
      refundAmount: finalRefundableAmount,
      refund: finalRefundableAmount,
      deductionAmount,
      deductionReason: `${bracketTitle}: ${deductionRule}`,
      reason: `${bracketTitle}: ${deductionRule}`,
      cancellationReason: reason,
      cancellationDetails: details,
      refundStatus,
      cancellationBracket: bracketTitle,
      channel: "web",
      message: "Booking cancelled successfully.",
    };
  } catch (err) {
    if (err instanceof HttpsError) {
      throw err;
    }
    safeStructuredLog("WEB_CANCEL_BOOKING_UNEXPECTED_ERROR", `err_webcncl_${cleanBookingId || Date.now()}`, {
      errorMessage: err.message,
      stack: err.stack,
    });
    throw new HttpsError(
      "internal",
      err.message || "Failed to process cancellation request on server."
    );
  }
}
);

// ============================================================
// 3d. `requestBookingCancellation`
// Customer-facing Cancellation Request Submission (Admin Review Workflow)
// Stores request in Firestore against EXISTING booking document.
// ============================================================

exports.requestBookingCancellation = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to submit a cancellation request."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const bookingId = reqData.bookingId || reqData.id || reqData.booking_id || reqData.orderId;

    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Booking ID is required to request cancellation."
      );
    }

    const cleanBookingId = bookingId.trim();

    // 2. Mandatory cancellation reason validation
    const reason = String(reqData.reason || reqData.cancellationReason || "").trim().slice(0, 250);
    if (!reason || reason.length < 5) {
      throw new HttpsError(
        "invalid-argument",
        "Please provide a valid cancellation reason (minimum 5 characters)."
      );
    }

    const details = String(
      reqData.additionalDetails || reqData.details || reqData.cancellationDetails || ""
    ).trim().slice(0, 500);

    // 3. Fetch booking document from Firestore
    let bookingDocRef = db.collection("bookings").doc(cleanBookingId);
    let bookingSnap = await bookingDocRef.get();

    if (!bookingSnap.exists) {
      let altQuery = await db.collection("bookings").where("bookingId", "==", cleanBookingId).limit(1).get();
      if (altQuery.empty) {
        altQuery = await db.collection("bookings").where("id", "==", cleanBookingId).limit(1).get();
      }
      if (!altQuery.empty) {
        bookingDocRef = altQuery.docs[0].ref;
        bookingSnap = altQuery.docs[0];
      } else {
        throw new HttpsError("not-found", "Booking record not found.");
      }
    }

    const bookingData = bookingSnap.data() || {};

    // 4. Ownership verification
    let isAdmin = request.auth.token?.admin === true || request.auth.token?.role === "admin";
    if (!isAdmin) {
      try {
        const userDoc = await db.collection("users").doc(authUid).get();
        if (userDoc.exists && (userDoc.data()?.isAdmin === true || userDoc.data()?.role === "admin")) {
          isAdmin = true;
        }
      } catch (_) {}
    }

    const isOwner =
      bookingData.userId === authUid ||
      bookingData.uid === authUid ||
      bookingData.customerId === authUid;

    if (!isOwner && !isAdmin) {
      safeStructuredLog("REQUEST_CANCEL_BOOKING_UNAUTHORIZED", `corr_reqcncl_${cleanBookingId}_${Date.now()}`, {
        authUid,
        bookingOwnerId: bookingData.userId,
        bookingId: cleanBookingId,
      });
      throw new HttpsError(
        "permission-denied",
        "You do not have permission to request cancellation for this booking."
      );
    }

    // 5. Validate status & lifecycle
    const currentStatus = (bookingData.status || "").toLowerCase();
    if (currentStatus === "cancelled") {
      throw new HttpsError(
        "failed-precondition",
        "This booking has already been cancelled."
      );
    }

    if (currentStatus === "cancellation_requested" || bookingData.cancellation?.status === "pending") {
      throw new HttpsError(
        "failed-precondition",
        "A cancellation request is already pending review for this booking."
      );
    }

    const nonCancellable = ["trip_started", "ongoing", "trip_completed", "completed", "reviewed"];
    if (nonCancellable.includes(currentStatus)) {
      throw new HttpsError(
        "failed-precondition",
        "This booking cannot be cancelled because the trip has already commenced or been completed."
      );
    }

    // 6. Check scheduled departure & calculate preliminary policy bracket
    const serverNow = new Date();
    const tripStart = parseTripStartDateTimeServer(bookingData);
    if (tripStart && tripStart.getTime() <= serverNow.getTime()) {
      throw new HttpsError(
        "failed-precondition",
        "The scheduled trip departure time has already passed. Online cancellation is no longer permitted."
      );
    }

    const hoursRemaining = tripStart
      ? (tripStart.getTime() - serverNow.getTime()) / (1000 * 60 * 60)
      : 999;

    const totalFare = Number(
      bookingData.totalAmount ||
      bookingData.totalFare ||
      bookingData.estimatedFare ||
      0
    );

    let bracketId = "72h_plus";
    let deductionAmount = 0;
    if (hoursRemaining >= 72) {
      bracketId = "72h_plus";
      deductionAmount = 0;
    } else if (hoursRemaining >= 48) {
      bracketId = "48_72h";
      deductionAmount = 200;
    } else if (hoursRemaining >= 24) {
      bracketId = "24_48h";
      deductionAmount = Math.round(totalFare * 0.125);
    } else if (hoursRemaining >= 12) {
      bracketId = "12_24h";
      deductionAmount = Math.round(totalFare * 0.1875);
    } else {
      bracketId = "under_12h";
      deductionAmount = Math.round(totalFare * 0.25);
    }

    let collectedAmount = Number(
      bookingData.amountPaid ??
      bookingData.advanceAmount ??
      bookingData.advanceFare ??
      bookingData.advancePaymentAmount ??
      bookingData.paidAmount ??
      0
    );
    if (collectedAmount === 0 && (bookingData.paymentStatus === "completed" || bookingData.paymentStatus === "paid" || bookingData.status === "confirmed")) {
      collectedAmount = totalFare;
    }

    const calculatedRefundAmount = Math.max(0, Math.min(collectedAmount, collectedAmount - deductionAmount));

    // 7. Store cancellation request against EXISTING booking document
    const previousStatus = bookingData.status || "confirmed";
    const updatePayload = {
      status: "cancellation_requested",
      bookingStatus: "cancellation_requested",
      previousStatus: previousStatus,
      cancellation: {
        status: "pending",
        reason: reason,
        details: details,
        requestedAt: FieldValue.serverTimestamp(),
        requestedBy: authUid,
        reviewedAt: null,
        reviewedBy: null,
        adminRemarks: null,
      },
      reason: reason, // Top-level compatibility for external Admin Panel
      cancellationReason: reason,
      cancellationDescription: details,
      cancellationDetails: details,
      cancellationRequestedAt: FieldValue.serverTimestamp(),
      departureDateTime: tripStart ? tripStart.toISOString() : null,
      totalFare: totalFare,
      totalAmountPaid: collectedAmount,
      cancellationDeduction: deductionAmount,
      calculatedRefundAmount: calculatedRefundAmount,
      cancellationPolicyBracket: bracketId,
      cancellationStatus: "pending",
      refundStatus: "pending",
      updatedAt: FieldValue.serverTimestamp(),
    };

    await bookingDocRef.update(updatePayload);

    safeStructuredLog("BOOKING_CANCELLATION_REQUESTED", `corr_reqcncl_${cleanBookingId}_${Date.now()}`, {
      bookingId: cleanBookingId,
      userId: authUid,
      reason,
      details,
      previousStatus,
    });

    // 8. Dispatch notification to customer
    await createServerNotification(bookingData.userId || authUid, {
      bookingId: cleanBookingId,
      title: "Cancellation Request Submitted",
      message: "Your cancellation request has been submitted successfully. Our team will review your request.",
      type: "cancellation_requested",
      actionUrl: `/bookings/${cleanBookingId}`,
    });

    return {
      success: true,
      bookingId: cleanBookingId,
      status: "cancellation_requested",
      message: "Your cancellation request has been submitted successfully. Our team will review your request.",
      cancellation: {
        status: "pending",
        reason: reason,
        requestedBy: authUid,
      },
    };
  }
);

exports.requestCancellation = exports.requestBookingCancellation;

// ============================================================
// 3e. `approveBookingCancellation`
// Admin-only: Approves a pending cancellation request.
// Sets status: "cancelled", executes Razorpay refund & updates ledger.
// ============================================================

exports.approveBookingCancellation = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
    secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in as an admin to approve cancellations."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const bookingId = reqData.bookingId || reqData.id;

    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Booking ID is required."
      );
    }

    const cleanBookingId = bookingId.trim();

    // 2. Authoritative Admin Verification: Custom Claims ONLY
    const isAdmin = request.auth.token?.admin === true || request.auth.token?.role === "admin";
    if (!isAdmin) {
      safeStructuredLog("UNAUTHORIZED_ADMIN_ACTION_BLOCKED", `corr_unauth_apprv_${authUid}_${Date.now()}`, {
        authUid,
        action: "approveBookingCancellation",
        bookingId: cleanBookingId,
      });
      throw new HttpsError(
        "permission-denied",
        "PERMISSION_DENIED: Authoritative administrator custom claims ('admin': true or 'role': 'admin') required."
      );
    }

    // 3. Fetch booking document
    let bookingDocRef = db.collection("bookings").doc(cleanBookingId);
    let bookingSnap = await bookingDocRef.get();

    if (!bookingSnap.exists) {
      let altQuery = await db.collection("bookings").where("bookingId", "==", cleanBookingId).limit(1).get();
      if (altQuery.empty) {
        altQuery = await db.collection("bookings").where("id", "==", cleanBookingId).limit(1).get();
      }
      if (!altQuery.empty) {
        bookingDocRef = altQuery.docs[0].ref;
        bookingSnap = altQuery.docs[0];
      } else {
        throw new HttpsError("not-found", "Booking record not found.");
      }
    }

    const bookingData = bookingSnap.data() || {};

    // IDEMPOTENCY & STATUS ENFORCEMENT
    if (bookingData.status === "cancelled" || bookingData.cancellation?.status === "approved") {
      throw new HttpsError("failed-precondition", "This booking is already cancelled and approved.");
    }

    if (bookingData.cancellation?.status !== "pending" && bookingData.status !== "cancellation_requested") {
      throw new HttpsError(
        "failed-precondition",
        "Cannot approve: this booking does not have an active pending cancellation request."
      );
    }

    if (bookingData.refundStatus === "completed" || bookingData.refundId) {
      throw new HttpsError("already-exists", "A refund has already been recorded for this booking.");
    }

    // 4. Calculate Authoritative Refund Policy & Bracket
    // Step 1: Trip departure date/time validation (Strict: throw if missing/unparseable, never default to 999)
    const tripStart = parseTripStartDateTimeServer(bookingData);
    if (!tripStart || isNaN(tripStart.getTime())) {
      throw new HttpsError(
        "invalid-argument",
        "Cannot determine authoritative departure date/time for this booking."
      );
    }

    // Step 2: Authoritative cancellation request timestamp (Strict: require valid timestamp, never fall back to now)
    const rawReqTime = bookingData.cancellation?.requestedAt;
    if (!rawReqTime) {
      throw new HttpsError(
        "failed-precondition",
        "Missing authoritative cancellation request timestamp (cancellation.requestedAt)."
      );
    }

    let reqDate = null;
    if (rawReqTime instanceof Date && !isNaN(rawReqTime.getTime())) {
      reqDate = rawReqTime;
    } else if (rawReqTime && typeof rawReqTime.toDate === "function") {
      reqDate = rawReqTime.toDate();
    } else if (typeof rawReqTime === "string" || typeof rawReqTime === "number") {
      const parsed = new Date(rawReqTime);
      if (!isNaN(parsed.getTime())) {
        reqDate = parsed;
      }
    } else if (rawReqTime && typeof rawReqTime.seconds === "number") {
      reqDate = new Date(rawReqTime.seconds * 1000);
    }

    if (!reqDate || isNaN(reqDate.getTime())) {
      throw new HttpsError(
        "failed-precondition",
        "Authoritative cancellation request timestamp (cancellation.requestedAt) is invalid."
      );
    }

    const hoursRemaining = (tripStart.getTime() - reqDate.getTime()) / (1000 * 60 * 60);

    let bracketId = "72h_plus";
    let bracketTitle = "72+ Hours – Full Refund";
    let deductionRule = "0% deduction (Full Refund)";
    let deductionAmount = 0;

    const totalFare = Number(
      bookingData.totalAmount ||
      bookingData.totalFare ||
      bookingData.estimatedFare ||
      0
    );

    if (hoursRemaining >= 72) {
      bracketId = "72h_plus";
      bracketTitle = "72+ Hours – Full Refund";
      deductionRule = "0% deduction (Full Refund)";
      deductionAmount = 0;
    } else if (hoursRemaining >= 48) {
      bracketId = "48_72h";
      bracketTitle = "48–72 Hours – ₹200 Deduction";
      deductionRule = "₹200 flat deduction";
      deductionAmount = 200;
    } else if (hoursRemaining >= 24) {
      bracketId = "24_48h";
      bracketTitle = "24–48 Hours – 12.5% Deduction";
      deductionRule = "12.5% of total booking fare";
      deductionAmount = Math.round(totalFare * 0.125);
    } else if (hoursRemaining >= 12) {
      bracketId = "12_24h";
      bracketTitle = "12–24 Hours – 18.75% Deduction";
      deductionRule = "18.75% of total booking fare";
      deductionAmount = Math.round(totalFare * 0.1875);
    } else {
      bracketId = "under_12h";
      bracketTitle = "Less than 12 Hours – 25% Deduction";
      deductionRule = "25% of total booking fare";
      deductionAmount = Math.round(totalFare * 0.25);
    }

    // 5. ATOMIC REFUND LOCK & IDEMPOTENCY CHECK (Atomic create() or retry if previously failed / stale)
    // Resolve payment ledger and paymentId authoritatively (used in both stale-lock check and main refund path)
    let paymentDocData = null;
    let paymentVerified = false;
    try {
      const paymentSnap = await db.collection("payments").doc(cleanBookingId).get();
      if (paymentSnap.exists) {
        paymentDocData = paymentSnap.data();
        const pStat = (paymentDocData.status || "").toLowerCase();
        if (pStat === "completed" || pStat === "paid") {
          const docAmount = Number(paymentDocData.amount || 0);
          const docRefunded = Number(
            paymentDocData.amountRefunded ||
            paymentDocData.amount_refunded ||
            paymentDocData.refundAmount ||
            paymentDocData.refund ||
            0
          );
          collectedAmount = Math.max(0, docAmount - docRefunded);
          paymentVerified = true;
        }
      }
    } catch (_) {}

    const resolvedAuthoritativePaymentId =
      paymentDocData?.razorpayPaymentId ||
      paymentDocData?.paymentId ||
      bookingData.paymentId ||
      bookingData.razorpayPaymentId;

    const idempotencyLockRef = db.collection("idempotency_locks").doc(`refund_${cleanBookingId}`);
    const existingLockSnap = await idempotencyLockRef.get();
    let existingGatewayRefundFromLock = null;
    let isStaleLockReclaim = false;

    if (existingLockSnap.exists) {
      const existingLock = existingLockSnap.data() || {};
      if (existingLock.status === "completed") {
        throw new HttpsError(
          "already-exists",
          "A refund operation is already in progress or completed for this booking."
        );
      }
      if (existingLock.status === "processing") {
        // Stale-lock recovery: a 'processing' lock older than 10 minutes may be reclaimed,
        // but only after checking Razorpay for an existing refund for this booking.
        const lockTimeMs = existingLock.lockedAt?.toMillis ? existingLock.lockedAt.toMillis()
          : (existingLock.lockedAt?.seconds ? existingLock.lockedAt.seconds * 1000
          : (existingLock.lockedAt ? new Date(existingLock.lockedAt).getTime() : 0));
        const lockAgeMs = Date.now() - lockTimeMs;
        const STALE_LOCK_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

        if (lockTimeMs > 0 && lockAgeMs > STALE_LOCK_TIMEOUT_MS) {
          // Check Razorpay for existing refund before reclaiming (resolves paymentId same as main path)
          if (resolvedAuthoritativePaymentId) {
            const { keyId, keySecret } = getRazorpayConfig();
            if (keyId && keySecret) {
              const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
              const expectedReceipt = `cancel_${cleanBookingId}`;
              try {
                const listRefundsRes = await fetch(`https://api.razorpay.com/v1/payments/${resolvedAuthoritativePaymentId}/refunds`, {
                  headers: { Authorization: `Basic ${authHeader}` },
                });
                if (listRefundsRes.ok) {
                  const listData = await listRefundsRes.json();
                  const items = Array.isArray(listData.items) ? listData.items : (Array.isArray(listData) ? listData : []);
                  const existingRefund = items.find((r) =>
                    r.receipt === expectedReceipt ||
                    r.notes?.bookingId === cleanBookingId ||
                    r.notes?.booking_id === cleanBookingId
                  );
                  if (existingRefund) {
                    existingGatewayRefundFromLock = existingRefund;
                  }
                }
              } catch (checkErr) {
                console.warn("SAFE DIAGNOSTIC LOG — Stale-lock Razorpay refund check warning:", checkErr.message);
              }
            }
          }

          // Reclaim stale lock inside an atomic transaction (Requirement 1)
          await db.runTransaction(async (tx) => {
            const txLockSnap = await tx.get(idempotencyLockRef);
            if (!txLockSnap.exists) {
              throw new HttpsError("failed-precondition", "Lock document disappeared.");
            }
            const txLockData = txLockSnap.data() || {};
            if (txLockData.status !== "processing" && txLockData.status !== "failed") {
              throw new HttpsError("already-exists", "A refund operation is already in progress or completed.");
            }
            tx.update(idempotencyLockRef, {
              adminId: authUid,
              status: "processing",
              lockedAt: FieldValue.serverTimestamp(),
              reclaimedAt: FieldValue.serverTimestamp(),
              staleLockAgeMs: lockAgeMs,
              existingRefundFoundOnReclaim: existingGatewayRefundFromLock ? existingGatewayRefundFromLock.id : null,
              lastError: null,
            });
          });
          isStaleLockReclaim = true;
        } else {
          throw new HttpsError(
            "already-exists",
            "A refund operation is already in progress or completed for this booking."
          );
        }
      } else if (existingLock.status === "failed") {
        await idempotencyLockRef.update({
          adminId: authUid,
          status: "processing",
          lockedAt: FieldValue.serverTimestamp(),
          retriedAt: FieldValue.serverTimestamp(),
          lastError: null,
        });
      }
    } else {
      try {
        await idempotencyLockRef.create({
          bookingId: cleanBookingId,
          adminId: authUid,
          status: "processing",
          lockedAt: FieldValue.serverTimestamp(),
        });
      } catch (lockErr) {
        throw new HttpsError(
          "already-exists",
          "A refund operation is already in progress or completed for this booking."
        );
      }
    }

    // Write initial refund_pending_reconcile record BEFORE calling Razorpay
    const reconcileDocRef = db.collection("refund_pending_reconcile").doc(cleanBookingId);
    try {
      await reconcileDocRef.set({
        bookingId: cleanBookingId,
        adminId: authUid,
        status: "initiating",
        bracketId,
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (recErr) {
      console.warn("SAFE DIAGNOSTIC LOG — reconcile record write warning:", recErr.message);
    }

    // Wrap everything after lock creation in try/catch to maintain consistent lock/reconcile states
    try {
      // Requirement 1: Accept 'cancellation_processing' in the precondition when reclaiming a stale lock
      await db.runTransaction(async (transaction) => {
        const verifySnap = await transaction.get(bookingDocRef);
        if (!verifySnap.exists) {
          throw new HttpsError("not-found", "Booking record not found.");
        }
        const verifyData = verifySnap.data() || {};
        const isPreconditionMet = isStaleLockReclaim
          ? (verifyData.status === "cancellation_requested" || verifyData.status === "cancellation_processing")
          : (verifyData.status === "cancellation_requested");

        if (!isPreconditionMet) {
          throw new HttpsError(
            "failed-precondition",
            `Cannot approve cancellation: booking status is "${verifyData.status}". Expected ${isStaleLockReclaim ? '"cancellation_requested" or "cancellation_processing"' : '"cancellation_requested"'}.`
          );
        }
        transaction.update(bookingDocRef, {
          status: "cancellation_processing",
          bookingStatus: "cancellation_processing",
          cancellationProcessingAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      });

      // 6. Payment ledger check (Determine collected amount reliably from server payments doc or Razorpay API ONLY)
      let collectedAmount = 0;
      let paymentDocData = null;
      let paymentVerified = false;

      try {
        const paymentSnap = await db.collection("payments").doc(cleanBookingId).get();
        if (paymentSnap.exists) {
          paymentDocData = paymentSnap.data();
          const pStat = (paymentDocData.status || "").toLowerCase();
          if (pStat === "completed" || pStat === "paid") {
            const docAmount = Number(paymentDocData.amount || 0);
            const docRefunded = Number(
              paymentDocData.amountRefunded ||
              paymentDocData.amount_refunded ||
              paymentDocData.refundAmount ||
              paymentDocData.refund ||
              0
            );
            collectedAmount = Math.max(0, docAmount - docRefunded);
            paymentVerified = true;
          }
        }
      } catch (_) {}

      const paymentId = paymentDocData?.razorpayPaymentId || paymentDocData?.paymentId || bookingData.paymentId || bookingData.razorpayPaymentId;

      // Check authoritative Razorpay payment entity if not verified via payment doc
      if (paymentId && !paymentVerified) {
        const { keyId, keySecret } = getRazorpayConfig();
        if (!keyId || !keySecret) {
          throw new HttpsError(
            "failed-precondition",
            `A payment ID (${paymentId}) exists on this booking, but payment gateway credentials are not configured to verify payment authenticity.`
          );
        }

        const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
        let payRes;
        try {
          payRes = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
            headers: { Authorization: `Basic ${authHeader}` },
          });
        } catch (fetchErr) {
          throw new HttpsError(
            "unavailable",
            `Failed to communicate with Razorpay to verify payment ${paymentId}: ${fetchErr.message}`
          );
        }

        if (!payRes.ok) {
          throw new HttpsError(
            "unavailable",
            `Razorpay payment lookup returned HTTP ${payRes.status} for payment ${paymentId}. Cannot safely approve cancellation.`
          );
        }

        const payJson = await payRes.json();
        if (payJson.status !== "captured") {
          throw new HttpsError(
            "failed-precondition",
            `Payment ${paymentId} has status "${payJson.status}", expected "captured". Cannot approve cancellation with refund.`
          );
        }

        const capturedAmount = Number(payJson.amount || 0);
        const refundedAmount = Number(payJson.amount_refunded || 0);
        collectedAmount = Math.max(0, (capturedAmount - refundedAmount) / 100);
        paymentVerified = true;
      }

      // Authoritative refund amount: refund = max(0, min(collectedAmount, collectedAmount - deduction))
      // If no verified payment exists (collectedAmount == 0), refund is strictly 0 and gateway call is skipped.
      const rawRefund = collectedAmount - deductionAmount;
      const finalRefundableAmount = Math.max(0, Math.min(collectedAmount, rawRefund));

      // 7. Execute Razorpay refund if applicable (check existing refunds first)
      let refundStatus = finalRefundableAmount > 0 ? "processing" : "not_applicable";
      let gatewayRefundId = null;

      if (existingGatewayRefundFromLock) {
        gatewayRefundId = existingGatewayRefundFromLock.id;
        refundStatus = existingGatewayRefundFromLock.status === "failed" ? "pending_manual_review" : "completed";
      }

      if (finalRefundableAmount > 0 && paymentId && !gatewayRefundId) {
        const { keyId, keySecret } = getRazorpayConfig();
        if (keyId && keySecret) {
          const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
          const expectedReceipt = `cancel_${cleanBookingId}`;

          // Check GET /v1/payments/{paymentId}/refunds for existing refund for this booking
          try {
            const listRefundsRes = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refunds`, {
              headers: { Authorization: `Basic ${authHeader}` },
            });
            if (listRefundsRes.ok) {
              const listData = await listRefundsRes.json();
              const items = Array.isArray(listData.items) ? listData.items : (Array.isArray(listData) ? listData : []);
              const existingRefund = items.find((r) =>
                r.receipt === expectedReceipt ||
                r.notes?.bookingId === cleanBookingId ||
                r.notes?.booking_id === cleanBookingId
              );
              if (existingRefund) {
                gatewayRefundId = existingRefund.id;
                refundStatus = existingRefund.status === "failed" ? "pending_manual_review" : "completed";
                safeStructuredLog("EXISTING_GATEWAY_REFUND_REUSED", `corr_reuse_${cleanBookingId}_${Date.now()}`, {
                  bookingId: cleanBookingId,
                  refundId: gatewayRefundId,
                  status: existingRefund.status,
                });
              }
            }
          } catch (listErr) {
            console.warn("SAFE DIAGNOSTIC LOG — Check existing refunds warning:", listErr.message);
          }

          // If no existing refund found, initiate POST /v1/payments/{paymentId}/refund
          if (!gatewayRefundId) {
            try {
              const refundResponse = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Basic ${authHeader}`,
                },
                body: JSON.stringify({
                  amount: Math.round(finalRefundableAmount * 100),
                  receipt: expectedReceipt,
                  notes: {
                    bookingId: cleanBookingId,
                    adminId: authUid,
                    action: "admin_approved_cancellation",
                  },
                }),
              });

              if (refundResponse.ok) {
                const refundResJson = await refundResponse.json();
                gatewayRefundId = refundResJson.id;
                refundStatus = "completed";
              } else {
                refundStatus = "pending_manual_review";
              }
            } catch (err) {
              console.warn("SAFE DIAGNOSTIC LOG — Razorpay refund exception during approval:", err.message);
              refundStatus = "pending_manual_review";
            }
          }
        }
      }

      // Requirement 2: Write the gateway refund id to the reconcile record immediately after the refund call
      if (gatewayRefundId) {
        try {
          await reconcileDocRef.set({
            gatewayRefundId: gatewayRefundId,
            refundStatus: refundStatus,
            refundAmount: finalRefundableAmount,
            refundInitiatedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          }, { merge: true });
        } catch (recWriteErr) {
          console.warn("SAFE DIAGNOSTIC LOG — Warning updating reconcile record with gatewayRefundId:", recWriteErr.message);
        }
      }

      // 8. Update Firestore document (Preserve reason, requester, request timestamp, and remarks)
      const cancellationReason = bookingData.cancellation?.reason || bookingData.cancellationReason || bookingData.reason || "";
      const cancellationDetails = bookingData.cancellation?.details || bookingData.cancellationDetails || bookingData.details || "";
      const cancellationRequestedAt = bookingData.cancellation?.requestedAt || bookingData.cancellationRequestedAt || bookingData.createdAt || FieldValue.serverTimestamp();
      const cancellationRequestedBy = bookingData.cancellation?.requestedBy || bookingData.cancellationRequestedBy || bookingData.userId || null;
      const adminRemarks = String(reqData.adminRemarks || reqData.remarks || "").trim();

      const approvePayload = {
        status: "cancelled",
        bookingStatus: "cancelled",
        isCancelled: true,
        cancelled: true,
        cancelledAt: FieldValue.serverTimestamp(),
        cancelledBy: authUid,
        cancellationStatus: "approved",
        "cancellation.status": "approved",
        "cancellation.reviewedAt": FieldValue.serverTimestamp(),
        "cancellation.reviewedBy": authUid,
        "cancellation.reason": cancellationReason,
        "cancellation.details": cancellationDetails,
        "cancellation.requestedAt": cancellationRequestedAt,
        "cancellation.requestedBy": cancellationRequestedBy,
        "cancellation.refundAmount": finalRefundableAmount,
        "cancellation.refundStatus": refundStatus,
        "cancellation.deductionAmount": deductionAmount,
        "cancellation.deductionReason": `${bracketTitle}: ${deductionRule}`,
        refund: finalRefundableAmount,
        refundAmount: finalRefundableAmount,
        calculatedRefundAmount: finalRefundableAmount,
        cancellationDeduction: deductionAmount,
        cancellationPolicyBracket: bracketId,
        totalAmountPaid: collectedAmount,
        cancellationReason: cancellationReason,
        cancellationDescription: cancellationDetails,
        refundStatus,
        deductionAmount,
        deductionReason: `${bracketTitle}: ${deductionRule}`,
        razorpayRefundId: gatewayRefundId || null,
        refundProcessedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (adminRemarks) {
        approvePayload["cancellation.adminRemarks"] = adminRemarks;
      }

      if (gatewayRefundId) {
        approvePayload["cancellation.refundId"] = gatewayRefundId;
        approvePayload.refundId = gatewayRefundId;
        approvePayload.refundedAt = FieldValue.serverTimestamp();
      }

      // Requirement 2: Verify booking status inside transaction before committing final cancellation
      await db.runTransaction(async (transaction) => {
        const verifySnap = await transaction.get(bookingDocRef);
        if (!verifySnap.exists) {
          throw new HttpsError("not-found", "Booking record no longer exists.");
        }
        const verifyData = verifySnap.data() || {};
        if (verifyData.status !== "cancellation_processing") {
          throw new HttpsError(
            "failed-precondition",
            `Cannot approve cancellation: booking status changed to "${verifyData.status}". Expected "cancellation_processing".`
          );
        }
        transaction.update(bookingDocRef, approvePayload);
      });

      // Update payment document if exists
      if (paymentDocData) {
        try {
          await db.collection("payments").doc(cleanBookingId).set({
            status: "cancelled",
            bookingStatus: "cancelled",
            isCancelled: true,
            refundStatus,
            refund: finalRefundableAmount,
            refundAmount: finalRefundableAmount,
            deductionAmount,
            updatedAt: FieldValue.serverTimestamp(),
          }, { merge: true });
        } catch (_) {}
      }

      // 9. Update idempotency lock & reconcile record to 'completed'
      try {
        await idempotencyLockRef.update({
          status: "completed",
          refundId: gatewayRefundId || null,
          completedAt: FieldValue.serverTimestamp(),
        });
      } catch (_) {}

      try {
        await reconcileDocRef.update({
          status: "completed",
          refundAmount: finalRefundableAmount,
          collectedAmount,
          deductionAmount,
          refundStatus,
          refundId: gatewayRefundId || null,
          completedAt: FieldValue.serverTimestamp(),
        });
      } catch (_) {}

      // 10. Write immutable administrative audit log
      try {
        await db.collection("admin_audit_logs").add({
          adminUid: authUid,
          adminEmail: request.auth.token?.email || "",
          action: "APPROVE_CANCELLATION",
          bookingId: cleanBookingId,
          previousStatus: bookingData.status || "confirmed",
          newStatus: "cancelled",
          refundAmount: finalRefundableAmount,
          deductionAmount,
          refundStatus,
          refundId: gatewayRefundId || null,
          timestamp: FieldValue.serverTimestamp(),
          customerUid: bookingData.userId || bookingData.uid || null,
        });
      } catch (auditErr) {
        console.warn("SAFE DIAGNOSTIC LOG — Admin audit log write warning:", auditErr?.message);
      }

      safeStructuredLog("BOOKING_CANCELLATION_APPROVED", `corr_apprvcncl_${cleanBookingId}_${Date.now()}`, {
        bookingId: cleanBookingId,
        adminId: authUid,
        refundAmount: finalRefundableAmount,
        refundStatus,
      });

      // Notify customer
      await createServerNotification(bookingData.userId || bookingData.uid, {
        bookingId: cleanBookingId,
        title: "Cancellation Approved",
        message: finalRefundableAmount > 0
          ? `Your cancellation request for #${cleanBookingId.slice(-6).toUpperCase()} has been approved. Refund of ₹${finalRefundableAmount.toLocaleString("en-IN")} is being processed.`
          : `Your cancellation request for #${cleanBookingId.slice(-6).toUpperCase()} has been approved.`,
        type: "booking_cancelled",
        actionUrl: `/bookings/${cleanBookingId}`,
      });

      return {
        success: true,
        bookingId: cleanBookingId,
        status: "cancelled",
        cancellationStatus: "approved",
        refundAmount: finalRefundableAmount,
        deductionAmount,
        refundStatus,
        message: "Cancellation request approved successfully.",
      };
    } catch (executionErr) {
      // Reset booking status back to 'cancellation_requested' if left in 'cancellation_processing' so retry is possible
      try {
        const checkSnap = await bookingDocRef.get();
        if (checkSnap.exists && checkSnap.data()?.status === "cancellation_processing") {
          await bookingDocRef.update({
            status: "cancellation_requested",
            bookingStatus: "cancellation_requested",
            cancellationProcessingError: executionErr.message || String(executionErr),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      } catch (_) {}

      // Mark lock as 'failed' so retry is possible and state is clear
      try {
        await idempotencyLockRef.set({
          status: "failed",
          error: executionErr.message || String(executionErr),
          failedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
      } catch (_) {}

      // Mark reconcile record as 'failed' with error
      try {
        await reconcileDocRef.set({
          status: "failed",
          error: executionErr.message || String(executionErr),
          failedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
      } catch (_) {}

      throw executionErr;
    }
  }
);



// ============================================================
// 3f. `rejectBookingCancellation`
// Admin-only: Rejects a pending cancellation request.
// Restores booking to previous valid status, stores adminRemarks.
// ============================================================

exports.rejectBookingCancellation = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in as an admin to reject cancellations."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const bookingId = reqData.bookingId || reqData.id;

    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Booking ID is required."
      );
    }

    const cleanBookingId = bookingId.trim();

    // 2. Authoritative Admin Verification: Custom Claims ONLY
    const isAdmin = request.auth.token?.admin === true || request.auth.token?.role === "admin";
    if (!isAdmin) {
      safeStructuredLog("UNAUTHORIZED_ADMIN_ACTION_BLOCKED", `corr_unauth_rej_${authUid}_${Date.now()}`, {
        authUid,
        action: "rejectBookingCancellation",
        bookingId: cleanBookingId,
      });
      throw new HttpsError(
        "permission-denied",
        "PERMISSION_DENIED: Authoritative administrator custom claims ('admin': true or 'role': 'admin') required."
      );
    }

    // 3. Admin Remarks are required
    const remarks = String(reqData.adminRemarks || reqData.remarks || reqData.reason || "").trim().slice(0, 500);
    if (!remarks || remarks.length < 5) {
      throw new HttpsError(
        "invalid-argument",
        "Admin remarks are mandatory when rejecting a cancellation request (minimum 5 characters)."
      );
    }

    // 4. Fetch booking document
    let bookingDocRef = db.collection("bookings").doc(cleanBookingId);
    let bookingSnap = await bookingDocRef.get();

    if (!bookingSnap.exists) {
      let altQuery = await db.collection("bookings").where("bookingId", "==", cleanBookingId).limit(1).get();
      if (altQuery.empty) {
        altQuery = await db.collection("bookings").where("id", "==", cleanBookingId).limit(1).get();
      }
      if (!altQuery.empty) {
        bookingDocRef = altQuery.docs[0].ref;
        bookingSnap = altQuery.docs[0];
      } else {
        throw new HttpsError("not-found", "Booking record not found.");
      }
    }

    const bookingData = bookingSnap.data() || {};

    if (bookingData.status === "cancelled") {
      throw new HttpsError("failed-precondition", "Cannot reject: this booking is already cancelled.");
    }

    if (bookingData.cancellation?.status !== "pending" && bookingData.status !== "cancellation_requested") {
      throw new HttpsError(
        "failed-precondition",
        "Cannot reject: this booking does not have an active pending cancellation request."
      );
    }

    // 5. Restore actual previous booking status safely (never cancellation_requested or cancelled)
    let previousStatus = bookingData.previousStatus || "confirmed";
    if (previousStatus === "cancellation_requested" || previousStatus === "cancelled") {
      previousStatus = "confirmed";
    }

    const cancellationReason = bookingData.cancellation?.reason || bookingData.cancellationReason || bookingData.reason || "";
    const cancellationDetails = bookingData.cancellation?.details || bookingData.cancellationDetails || bookingData.details || "";
    const cancellationRequestedAt = bookingData.cancellation?.requestedAt || bookingData.cancellationRequestedAt || bookingData.createdAt || FieldValue.serverTimestamp();
    const cancellationRequestedBy = bookingData.cancellation?.requestedBy || bookingData.cancellationRequestedBy || bookingData.userId || null;

    const rejectPayload = {
      status: previousStatus,
      bookingStatus: previousStatus,
      isCancelled: false,
      cancelled: false,
      cancellationStatus: "rejected",
      "cancellation.status": "rejected",
      "cancellation.reviewedAt": FieldValue.serverTimestamp(),
      "cancellation.reviewedBy": authUid,
      "cancellation.adminRemarks": remarks,
      "cancellation.reason": cancellationReason,
      "cancellation.details": cancellationDetails,
      "cancellation.requestedAt": cancellationRequestedAt,
      "cancellation.requestedBy": cancellationRequestedBy,
      updatedAt: FieldValue.serverTimestamp(),
    };

    await bookingDocRef.update(rejectPayload);

    // 6. Write immutable administrative audit log
    try {
      await db.collection("admin_audit_logs").add({
        adminUid: authUid,
        adminEmail: request.auth.token?.email || "",
        action: "REJECT_CANCELLATION",
        bookingId: cleanBookingId,
        previousStatus: bookingData.status || "cancellation_requested",
        newStatus: previousStatus,
        adminRemarks: remarks,
        timestamp: FieldValue.serverTimestamp(),
        customerUid: bookingData.userId || bookingData.uid || null,
      });
    } catch (auditErr) {
      console.warn("SAFE DIAGNOSTIC LOG — Admin audit log write warning:", auditErr?.message);
    }

    safeStructuredLog("BOOKING_CANCELLATION_REJECTED", `corr_rejcncl_${cleanBookingId}_${Date.now()}`, {
      bookingId: cleanBookingId,
      adminId: authUid,
      previousStatus,
      remarks,
    });

    // Notify customer
    await createServerNotification(bookingData.userId || bookingData.uid, {
      bookingId: cleanBookingId,
      title: "Cancellation Request Rejected",
      message: `Your cancellation request for #${cleanBookingId.slice(-6).toUpperCase()} was not approved. Remarks: ${remarks}`,
      type: "cancellation_rejected",
      actionUrl: `/bookings/${cleanBookingId}`,
    });

    return {
      success: true,
      bookingId: cleanBookingId,
      status: previousStatus,
      cancellationStatus: "rejected",
      adminRemarks: remarks,
      message: "Cancellation request rejected. Booking remains active.",
    };
  }
);



// ============================================================
// 4. `estimateTripCost`
// ============================================================

exports.estimateTripCost = onCall(
  {
    region: "us-central1",
  },
  async (request) => {
    const data = request.data || {};
    const fare = await computeBackendTripFare({
      vehicleId: data?.vehicleId,
      vehicleType: data?.vehicleType,
      vehicleName: data?.vehicleName,
      origin: data?.origin || data?.pickupLocation || data?.startLocation,
      pickupLocation: data?.pickupLocation || data?.origin || data?.startLocation,
      destination: data?.destination,
      destinations: data?.destinations || data?.primaryDestinations || data?.majorDestinations,
      majorDestinations: data?.majorDestinations || data?.primaryDestinations || data?.destinations,
      secondaryStops: data?.secondaryStops || data?.detailedDestinations || data?.stops || data?.userStops,
      detailedDestinations: data?.detailedDestinations || data?.secondaryStops || data?.stops,
      stops: data?.stops || data?.secondaryStops || data?.userStops,
      userStops: data?.userStops || data?.secondaryStops || data?.stops,
      orderedItinerary: data?.orderedItinerary,
      tripType: data?.tripType || "round-trip",
      destinationDistanceKm: data?.destinationDistanceKm || data?.distanceKm,
      stopsDistanceKm: data?.stopsDistanceKm,
      routeDistanceKm: data?.routeDistanceKm,
      startDate: data?.startDate,
      endDate: data?.endDate,
      advancePercent: data?.advancePercent,
    });

    return {
      estimate: {
        vehicleId: fare.vehicleId,
        vehicleName: fare.vehicleName,
        vehicleType: fare.vehicleType,
        vehicleRatePerKm: fare.vehicleRatePerKm,
        pricePerKm: fare.pricePerKm,
        dailyAllowance: fare.dailyAllowance,
        minKmPerDay: fare.minKmPerDay,
        tripDays: fare.tripDays,
        actualDistanceKm: fare.actualDistanceKm,
        routeDistanceKm: fare.routeDistanceKm,
        minimumDistanceKm: fare.minimumDistanceKm,
        minimumBillableKm: fare.minimumBillableKm,
        kmIncluded: fare.kmIncluded,
        billableDistanceKm: fare.billableDistanceKm,
        baseFare: fare.baseFare,
        baseVehicleFare: fare.baseFare,
        driverAllowance: fare.driverAllowance,
        totalAllowance: fare.totalAllowance,
        platformFee: fare.platformFee,
        taxableAmount: fare.taxableAmount,
        subtotal: fare.subtotal,
        gstRate: fare.gstRate,
        gstAmount: fare.gst,
        gst: fare.gst,
        totalEstimate: fare.totalEstimate,
        totalFare: fare.totalEstimate,
        advancePercent: fare.advancePercent,
        advanceAmount: fare.advanceAmount,
        balanceDue: fare.balanceDue,
        remainingBalance: fare.balanceDue,
        legs: fare.legs,
        routeLegs: fare.legs,
        orderedItinerary: fare.orderedItinerary,
      },
      // Backward compatibility top-level aliases
      vehicleId: fare.vehicleId,
      vehicleName: fare.vehicleName,
      vehicleType: fare.vehicleType,
      tripDays: fare.tripDays,
      baseFare: fare.baseFare,
      driverAllowance: fare.driverAllowance,
      totalAllowance: fare.totalAllowance,
      platformFee: fare.platformFee,
      taxableAmount: fare.taxableAmount,
      subtotal: fare.subtotal,
      gstRate: fare.gstRate,
      gstAmount: fare.gst,
      gst: fare.gst,
      totalEstimate: fare.totalEstimate,
      totalFare: fare.totalEstimate,
      actualDistanceKm: fare.actualDistanceKm,
      kmIncluded: fare.kmIncluded,
      routeDistanceKm: fare.routeDistanceKm,
      minimumBillableKm: fare.minimumBillableKm,
      billableDistanceKm: fare.billableDistanceKm,
      vehicleRatePerKm: fare.vehicleRatePerKm,
      pricePerKm: fare.pricePerKm,
      dailyAllowance: fare.dailyAllowance,
      minKmPerDay: fare.minKmPerDay,
      advancePercent: fare.advancePercent,
      advanceAmount: fare.advanceAmount,
      balanceDue: fare.balanceDue,
      remainingBalance: fare.balanceDue,
      legs: fare.legs,
      routeLegs: fare.legs,
      orderedItinerary: fare.orderedItinerary,
    };
  }
);

// ============================================================
// 5. `getBookingsByUser`
// ============================================================

exports.getBookingsByUser = onCall(
  {
    region: "us-central1",
  },
  async (request) => {
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to fetch bookings."
      );
    }

    const uid = request.auth.uid;
    const bookingsMap = new Map();

    const snapshot = await db
      .collection("bookings")
      .where("userId", "==", uid)
      .get();

    snapshot.forEach((docSnap) => {
      bookingsMap.set(docSnap.id, {
        bookingId: docSnap.id,
        id: docSnap.id,
        ...docSnap.data(),
      });
    });

    // Check uid field fallback in case legacy docs stored it as uid
    try {
      const altSnap = await db
        .collection("bookings")
        .where("uid", "==", uid)
        .get();

      altSnap.forEach((docSnap) => {
        if (!bookingsMap.has(docSnap.id)) {
          bookingsMap.set(docSnap.id, {
            bookingId: docSnap.id,
            id: docSnap.id,
            ...docSnap.data(),
          });
        }
      });
    } catch (_) {}

    const bookings = Array.from(bookingsMap.values());
    return { bookings };
  }
);

// ============================================================
// 6. `getFleetPricing`
// ============================================================

/**
 * Authoritative fleet pricing endpoint for web and mobile clients.
 * Reads pricing_rules from Firestore and returns normalized fleet data with fallback.
 */
exports.getFleetPricing = onCall(
  {
    region: "us-central1",
  },
  async (request) => {
    // CORS is automatic for onCall functions
    // But we need proper error handling and fallback
    try {
      // Allow both authenticated users and public guests to access fleet pricing catalog
      const userId = request.auth?.uid || "guest";
      let fleetPrices = [];

      // Try to get from Firestore first
      try {
        const snapshot = await db.collection("pricing_rules").get();

        if (snapshot.empty) {
          // Firestore collection is empty, use fallback
          fleetPrices = FALLBACK_FLEETS;
        } else {
          // Convert Firestore documents to array
          fleetPrices = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
        }
      } catch (firestoreError) {
        // Firestore read failed, use fallback data
        console.warn(
          "SAFE DIAGNOSTIC LOG — Firestore pricing_rules read failed, using fallback:",
          firestoreError?.message
        );

        safeStructuredLog("FLEET_PRICING_FIRESTORE_FALLBACK", userId, {
          error: firestoreError?.message,
        });

        fleetPrices = FALLBACK_FLEETS;
      }

      // If somehow still empty, use fallback
      if (!fleetPrices || fleetPrices.length === 0) {
        console.warn("SAFE DIAGNOSTIC LOG — Fleet prices empty, using fallback");
        fleetPrices = FALLBACK_FLEETS;
      }

      // Validate data structure
      const validFleets = fleetPrices.filter(
        (fleet) =>
          fleet.id &&
          (fleet.name || fleet.vehicleType) &&
          (fleet.basePrice !== undefined || fleet.pricePerKm !== undefined)
      );

      const resultFleets = validFleets.length > 0 ? validFleets : fleetPrices;

      if (resultFleets.length === 0) {
        throw new HttpsError(
          "not-found",
          "No fleet pricing information available"
        );
      }

      safeStructuredLog("GET_FLEET_PRICING_SUCCESS", userId, {
        fleetCount: resultFleets.length,
        source: "mixed", // Could be Firestore or fallback
      });

      return {
        status: "success",
        fleets: resultFleets,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("SAFE DIAGNOSTIC LOG — getFleetPricing error:", error);

      safeStructuredLog("GET_FLEET_PRICING_ERROR", request.auth?.uid || "unknown", {
        errorMessage: error?.message,
        errorCode: error?.code,
      });

      // Return error in proper format
      if (error instanceof HttpsError) {
        throw error;
      }

      throw new HttpsError(
        "internal",
        error.message || "Failed to fetch fleet pricing. Using fallback data."
      );
    }
  }
);

/**
 * Fix missing user fields batch utility
 */
exports.fixMissingUserFields = onCall(
  {
    region: "us-central1",
  },
  async (request) => {
    // Require authentication
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "Must be logged in"
      );
    }

    // Authoritative Admin Verification: Custom Claims ONLY
    const isAdmin = request.auth.token?.admin === true || request.auth.token?.role === "admin";
    if (!isAdmin) {
      safeStructuredLog("UNAUTHORIZED_ADMIN_ACTION_BLOCKED", `corr_unauth_fix_${request.auth.uid}_${Date.now()}`, {
        authUid: request.auth.uid,
        action: "fixMissingUserFields",
      });
      throw new HttpsError(
        "permission-denied",
        "PERMISSION_DENIED: Authoritative administrator custom claims ('admin': true or 'role': 'admin') required."
      );
    }

    try {
      const usersRef = db.collection("users");
      const snapshot = await usersRef.get();

      if (snapshot.empty) {
        return {
          message: "No users found",
          updated: 0,
          success: true,
        };
      }

      const batch = db.batch();
      let updateCount = 0;

      snapshot.forEach((doc) => {
        const userData = doc.data();
        const updates = {};

        // Add isDriver if missing
        if (!userData.hasOwnProperty("isDriver")) {
          updates.isDriver = false;
          updateCount++;
        }

        // Add isAdmin if missing
        if (!userData.hasOwnProperty("isAdmin")) {
          updates.isAdmin = false;
          updateCount++;
        }

        // Only update if there are changes
        if (Object.keys(updates).length > 0) {
          batch.update(doc.ref, updates);
        }
      });

      // Commit batch
      await batch.commit();

      safeStructuredLog("FIXED_USER_FIELDS", request.auth.uid, {
        usersProcessed: snapshot.size,
        fieldsAdded: updateCount,
      });

      return {
        message: `Fixed ${snapshot.size} user documents`,
        updated: updateCount,
        success: true,
      };
    } catch (error) {
      console.error("SAFE DIAGNOSTIC LOG — fixMissingUserFields error:", error);

      throw new HttpsError(
        "internal",
        error.message || "Failed to fix user documents"
      );
    }
  }
);

// ============================================================
// ZENAI TRAVEL CONCIERGE — `chatWithZenera`
// ============================================================
/**
 * Firebase Cloud Function v2 Callable:
 * - Authenticates request.auth.uid
 * - Validates message and conversationId
 * - Enforces daily quota (50 messages/day per user)
 * - Connects to Gemini Generative AI (or authoritative Zenera travel concierge engine)
 * - Stores message history in Firestore (`chats/{conversationId}/messages`)
 * - Returns { reply: string }
 */
exports.chatWithZenera = onCall(
  {
    region: "us-central1",
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to chat with ZENAI."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const message = (reqData.message || "").trim();
    const conversationId = (reqData.conversationId || "").trim() || `conv_${Date.now()}`;

    if (!message) {
      throw new HttpsError(
        "invalid-argument",
        "Please provide a non-empty message."
      );
    }

    // 2. Enforce Daily Quota (50 msgs/day)
    const todayKey = new Date().toISOString().slice(0, 10);
    const usageRef = db.collection("ai_usage").doc(`${authUid}_${todayKey}`);
    let currentCount = 0;
    try {
      const usageDoc = await usageRef.get();
      if (usageDoc.exists) {
        currentCount = Number(usageDoc.data()?.count || 0);
      }
    } catch (_) {}

    if (currentCount >= 50) {
      throw new HttpsError(
        "resource-exhausted",
        "Daily AI limit reached (50 messages/day). Please come back tomorrow!"
      );
    }

    // 3. AI Generation (Gemini or Zenera Knowledge Engine)
    let replyText = "";
    let apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY;

    if (!apiKey) {
      try {
        const configDoc = await db.collection("system_config").doc("gemini").get();
        if (configDoc.exists) {
          apiKey = configDoc.data()?.apiKey || configDoc.data()?.key;
        }
      } catch (_) {}
    }

    if (apiKey) {
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const geminiRes = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${ZENAI_SYSTEM_INSTRUCTION}\n\nUser Question: ${message}` }],
              },
            ],
          }),
        });

        if (geminiRes.ok) {
          const geminiData = await geminiRes.json();
          replyText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch (err) {
        console.warn("SAFE DIAGNOSTIC LOG — Gemini fetch notice:", err.message);
      }
    }

    // Fallback: Authoritative Zenera Knowledge Concierge
    if (!replyText || !replyText.trim()) {
      replyText = generateConciergeResponse(message, []);
    }

    // 4. Update usage quota
    try {
      await usageRef.set(
        {
          userId: authUid,
          date: todayKey,
          count: currentCount + 1,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    } catch (_) {}

    // 5. Store conversation log in Firestore
    try {
      const convRef = db.collection("chats").doc(conversationId).collection("messages");
      await convRef.add({
        userId: authUid,
        userMessage: message,
        aiReply: replyText,
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (_) {}

    return {
      reply: replyText.trim(),
    };
  }
);

// Mobile app alias for chatwithzenera


// ============================================================
// ZENAI TRAVEL CONCIERGE (WEB) — `webchatwithzenera`
// Dedicated Cloud Function for Zenera Trips Website
// Preserves chat business logic while isolating the web endpoint
// ============================================================
exports.webchatwithzenera = onCall(
  {
    region: "us-central1",
    cors: true,
    invoker: "public",
    secrets: ["GEMINI_API_KEY"],
  },
  async (request) => {
    // 1. Authenticate user
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError(
        "unauthenticated",
        "You must be logged in to chat with ZENAI."
      );
    }

    const authUid = request.auth.uid;
    const reqData = request.data || {};
    const rawMessage = reqData.message;
    if (typeof rawMessage !== "string" || !rawMessage.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "Please provide a non-empty message."
      );
    }
    const message = rawMessage.trim();
    const conversationId =
      (typeof reqData.conversationId === "string" ? reqData.conversationId.trim() : "") ||
      `conv_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    if (message.length > 2000) {
      throw new HttpsError(
        "invalid-argument",
        "Message exceeds maximum allowed length of 2000 characters."
      );
    }

    // 2. Conversation ownership verification
    const convDocRef = db.collection("chats").doc(conversationId);
    try {
      const convDoc = await convDocRef.get();
      if (convDoc.exists) {
        const convData = convDoc.data();
        if (convData.userId && convData.userId !== authUid) {
          throw new HttpsError(
            "permission-denied",
            "You do not have permission to access this conversation."
          );
        }
      }
    } catch (err) {
      if (err instanceof HttpsError) throw err;
    }

    // 3. Enforce Daily Quota (50 msgs/day per user)
    const todayKey = new Date().toISOString().slice(0, 10);
    const usageRef = db.collection("ai_usage").doc(`${authUid}_${todayKey}`);
    let currentCount = 0;
    try {
      const usageDoc = await usageRef.get();
      if (usageDoc.exists) {
        currentCount = Number(usageDoc.data()?.count || 0);
      }
    } catch (_) {}

    if (currentCount >= 50) {
      throw new HttpsError(
        "resource-exhausted",
        "Daily AI limit reached (50 messages/day). Please come back tomorrow!"
      );
    }

    // 4. AI Generation (Gemini with multi-turn history or Zenera Knowledge Engine)
    let replyText = "";
    let apiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY;

    if (!apiKey) {
      try {
        const configDoc = await db.collection("system_config").doc("gemini").get();
        if (configDoc.exists) {
          apiKey = configDoc.data()?.apiKey || configDoc.data()?.key;
        }
      } catch (_) {}
    }

    const clientHistory = Array.isArray(reqData.history) ? reqData.history : [];

    if (apiKey) {
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        // Assemble multi-turn history if provided
        const contents = [];

        let isFirstTurn = true;
        for (const h of clientHistory.slice(-10)) {
          const role = h.role === "assistant" || h.role === "model" ? "model" : "user";
          const text = String(h.content || "").trim().slice(0, 1000);
          if (text) {
            if (isFirstTurn && role === "user") {
              contents.push({
                role: "user",
                parts: [{ text: `${ZENAI_SYSTEM_INSTRUCTION}\n\nUser Question: ${text}` }],
              });
              isFirstTurn = false;
            } else {
              contents.push({
                role,
                parts: [{ text }],
              });
            }
          }
        }

        if (isFirstTurn) {
          contents.push({
            role: "user",
            parts: [{ text: `${ZENAI_SYSTEM_INSTRUCTION}\n\nUser Question: ${message}` }],
          });
        } else {
          contents.push({
            role: "user",
            parts: [{ text: message }],
          });
        }

        const geminiRes = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents }),
        });

        if (geminiRes.ok) {
          const geminiData = await geminiRes.json();
          replyText =
            geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        } else {
          const errData = await geminiRes.json().catch(() => null);
          console.warn("SAFE DIAGNOSTIC LOG — webchatwithzenera Gemini API notice:", errData);
        }
      } catch (err) {
        console.warn("SAFE DIAGNOSTIC LOG — webchatwithzenera Gemini fetch exception:", err.message);
      }
    }

    // Fallback: Authoritative Zenera Knowledge Concierge
    if (!replyText || !replyText.trim()) {
      replyText = generateConciergeResponse(message, clientHistory);
    }

    // 5. Update usage quota
    try {
      await usageRef.set(
        {
          userId: authUid,
          date: todayKey,
          count: currentCount + 1,
          updatedAt: FieldValue.serverTimestamp(),
          platform: "web",
        },
        { merge: true }
      );
    } catch (_) {}

    // 6. Store conversation log in Firestore
    try {
      await convDocRef.set(
        {
          userId: authUid,
          updatedAt: FieldValue.serverTimestamp(),
          platform: "web",
        },
        { merge: true }
      );

      await convDocRef.collection("messages").add({
        userId: authUid,
        userMessage: message,
        aiReply: replyText,
        platform: "web",
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (_) {}

    return {
      reply: replyText.trim(),
      conversationId,
    };
  }
);

// Functions exported above are authoritative Cloud Functions endpoints.
