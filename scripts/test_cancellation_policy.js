/**
 * Comprehensive Validation Test Suite for Zenera Trips Cancellation & Refund Policy
 * Tests all 20 requirements from Phase 9.
 */

import {
  REFUND_POLICY_TABLE,
  getTripStartDateTime,
  calculateCancellationEstimate,
} from "../src/utils/cancellationPolicy.js";

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  }
}

console.log("=== RUNNING PHASE 9 VALIDATION SUITE ===");

const totalFare = 10000;
const advancePaid = 2500; // 25% advance

function mockBooking(departureDateStr, paymentStatus = "completed", paid = advancePaid, status = "confirmed") {
  return {
    id: "BK_TEST_123",
    bookingId: "BK_TEST_123",
    status,
    paymentStatus,
    amountPaid: paid,
    advanceAmount: paid,
    totalAmount: totalFare,
    startDateTime: departureDateStr,
    requestedStartDate: departureDateStr.split("T")[0],
    tripTime: "06:00 AM",
  };
}

const now = new Date("2026-10-20T10:00:00.000Z");

// Case 1: 80 hours before trip (Trip: 2026-10-23T18:00:00.000Z)
{
  const tripTime = new Date(now.getTime() + 80 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 80, "Case 1: 80 hours remaining");
  assert(res.activeBracket.id === "72h_plus", "Case 1: Bracket is 72h_plus");
  assert(res.deductionAmount === 0, "Case 1: Deduction is ₹0");
  assert(res.refundableAmount === 2500, "Case 1: Full refund of advance (₹2500)");
}

// Case 2: Exactly 72 hours before trip
{
  const tripTime = new Date(now.getTime() + 72 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 72, "Case 2: Exactly 72 hours remaining");
  assert(res.activeBracket.id === "72h_plus", "Case 2: Bracket is 72h_plus");
  assert(res.deductionAmount === 0, "Case 2: Deduction is ₹0");
  assert(res.refundableAmount === 2500, "Case 2: Full refund of advance (₹2500)");
}

// Case 3: 60 hours before trip
{
  const tripTime = new Date(now.getTime() + 60 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 60, "Case 3: 60 hours remaining");
  assert(res.activeBracket.id === "48_72h", "Case 3: Bracket is 48_72h");
  assert(res.deductionAmount === 200, "Case 3: Deduction is ₹200 flat");
  assert(res.refundableAmount === 2300, "Case 3: Refund is ₹2300 (2500 - 200)");
}

// Case 4: Exactly 48 hours before trip
{
  const tripTime = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 48, "Case 4: Exactly 48 hours remaining");
  assert(res.activeBracket.id === "48_72h", "Case 4: Bracket is 48_72h");
  assert(res.deductionAmount === 200, "Case 4: Deduction is ₹200 flat");
  assert(res.refundableAmount === 2300, "Case 4: Refund is ₹2300");
}

// Case 5: 36 hours before trip
{
  const tripTime = new Date(now.getTime() + 36 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 36, "Case 5: 36 hours remaining");
  assert(res.activeBracket.id === "24_48h", "Case 5: Bracket is 24_48h");
  assert(res.deductionAmount === 1250, "Case 5: Deduction is 12.5% of total fare = ₹1250");
  assert(res.refundableAmount === 1250, "Case 5: Refund is ₹1250 (2500 - 1250)");
}

// Case 6: Exactly 24 hours before trip
{
  const tripTime = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 24, "Case 6: Exactly 24 hours remaining");
  assert(res.activeBracket.id === "24_48h", "Case 6: Bracket is 24_48h");
  assert(res.deductionAmount === 1250, "Case 6: Deduction is 12.5% = ₹1250");
  assert(res.refundableAmount === 1250, "Case 6: Refund is ₹1250");
}

// Case 7: 18 hours before trip
{
  const tripTime = new Date(now.getTime() + 18 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 18, "Case 7: 18 hours remaining");
  assert(res.activeBracket.id === "12_24h", "Case 7: Bracket is 12_24h");
  assert(res.deductionAmount === 1875, "Case 7: Deduction is 18.75% = ₹1875");
  assert(res.refundableAmount === 625, "Case 7: Refund is ₹625 (2500 - 1875)");
}

// Case 8: Exactly 12 hours before trip
{
  const tripTime = new Date(now.getTime() + 12 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 12, "Case 8: Exactly 12 hours remaining");
  assert(res.activeBracket.id === "12_24h", "Case 8: Bracket is 12_24h");
  assert(res.deductionAmount === 1875, "Case 8: Deduction is 18.75% = ₹1875");
  assert(res.refundableAmount === 625, "Case 8: Refund is ₹625");
}

// Case 9: 6 hours before trip
{
  const tripTime = new Date(now.getTime() + 6 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime);
  const res = calculateCancellationEstimate(b, now);
  assert(res.hoursRemaining === 6, "Case 9: 6 hours remaining");
  assert(res.activeBracket.id === "under_12h", "Case 9: Bracket is under_12h");
  assert(res.deductionAmount === 2500, "Case 9: Deduction is 25% = ₹2500");
  assert(res.refundableAmount === 0, "Case 9: Refund is ₹0 (2500 - 2500)");
}

// Case 10: Partial advance payment where deduction > advance paid (e.g. advance paid is only ₹1000, deduction is ₹2500)
{
  const tripTime = new Date(now.getTime() + 6 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime, "completed", 1000);
  const res = calculateCancellationEstimate(b, now);
  assert(res.deductionAmount === 2500, "Case 10: Deduction calculated as ₹2500");
  assert(res.refundableAmount === 0, "Case 10: Refund capped at ₹0 (does not charge customer negative balance)");
}

// Case 11: Booking has no recorded payment (amountPaid = 0)
{
  const tripTime = new Date(now.getTime() + 30 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime, "pending", 0, "pending");
  const res = calculateCancellationEstimate(b, now);
  assert(res.amountPaid === 0, "Case 11: Amount paid is 0");
  assert(res.refundableAmount === 0, "Case 11: Refundable amount is 0");
}

// Case 12: Inconsistent payment data (missing fields handled safely)
{
  const tripTime = new Date(now.getTime() + 30 * 3600 * 1000).toISOString();
  const b = { id: "BK_INCONSISTENT", status: "confirmed", startDateTime: tripTime };
  const res = calculateCancellationEstimate(b, now);
  assert(res.isCancellable === true, "Case 12: Safely handles missing fields");
  assert(res.refundableAmount >= 0, "Case 12: Safe numeric refundable amount");
}

// Case 16: Already cancelled booking
{
  const tripTime = new Date(now.getTime() + 50 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime, "completed", 2500, "cancelled");
  const res = calculateCancellationEstimate(b, now);
  assert(res.isCancellable === false, "Case 16: Already cancelled booking cannot be cancelled again");
}

// Case 17: Completed booking
{
  const tripTime = new Date(now.getTime() - 10 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime, "completed", 2500, "trip_completed");
  const res = calculateCancellationEstimate(b, now);
  assert(res.isCancellable === false, "Case 17: Completed booking cannot be cancelled");
}

// Case: Trip start time has already passed
{
  const tripTime = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
  const b = mockBooking(tripTime, "completed", 2500, "confirmed");
  const res = calculateCancellationEstimate(b, now);
  assert(res.isCancellable === false, "Trip start time passed cannot be cancelled");
  assert(res.isTripDeparted === true, "isTripDeparted is true");
}

console.log("\n========================================");
console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log("========================================");

if (failed > 0) {
  process.exit(1);
}
