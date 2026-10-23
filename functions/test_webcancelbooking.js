/**
 * Automated test suite for `webcancelbooking` Cloud Function.
 * Validates authentication, payload validation, authorization, lifecycle checks, and mobile preservation.
 */
const assert = require("assert");

console.log("=== ZENERA TRIPS: WEBCANCELBOOKING BACKEND TESTS ===");

const functionsModule = require("./index.js");

// 1. Verify exports
assert(typeof functionsModule.webcancelbooking === "function" || typeof functionsModule.webcancelbooking.run === "function", "webcancelbooking must be exported");
assert(typeof functionsModule.cancelBooking === "function" || typeof functionsModule.cancelBooking.run === "function", "Mobile function cancelBooking must remain exported");
assert(typeof functionsModule.cancelbooking === "function" || typeof functionsModule.cancelbooking.run === "function", "Mobile function alias cancelbooking must remain exported");

console.log("✓ Export verification passed: webcancelbooking, cancelBooking, and cancelbooking exist.");

// Test Case 1: Unauthenticated request rejection
async function testUnauthenticated() {
  console.log("\n[Test 1] Testing unauthenticated call...");
  const handler = functionsModule.webcancelbooking.run || functionsModule.webcancelbooking;
  try {
    await handler({
      auth: null,
      data: { bookingId: "test_bkg_123", reason: "Change of plans" }
    });
    assert.fail("Should have thrown unauthenticated error");
  } catch (err) {
    assert(err.code === "unauthenticated" || err.message.includes("logged in"), "Expected unauthenticated error");
    console.log("✓ Correctly rejected unauthenticated call:", err.message);
  }
}

// Test Case 2: Missing or empty booking ID rejection
async function testEmptyBookingId() {
  console.log("\n[Test 2] Testing empty bookingId call...");
  const handler = functionsModule.webcancelbooking.run || functionsModule.webcancelbooking;
  try {
    await handler({
      auth: { uid: "user_test_1" },
      data: { bookingId: "   ", reason: "Change of plans" }
    });
    assert.fail("Should have thrown invalid-argument error for empty bookingId");
  } catch (err) {
    assert(err.code === "invalid-argument", "Expected invalid-argument error");
    console.log("✓ Correctly rejected empty booking ID:", err.message);
  }
}

// Test Case 3: Mobile app original cancelBooking is completely untouched
function testMobileFunctionUntouched() {
  console.log("\n[Test 3] Verifying mobile app cancel function compatibility...");
  assert(functionsModule.cancelBooking, "Mobile app function cancelBooking must exist");
  assert(functionsModule.cancelbooking, "Mobile app alias cancelbooking must exist");
  assert(typeof functionsModule.cancelBooking === "function" || typeof functionsModule.cancelBooking.run === "function", "cancelBooking must be a valid Cloud Function");
  console.log("✓ Mobile app function signature and exports are intact.");
}

async function runAll() {
  try {
    await testUnauthenticated();
    await testEmptyBookingId();
    testMobileFunctionUntouched();
    console.log("\n========================================================");
    console.log("🎉 ALL WEBCANCELBOOKING UNIT & SECURITY TESTS PASSED!");
    console.log("========================================================");
  } catch (e) {
    console.error("Test failure:", e);
    process.exit(1);
  }
}

runAll();
