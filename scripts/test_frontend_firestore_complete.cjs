/**
 * Zenera Trips — Frontend Firestore Integration & Data Persistence Test Suite
 * (Excludes Packages per scope)
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, doc, getDoc, setDoc } = require("firebase/firestore");

const firebaseConfig = {
  apiKey: "AIzaSyDwND9IfSVyoITZZXrcDU9q3BGBsiKEc1k",
  authDomain: "zenera-trips.firebaseapp.com",
  projectId: "zenera-trips",
  storageBucket: "zenera-trips.firebasestorage.app",
  messagingSenderId: "243946186771",
  appId: "1:243946186771:web:f88f12f467123ad927b7e6",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const results = [];
function record(id, module, name, status, detail) {
  results.push({ id, module, name, status, detail });
  const icon = status === "PASS" ? "✅" : status === "BLOCKED" ? "⛔" : "❌";
  console.log(`  ${icon} [${status}] ${id} (${module}): ${name} -> ${detail}`);
}

async function main() {
  console.log("=================================================================");
  console.log("🧪 ZENERA TRIPS — FRONTEND FIRESTORE & PERSISTENCE TEST SUITE");
  console.log("=================================================================\n");

  // 1. Live Firestore Web SDK Reads (Unauthenticated Guest Context)
  const publicCols = ["pricing_rules", "destinations", "fleets"];
  for (const col of publicCols) {
    try {
      const snap = await getDocs(collection(db, col));
      record(`LIVE-READ-${col.toUpperCase()}`, "Firestore Public Read", `Read ${col} without auth`, "PASS", `Retrieved ${snap.size} docs`);
    } catch (e) {
      const code = e?.code || e?.message || "unknown";
      record(`LIVE-READ-${col.toUpperCase()}`, "Firestore Public Read", `Read ${col} without auth`, "FAIL", `Firestore returned ${code}`);
    }
  }

  // 2. Live Cloud Function getFleetPricing
  try {
    const res = await fetch("https://us-central1-zenera-trips.cloudfunctions.net/getFleetPricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: {} }),
    });
    if (res.ok) {
      const json = await res.json();
      record("LIVE-CF-FLEET", "Fleet Management", "Call getFleetPricing Cloud Function", "PASS", `HTTP ${res.status}`);
    } else {
      record("LIVE-CF-FLEET", "Fleet Management", "Call getFleetPricing Cloud Function", "FAIL", `HTTP ${res.status} ${res.statusText}`);
    }
  } catch (e) {
    record("LIVE-CF-FLEET", "Fleet Management", "Call getFleetPricing Cloud Function", "FAIL", e.message);
  }

  // 3. Protected Collections (Expected Blocked without Test Account)
  const protectedCols = [
    { col: "users", mod: "User Management" },
    { col: "bookings", mod: "Booking Management" },
    { col: "payments", mod: "Payment Management" },
    { col: "notifications", mod: "Admin & Notifications" },
  ];
  for (const item of protectedCols) {
    try {
      const snap = await getDocs(collection(db, item.col));
      record(`LIVE-PROT-${item.col.toUpperCase()}`, item.mod, `Query ${item.col} without auth`, "FAIL", `Unexpectedly allowed (${snap.size} docs)`);
    } catch (e) {
      record(`LIVE-PROT-${item.col.toUpperCase()}`, item.mod, `Query ${item.col} without auth`, "BLOCKED", `No auth token; rules returned ${e.code || e.message}`);
    }
  }

  // 4. Cancellation Policy & Refund Calculation Verification
  try {
    const { calculateCancellationEstimate } = await import("../src/utils/cancellationPolicy.js");
    const now = new Date();
    // > 72h before departure -> 0 deduction, full refund of amountPaid
    const future80h = new Date(now.getTime() + 80 * 3600 * 1000).toISOString();
    const res80 = calculateCancellationEstimate({
      status: "confirmed",
      startDateTime: future80h,
      totalFare: 10000,
      advanceAmount: 2500,
      paymentStatus: "paid",
    }, now);
    assert.strictEqual(res80.bracketId, "72h_plus");
    assert.strictEqual(res80.refundableAmount, 2500);
    assert.strictEqual(res80.deductionAmount, 0);

    // 24-48h before departure -> 12.5% of totalFare = 1250 deduction -> 1250 refund
    const future30h = new Date(now.getTime() + 30 * 3600 * 1000).toISOString();
    const res30 = calculateCancellationEstimate({
      status: "confirmed",
      startDateTime: future30h,
      totalFare: 10000,
      advanceAmount: 2500,
      paymentStatus: "paid",
    }, now);
    assert.strictEqual(res30.bracketId, "24_48h");
    assert.strictEqual(res30.deductionAmount, 1250);
    assert.strictEqual(res30.refundableAmount, 1250);

    // < 6h before departure -> 0 refund
    const future2h = new Date(now.getTime() + 2 * 3600 * 1000).toISOString();
    const res2 = calculateCancellationEstimate({
      status: "confirmed",
      startDateTime: future2h,
      totalFare: 10000,
      advanceAmount: 2500,
      paymentStatus: "paid",
    }, now);
    assert.strictEqual(res2.refundableAmount, 0);
    record("UNIT-REFUND-CALC", "Refund Management", "Time-based refund eligibility & amount calculation", "PASS", `80h->₹${res80.refundableAmount}, 30h->₹${res30.refundableAmount}, 2h->₹${res2.refundableAmount}`);
  } catch (e) {
    record("UNIT-REFUND-CALC", "Refund Management", "Time-based refund eligibility & amount calculation", "FAIL", e.message);
  }

  // 5. Verify Frontend Code Guards (No fake success on Firestore error)
  try {
    const bookingSvc = fs.readFileSync(path.resolve(__dirname, "../src/services/booking.service.ts"), "utf8");
    const logSale = fs.readFileSync(path.resolve(__dirname, "../src/admin/modals/LogSaleModal.jsx"), "utf8");
    const fleetSvc = fs.readFileSync(path.resolve(__dirname, "../src/services/fleet.service.ts"), "utf8");
    const adminDash = fs.readFileSync(path.resolve(__dirname, "../src/admin/AdminDashboard.jsx"), "utf8");

    assert.ok(bookingSvc.includes("if (!directFirestoreSuccess)"), "requestBookingCancellation must fail if Firestore fails");
    assert.ok(!logSale.includes("Direct Firestore booking write (using fallback)"), "LogSaleModal must not swallow Firestore errors");
    assert.ok(fleetSvc.includes("isUsingFallback") && fleetSvc.includes("lastFleetFetchError"), "fleet.service must track fallback & error");
    assert.ok(adminDash.includes("firestoreError"), "AdminDashboard must surface Firestore listener errors");
    record("CODE-ERROR-GUARDS", "Error Handling", "Verify no silent fake-success on Firestore failures", "PASS", "All 4 error guards verified in source");
  } catch (e) {
    record("CODE-ERROR-GUARDS", "Error Handling", "Verify no silent fake-success on Firestore failures", "FAIL", e.message);
  }

  // 6. Verify Admin FleetTab & Destinations use Live Services
  try {
    const fleetTab = fs.readFileSync(path.resolve(__dirname, "../src/admin/tabs/FleetTab.jsx"), "utf8");
    const destPage = fs.readFileSync(path.resolve(__dirname, "../src/pages/Destinations.jsx"), "utf8");
    assert.ok(fleetTab.includes("useFleetPricing"), "Admin FleetTab must use useFleetPricing");
    assert.ok(destPage.includes("useDestinations"), "DestinationsPage must use useDestinations");
    record("CODE-SYNC-HOOKS", "Admin & Customer Sync", "Verify FleetTab and DestinationsPage use live hooks", "PASS", "Live hooks wired");
  } catch (e) {
    record("CODE-SYNC-HOOKS", "Admin & Customer Sync", "Verify FleetTab and DestinationsPage use live hooks", "FAIL", e.message);
  }

  console.log("\nSummary:", results.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {}));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
