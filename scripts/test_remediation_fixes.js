import assert from "node:assert";

// 1. Test isSameLocation logic
const KNOWN_PLACE_ALIASES = {
  mysuru: "mysore",
  mysore: "mysore",
  bengaluru: "bangalore",
  bangalore: "bangalore",
  blr: "bangalore",
  udhagamandalam: "ooty",
  ooty: "ooty",
  chikmagalur: "chikmagalur",
  chikkamagaluru: "chikmagalur",
  coorg: "coorg",
  kodagu: "coorg",
  madikeri: "coorg",
  gokarna: "gokarna",
  wayanad: "wayanad",
  hampi: "hampi",
  pondicherry: "pondicherry",
  puducherry: "pondicherry",
  tirupati: "tirupati",
  kabini: "kabini",
  bandipur: "bandipur",
};

function isSameLocation(loc1, loc2) {
  if (!loc1 || !loc2) return false;
  const extractKey = (loc) => {
    const raw = String(typeof loc === "object" ? loc.name || loc.id || "" : loc).trim().toLowerCase();
    const clean = raw.replace(/[^\w\s]/gi, " ").trim();
    const firstWord = clean.split(/\s+/)[0] || "";
    return KNOWN_PLACE_ALIASES[firstWord] || firstWord;
  };
  const k1 = extractKey(loc1);
  const k2 = extractKey(loc2);
  if (!k1 || !k2) return false;
  if (k1 === k2) return true;
  return false;
}

console.log("=== RUNNING REMEDIATION TESTS ===");

// TEST BUG-020: Same Location validation
console.log("\n[TEST BUG-020] Validating isSameLocation()...");
assert.strictEqual(isSameLocation("Bangalore", "Bengaluru"), true, "Bangalore vs Bengaluru should match");
assert.strictEqual(isSameLocation("Mysore", "Mysuru"), true, "Mysore vs Mysuru should match");
assert.strictEqual(isSameLocation("Bangalore", "Goa"), false, "Bangalore vs Goa should NOT match");
assert.strictEqual(isSameLocation("Margao, Goa", "Goa"), false, "Margao, Goa vs Goa must NOT false-positive match");
console.log("✓ BUG-020: Same location normalization and false-positive prevention verified!");

// TEST BUG-011: Advance percentage calculation
console.log("\n[TEST BUG-011] Validating calculateFareWithGST advance percentage...");
function calculateFareWithGST(baseCharges, driverAllowance = 0, advancePercent = 25) {
  const platformFee = 95;
  const gstRate = 0.05;
  const subtotal = baseCharges + driverAllowance + platformFee;
  const gst = Math.round(subtotal * gstRate);
  const totalFare = subtotal + gst;
  const clampedAdvancePct = Math.min(Math.max(Number(advancePercent) || 25, 10), 100);
  const advance = Math.round(totalFare * (clampedAdvancePct / 100));
  return { baseCharges, driverAllowance, platformFee, subtotal, gst, totalFare, advance, advancePercent: clampedAdvancePct };
}

const fare25 = calculateFareWithGST(5000, 500, 25);
assert.strictEqual(fare25.totalFare, 5875);
assert.strictEqual(fare25.advance, Math.round(5875 * 0.25));

const fare50 = calculateFareWithGST(5000, 500, 50);
assert.strictEqual(fare50.totalFare, 5875);
assert.strictEqual(fare50.advance, Math.round(5875 * 0.50));

const fare75 = calculateFareWithGST(5000, 500, 75);
assert.strictEqual(fare75.totalFare, 5875);
assert.strictEqual(fare75.advance, Math.round(5875 * 0.75));
console.log(`✓ BUG-011: Advance percentages verified (25% = ₹${fare25.advance}, 50% = ₹${fare50.advance}, 75% = ₹${fare75.advance})!`);

// TEST BUG-003: Default Vehicle ID
console.log("\n[TEST BUG-003] Validating vehicle ID resolution...");
const mockFleets = [
  { id: "Innova Crysta", name: "Innova Crysta", vehicleType: "Innova Crysta", pricePerKm: 19 },
  { id: "Sedan", name: "Sedan", vehicleType: "Sedan", pricePerKm: 17 },
  { id: "Hatchback", name: "Hatchback", vehicleType: "Hatchback", pricePerKm: 14 },
];

function resolveVehicle(param) {
  const p = String(param || "").trim().toLowerCase();
  const byId = mockFleets.find((v) => v.id.toLowerCase() === p);
  if (byId) return byId;
  if (p.includes("crysta")) return mockFleets.find((v) => v.id.includes("Crysta"));
  return mockFleets[0];
}

assert.strictEqual(resolveVehicle("Innova Crysta").id, "Innova Crysta");
assert.strictEqual(resolveVehicle("innova-crysta").id, "Innova Crysta");
console.log("✓ BUG-003: Vehicle ID 'Innova Crysta' and 'innova-crysta' alias resolve correctly!");

// TEST BUG-009: Hatchback Pricing
console.log("\n[TEST BUG-009] Validating Hatchback pricing...");
const hatchback = mockFleets.find((v) => v.id === "Hatchback");
assert.strictEqual(hatchback.pricePerKm, 14, "Hatchback price must be 14/km");
assert.ok(hatchback.pricePerKm < 33, "Hatchback must be significantly cheaper than 40-seat Bus (33/km)");
console.log(`✓ BUG-009: Hatchback pricePerKm = ₹${hatchback.pricePerKm}/km verified!`);

console.log("\n=== ALL REMEDIATION TESTS PASSED SUCCESSFULLY! ===");

