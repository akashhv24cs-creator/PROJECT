const path = require('path');
const assert = require('assert');

// Test policy logic and admin calculation logic directly
const { calculateCancellationEstimate } = require('../src/utils/cancellationPolicy.js');

let passed = 0;
let total = 0;

function check(desc, actual, expected) {
  total++;
  if (actual === expected) {
    console.log(`  PASS: ${desc} === ${expected}`);
    passed++;
  } else {
    console.error(`  FAIL: ${desc} -> Expected: ${expected}, Got: ${actual}`);
    process.exitCode = 1;
  }
}

console.log("=== ZENERA TRIPS CANCELLATION & REFUND ACCURACY SUITE ===");

const departure = new Date("2026-11-20T10:00:00.000Z");

// Scenario 1: User's reported bug case (Total: 5980, Advance: 1495, 186h before departure)
{
  console.log("\n[Scenario 1: User Bug Case - ₹5,980 Total, ₹1,495 Advance, 186h before departure]");
  const reqTime = new Date(departure.getTime() - 186 * 3600 * 1000); // 186h prior
  const booking = {
    id: "BK_USER_BUG",
    status: "cancellation_requested",
    paymentStatus: "completed",
    totalFare: 5980,
    advanceAmount: 1495,
    amountPaid: 1495,
    travelDate: "2026-11-20",
    travelTime: "10:00 AM",
    departureDateTime: departure.toISOString(),
    cancellation: {
      status: "pending",
      requestedAt: reqTime.toISOString(),
      reason: "Change in travel plans",
    },
  };

  const est = calculateCancellationEstimate(booking, reqTime);
  check("Hours Remaining", est.hoursRemaining, 186);
  check("Active Bracket ID", est.activeBracket.id, "72h_plus");
  check("Cancellation Deduction", est.deductionAmount, 0);
  check("Final Refundable Amount", est.refundableAmount, 1495);
}

// Scenario 2: 100 hours before departure (72+ hours)
{
  console.log("\n[Scenario 2: 100 hours before departure]");
  const reqTime = new Date(departure.getTime() - 100 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  check("Bracket", est.bracketId, "72h_plus");
  check("Deduction", est.deductionAmount, 0);
  check("Refundable", est.refundableAmount, 1495);
}

// Scenario 3: Exactly 72 hours before departure
{
  console.log("\n[Scenario 3: Exactly 72 hours before departure]");
  const reqTime = new Date(departure.getTime() - 72 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  check("Bracket", est.bracketId, "72h_plus");
  check("Deduction", est.deductionAmount, 0);
  check("Refundable", est.refundableAmount, 1495);
}

// Scenario 4: 60 hours before departure (48–72 hours)
{
  console.log("\n[Scenario 4: 60 hours before departure]");
  const reqTime = new Date(departure.getTime() - 60 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  check("Bracket", est.bracketId, "48_72h");
  check("Deduction", est.deductionAmount, 200);
  check("Refundable (1495 - 200)", est.refundableAmount, 1295);
}

// Scenario 5: Exactly 48 hours before departure
{
  console.log("\n[Scenario 5: Exactly 48 hours before departure]");
  const reqTime = new Date(departure.getTime() - 48 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  check("Bracket", est.bracketId, "48_72h");
  check("Deduction", est.deductionAmount, 200);
  check("Refundable (1495 - 200)", est.refundableAmount, 1295);
}

// Scenario 6: 36 hours before departure (24–48 hours)
{
  console.log("\n[Scenario 6: 36 hours before departure]");
  const reqTime = new Date(departure.getTime() - 36 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  const expectedDeduct = Math.round(5980 * 0.125); // 748
  check("Bracket", est.bracketId, "24_48h");
  check("Deduction (12.5% of 5980)", est.deductionAmount, expectedDeduct);
  check("Refundable (1495 - 748)", est.refundableAmount, 1495 - expectedDeduct);
}

// Scenario 7: Exactly 24 hours before departure
{
  console.log("\n[Scenario 7: Exactly 24 hours before departure]");
  const reqTime = new Date(departure.getTime() - 24 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  const expectedDeduct = Math.round(5980 * 0.125);
  check("Bracket", est.bracketId, "24_48h");
  check("Deduction (12.5% of 5980)", est.deductionAmount, expectedDeduct);
  check("Refundable (1495 - 748)", est.refundableAmount, 1495 - expectedDeduct);
}

// Scenario 8: 18 hours before departure (12–24 hours)
{
  console.log("\n[Scenario 8: 18 hours before departure]");
  const reqTime = new Date(departure.getTime() - 18 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  const expectedDeduct = Math.round(5980 * 0.1875); // 1121
  check("Bracket", est.bracketId, "12_24h");
  check("Deduction (18.75% of 5980)", est.deductionAmount, expectedDeduct);
  check("Refundable (1495 - 1121)", est.refundableAmount, 1495 - expectedDeduct);
}

// Scenario 9: Exactly 12 hours before departure
{
  console.log("\n[Scenario 9: Exactly 12 hours before departure]");
  const reqTime = new Date(departure.getTime() - 12 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  const expectedDeduct = Math.round(5980 * 0.1875);
  check("Bracket", est.bracketId, "12_24h");
  check("Deduction (18.75% of 5980)", est.deductionAmount, expectedDeduct);
  check("Refundable (1495 - 1121)", est.refundableAmount, 1495 - expectedDeduct);
}

// Scenario 10: 5 hours before departure (Less than 12 hours)
{
  console.log("\n[Scenario 10: 5 hours before departure]");
  const reqTime = new Date(departure.getTime() - 5 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    advanceAmount: 1495,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  const expectedDeduct = Math.round(5980 * 0.25); // 1495
  check("Bracket", est.bracketId, "under_12h");
  check("Deduction (25% of 5980)", est.deductionAmount, expectedDeduct);
  check("Refundable (1495 - 1495)", est.refundableAmount, 0);
}

// Scenario 11: Fully Paid Booking (Total: 5980, Paid: 5980, 5h before departure)
{
  console.log("\n[Scenario 11: Fully Paid Booking - 5h before departure]");
  const reqTime = new Date(departure.getTime() - 5 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    amountPaid: 5980,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  const expectedDeduct = Math.round(5980 * 0.25); // 1495
  check("Bracket", est.bracketId, "under_12h");
  check("Deduction (25% of 5980)", est.deductionAmount, expectedDeduct);
  check("Refundable (5980 - 1495)", est.refundableAmount, 5980 - 1495);
}

// Scenario 12: Unpaid Booking (Total: 5980, Paid: 0)
{
  console.log("\n[Scenario 12: Unpaid Booking]");
  const reqTime = new Date(departure.getTime() - 50 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    amountPaid: 0,
    status: "pending",
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  check("Refundable", est.refundableAmount, 0);
}

// Scenario 13: Partial payment where deduction exceeds payment (Paid: 500, Deduction: 1495)
{
  console.log("\n[Scenario 13: Deduction exceeds payment (No negative refund)]");
  const reqTime = new Date(departure.getTime() - 5 * 3600 * 1000);
  const booking = {
    totalFare: 5980,
    amountPaid: 500,
    departureDateTime: departure.toISOString(),
    cancellationRequestedAt: reqTime.toISOString(),
  };
  const est = calculateCancellationEstimate(booking, reqTime);
  check("Deduction", est.deductionAmount, 1495);
  check("Refundable cannot be negative", est.refundableAmount, 0);
}

console.log(`\n======================================================`);
console.log(`TOTAL SCENARIOS CHECKED: ${total}`);
console.log(`PASSED: ${passed}/${total} (${Math.round((passed / total) * 100)}%)`);
console.log(`======================================================`);

if (passed !== total) {
  process.exit(1);
}

