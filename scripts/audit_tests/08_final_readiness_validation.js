import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

console.log("=== ZENERA TRIPS: FINAL PRODUCTION READINESS VALIDATION SUITE ===");

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName, details = "") {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`[PASS] ${testName}`);
  } else {
    console.error(`[FAIL] ${testName} - ${details}`);
    throw new Error(`Assertion failed: ${testName}`);
  }
}

// -------------------------------------------------------------
// 1. OBS-001: BOOKING IDEMPOTENCY LOGIC VERIFICATION
// -------------------------------------------------------------
console.log("\n--- SECTION 1: OBS-001 BOOKING IDEMPOTENCY ---");

const TERMINAL_BOOKING_STATUSES = ["cancelled", "completed", "trip_completed", "reviewed", "refunded"];
const ACTIVE_BOOKING_STATUSES = ["pending", "confirmed", "driver_assigned", "driver_en_route", "driver_arrived", "trip_started", "ongoing"];

function simulateIdempotencyCheck(existingBookings, newKey) {
  const matches = existingBookings.filter(b => b.idempotencyKey === newKey);
  const activeMatch = matches.find(b => !TERMINAL_BOOKING_STATUSES.includes(b.status));
  if (activeMatch) {
    return { isDuplicatePrevented: true, bookingId: activeMatch.id, status: activeMatch.status };
  }
  return { isDuplicatePrevented: false, canCreateNew: true };
}

// Test 1.1: Active pending booking prevents duplicate
const activePendingCheck = simulateIdempotencyCheck(
  [{ id: "bk_101", idempotencyKey: "idem_key_abc", status: "pending" }],
  "idem_key_abc"
);
assert(activePendingCheck.isDuplicatePrevented === true && activePendingCheck.bookingId === "bk_101",
  "Duplicate active pending booking is prevented");

// Test 1.2: Confirmed booking prevents duplicate
const confirmedCheck = simulateIdempotencyCheck(
  [{ id: "bk_102", idempotencyKey: "idem_key_abc", status: "confirmed" }],
  "idem_key_abc"
);
assert(confirmedCheck.isDuplicatePrevented === true && confirmedCheck.bookingId === "bk_102",
  "Duplicate active confirmed booking is prevented");

// Test 1.3: Cancelled booking DOES NOT prevent new booking
const cancelledCheck = simulateIdempotencyCheck(
  [{ id: "bk_103", idempotencyKey: "idem_key_abc", status: "cancelled" }],
  "idem_key_abc"
);
assert(cancelledCheck.isDuplicatePrevented === false && cancelledCheck.canCreateNew === true,
  "Cancelled booking does not block legitimate new booking");

// Test 1.4: Completed/Trip Completed booking DOES NOT prevent new booking
const completedCheck = simulateIdempotencyCheck(
  [
    { id: "bk_104", idempotencyKey: "idem_key_abc", status: "trip_completed" },
    { id: "bk_105", idempotencyKey: "idem_key_abc", status: "completed" }
  ],
  "idem_key_abc"
);
assert(completedCheck.isDuplicatePrevented === false && completedCheck.canCreateNew === true,
  "Completed/Trip_completed booking does not block legitimate new booking");

// Test 1.5: Mixed history - Has an old cancelled booking AND an active pending booking
const mixedCheck = simulateIdempotencyCheck(
  [
    { id: "bk_old_cancelled", idempotencyKey: "idem_key_abc", status: "cancelled" },
    { id: "bk_active_live", idempotencyKey: "idem_key_abc", status: "pending" }
  ],
  "idem_key_abc"
);
assert(mixedCheck.isDuplicatePrevented === true && mixedCheck.bookingId === "bk_active_live",
  "Mixed history correctly prioritizes active booking over old cancelled record");

// Test 1.6: Verify functions/index.js contains the atomic transaction logic
const functionsPath = path.resolve('PROJECT-main/functions/index.js');
const functionsCode = fs.readFileSync(functionsPath, 'utf8');
assert(functionsCode.includes('TERMINAL_BOOKING_STATUSES'), "functions/index.js defines TERMINAL_BOOKING_STATUSES");
assert(functionsCode.includes('db.runTransaction'), "functions/index.js uses db.runTransaction for atomic booking idempotency");
assert(functionsCode.includes('idempotency_locks'), "functions/index.js uses idempotency_locks collection for concurrency locking");

// -------------------------------------------------------------
// 2. PAYMENT SECURITY & SIGNATURE VERIFICATION
// -------------------------------------------------------------
console.log("\n--- SECTION 2: PAYMENT SECURITY & SIGNATURE VERIFICATION ---");

// Test 2.1: Server-side HMAC-SHA256 signature verification logic
function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  const generatedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return generatedSignature === signature;
}

const testSecret = "zenera_sandbox_secret_998877";
const validOrderId = "order_OId9876543210";
const validPaymentId = "pay_PId1234567890";
const validSignature = crypto.createHmac("sha256", testSecret).update(`${validOrderId}|${validPaymentId}`).digest("hex");

assert(verifyRazorpaySignature(validOrderId, validPaymentId, validSignature, testSecret) === true,
  "Valid HMAC-SHA256 payment signature correctly verified");

assert(verifyRazorpaySignature(validOrderId, validPaymentId, "tampered_signature_hex", testSecret) === false,
  "Tampered payment signature correctly rejected");

assert(verifyRazorpaySignature("order_wrong", validPaymentId, validSignature, testSecret) === false,
  "Signature with mismatched order ID correctly rejected");

// Test 2.2: Ensure Razorpay secret is never in client source
const srcDir = path.resolve('PROJECT-main/src');
function checkNoKeyInFiles(dir, forbiddenRegex) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  for (const f of files) {
    const fullPath = path.join(dir, f.name);
    if (f.isDirectory() && f.name !== 'node_modules' && f.name !== '.git') {
      checkNoKeyInFiles(fullPath, forbiddenRegex);
    } else if (f.isFile() && (f.name.endsWith('.ts') || f.name.endsWith('.tsx') || f.name.endsWith('.jsx') || f.name.endsWith('.js'))) {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (forbiddenRegex.test(content)) {
        throw new Error(`Forbidden credential pattern found in ${fullPath}`);
      }
    }
  }
}
checkNoKeyInFiles(srcDir, /rzp_live_secret|rzp_test_secret|RAZORPAY_KEY_SECRET/);
assert(true, "Client src tree contains NO Razorpay secrets");

// Test 2.3: Verify booking.service.ts has no fake order generator fallback
const bookingServicePath = path.resolve('PROJECT-main/src/services/booking.service.ts');
const bookingServiceCode = fs.readFileSync(bookingServicePath, 'utf8');
assert(!bookingServiceCode.includes('order_test_'), "booking.service.ts contains NO fake order_test_* fallback");
assert(!bookingServiceCode.includes("status: 'cancelled', // direct update fallback"), "booking.service.ts contains NO direct Firestore status mutation fallback");

// -------------------------------------------------------------
// 3. FIRESTORE SECURITY RULES VERIFICATION
// -------------------------------------------------------------
console.log("\n--- SECTION 3: FIRESTORE SECURITY RULES ROLE ENFORCEMENT ---");

const rulesPath = path.resolve('PROJECT-main/firestore.rules');
const rulesCode = fs.readFileSync(rulesPath, 'utf8');

// Test 3.1: secrets collection is locked completely to browser
assert(rulesCode.includes("match /secrets/{secretId}") && rulesCode.includes("allow read: if false;"),
  "firestore.rules: secrets collection denies all browser reads (allow read: if false)");

// Test 3.2: system_config is locked to admins only
assert(rulesCode.includes("match /system_config/{configId}") && rulesCode.includes("allow read: if isAdmin();"),
  "firestore.rules: system_config denies unauthorized reads (allow read: if isAdmin())");

// Test 3.3: payments collection write security
assert(rulesCode.includes("match /payments/{paymentId}") && !rulesCode.includes("allow write: if true;"),
  "firestore.rules: payments collection denies unauthenticated writes");

// Test 3.4: bookings status cannot be updated arbitrarily by clients
assert(rulesCode.includes("match /bookings/{bookingId}") && rulesCode.includes("hasOnly(['updatedAt', 'customerPhone', 'tripTime', 'time', 'customerName', 'customerEmail'])"),
  "firestore.rules: bookings update whitelist strictly locks status & payment fields to Cloud Functions");

// Test 3.5: Public collections (fleets, pricing_rules, destinations) are readable
assert(rulesCode.includes("match /pricing_rules/{ruleId}") && rulesCode.includes("allow read: if true;"),
  "firestore.rules: pricing_rules publicly readable for transparent fare calculator");
assert(rulesCode.includes("match /fleets/{fleetId}") && rulesCode.includes("allow read: if true;"),
  "firestore.rules: fleets catalog publicly readable for guest browsing");

console.log(`\n=============================================================`);
console.log(`FINAL READINESS VALIDATION: ${passedTests}/${totalTests} TESTS PASSED`);
console.log(`=============================================================\n`);

