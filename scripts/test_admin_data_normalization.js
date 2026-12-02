import assert from "node:assert";
import {
  normalizeAdminBooking,
  normalizeAdminPayment,
  calculateRefundPolicyEstimate,
  calculateDashboardStatistics,
  groupCustomerProfiles,
  formatINR,
} from "../src/admin/services/adminData.service.js";

console.log("=== RUNNING ADMIN DATA NORMALIZATION TESTS ===\n");

// 1. Inconsistent fields normalization test
console.log("[TEST 1] Normalizing diverse booking document structures...");
const webDoc = {
  bookingId: "ZEN-WEB-001",
  userId: "user_123",
  customerName: "Arun Sharma",
  customerPhone: "+91 9876543210",
  customerEmail: "arun@example.com",
  startLocation: "Indiranagar, Bangalore",
  majorDestinations: ["Coorg", "Madikeri"],
  vehicleType: "Innova Crysta",
  requestedStartDate: "2026-11-20T06:00:00.000Z",
  totalFare: 14500,
  advanceAmount: 3625,
  status: "confirmed",
  paymentStatus: "completed",
};

const normalizedWeb = normalizeAdminBooking("ZEN-WEB-001", webDoc);
assert.strictEqual(normalizedWeb.bookingId, "ZEN-WEB-001");
assert.strictEqual(normalizedWeb.customerName, "Arun Sharma");
assert.strictEqual(normalizedWeb.customerPhone, "+91 9876543210");
assert.strictEqual(normalizedWeb.pickupLocation, "Indiranagar, Bangalore");
assert.strictEqual(normalizedWeb.destination, "Coorg");
assert.strictEqual(normalizedWeb.totalFare, 14500);
assert.strictEqual(normalizedWeb.advanceAmount, 3625);
assert.strictEqual(normalizedWeb.balanceDue, 10875);
assert.strictEqual(normalizedWeb.status, "confirmed");
console.log("✓ Web document normalized correctly!");

// Mobile app doc with alternative keys
const mobileDoc = {
  id: "ZEN-MOB-002",
  uid: "user_456",
  name: "Priya Nair",
  contact: "9845012345",
  email: "priya@gmail.com",
  origin: "Whitefield",
  destination: "Ooty",
  vehicleName: "Etios Sedan",
  travelDate: "2026-11-25",
  tripTime: "07:30 AM",
  amount: 9800,
  advancePaymentAmount: 2450,
  bookingStatus: "pending",
};

const normalizedMobile = normalizeAdminBooking("ZEN-MOB-002", mobileDoc);
assert.strictEqual(normalizedMobile.bookingId, "ZEN-MOB-002");
assert.strictEqual(normalizedMobile.customerName, "Priya Nair");
assert.strictEqual(normalizedMobile.customerPhone, "9845012345");
assert.strictEqual(normalizedMobile.customerEmail, "priya@gmail.com");
assert.strictEqual(normalizedMobile.pickupLocation, "Whitefield");
assert.strictEqual(normalizedMobile.destination, "Ooty");
assert.strictEqual(normalizedMobile.totalFare, 9800);
assert.strictEqual(normalizedMobile.advanceAmount, 2450);
assert.strictEqual(normalizedMobile.status, "pending");
console.log("✓ Mobile app document with alias fields normalized correctly!");

// Direct Operator Sale Doc
const directDoc = {
  bookingId: "ZEN-DIR-003",
  customerName: "Vikram Reddy",
  customerPhone: "9988776655",
  startLocation: "Bangalore",
  destination: "Chikmagalur",
  seats: 4,
  bookingChannel: "WhatsApp",
  fare: 11200,
  status: "confirmed",
  isDirectSale: true,
};

const normalizedDirect = normalizeAdminBooking("ZEN-DIR-003", directDoc);
assert.strictEqual(normalizedDirect.customerName, "Vikram Reddy");
assert.strictEqual(normalizedDirect.bookingSource, "WhatsApp");
assert.strictEqual(normalizedDirect.isDirectSale, true);
assert.strictEqual(normalizedDirect.passengers, 4);
assert.strictEqual(normalizedDirect.totalFare, 11200);
console.log("✓ Direct operator sale normalized correctly!");

// 2. Cancellation Refund Policy Tests
console.log("\n[TEST 2] Testing authoritative cancellation refund estimates...");
// Future trip in 100 hours (>72h): 100% refund
const futureTrip = {
  travelDate: new Date(Date.now() + 100 * 3600 * 1000).toISOString(),
  travelTime: "06:00 AM",
  totalFare: 10000,
  advanceAmount: 2500,
  paymentStatus: "completed",
  status: "confirmed",
};
const refund100 = calculateRefundPolicyEstimate(futureTrip);
assert.strictEqual(refund100.deductionAmount, 0, ">72h deduction should be 0");
assert.strictEqual(refund100.eligibleRefund, 2500, ">72h refund should be full collected amount");

// Trip in 60 hours (48-72h): ₹200 deduction
const trip60 = {
  travelDate: new Date(Date.now() + 60 * 3600 * 1000).toISOString(),
  travelTime: "06:00 AM",
  totalFare: 10000,
  advanceAmount: 2500,
  paymentStatus: "completed",
  status: "confirmed",
};
const refund60 = calculateRefundPolicyEstimate(trip60);
assert.strictEqual(refund60.deductionAmount, 200, "48-72h deduction should be 200");
assert.strictEqual(refund60.eligibleRefund, 2300, "48-72h refund should be 2500 - 200 = 2300");

// Trip in 30 hours (24-48h): 12.5% of total fare deducted
const trip30 = {
  travelDate: new Date(Date.now() + 30 * 3600 * 1000).toISOString(),
  travelTime: "06:00 AM",
  totalFare: 10000,
  advanceAmount: 2500,
  paymentStatus: "completed",
  status: "confirmed",
};
const refund30 = calculateRefundPolicyEstimate(trip30);
assert.strictEqual(refund30.deductionAmount, 1250, "24-48h deduction should be 12.5% of 10000 = 1250");
assert.strictEqual(refund30.eligibleRefund, 1250, "24-48h refund should be 2500 - 1250 = 1250");
console.log("✓ Cancellation policy calculations verified across time brackets!");

// 3. Verified Revenue & Statistics Calculation
console.log("\n[TEST 3] Testing Dashboard Statistics & Zero-Fabrication Revenue...");
const testBookings = [
  normalizedWeb, // confirmed, paid advance ₹3625
  normalizedMobile, // pending, unpaid -> MUST NOT BE IN REVENUE
  normalizedDirect, // confirmed direct sale, ₹11200
  {
    id: "ZEN-CAN-004",
    bookingId: "ZEN-CAN-004",
    status: "cancelled",
    totalFare: 8000,
    advanceAmount: 2000,
    paymentStatus: "refunded",
    cancellation: {
      status: "approved",
      refundStatus: "completed",
      refundAmount: 1800,
    },
  },
];

const testPayments = [
  {
    id: "pay_1",
    bookingId: "ZEN-WEB-001",
    amount: 3625,
    status: "completed",
    refundStatus: "none",
  },
  {
    id: "pay_cancelled",
    bookingId: "ZEN-CAN-004",
    amount: 2000,
    status: "completed",
    refundStatus: "completed",
    refundAmount: 1800,
  },
];

const stats = calculateDashboardStatistics(testBookings, testPayments);
assert.strictEqual(stats.totalBookings, 4);
assert.strictEqual(stats.confirmedCount, 2);
assert.strictEqual(stats.pendingCount, 1);
assert.strictEqual(stats.cancelledCount, 1);
// Revenue: pay_1 (3625) + pay_cancelled (2000) + normalizedDirect (11200) - refund (1800) = 15025
// And normalizedMobile (9800 unpaid) is EXCLUDED!
assert.strictEqual(stats.totalRevenue, 15025, `Expected verified revenue 15025, got ${stats.totalRevenue}`);
console.log("✓ Revenue verified: Unpaid bookings safely excluded, refunds properly subtracted!");

// 4. Customer Profile Aggregation Test
console.log("\n[TEST 4] Testing Customer Profile Aggregation...");
const customers = groupCustomerProfiles(testBookings);
assert.strictEqual(customers.length, 4);
const arun = customers.find((c) => c.name === "Arun Sharma");
assert.ok(arun, "Arun Sharma should be found in customers");
assert.strictEqual(arun.totalBookings, 1);
assert.strictEqual(arun.totalPaidAmount, 3625);
console.log("✓ Customer profiles aggregated accurately with real trip history!");

// 5. Total Fare Chain Priority & TotalEstimate Fallback Test
console.log("\n[TEST 5] Testing Total Fare Priority: totalFare -> totalAmount -> totalEstimate -> estimatedFare -> fare...");
const fareDocEstimate = {
  bookingId: "ZEN-EST-005",
  totalEstimate: 23620,
  estimatedFare: 22400,
  fare: 21000,
};
const normalizedEstimate = normalizeAdminBooking("ZEN-EST-005", fareDocEstimate);
assert.strictEqual(normalizedEstimate.totalFare, 23620, "Should prioritize totalEstimate over estimatedFare and fare");

const fareDocLegacy = {
  bookingId: "ZEN-LEG-006",
  estimatedFare: 18500,
  fare: 17000,
};
const normalizedLegacy = normalizeAdminBooking("ZEN-LEG-006", fareDocLegacy);
assert.strictEqual(normalizedLegacy.totalFare, 18500, "Should pick estimatedFare when totalFare/totalAmount/totalEstimate are absent");
console.log("✓ Total fare priority hierarchy verified!");

// 6. Legacy Flat Cancellation Fields Test
console.log("\n[TEST 6] Testing Legacy Flat Cancellation Fields Normalization...");
const legacyCancelDoc = {
  bookingId: "ZEN-CANC-007",
  status: "cancellation_requested",
  cancellationReason: "Change of travel dates by family",
  cancellationRequestedAt: "2026-11-06T07:53:28.205Z",
  cancellationRequestedBy: "user_789",
};
const normalizedFlatCancel = normalizeAdminBooking("ZEN-CANC-007", legacyCancelDoc);
assert.strictEqual(normalizedFlatCancel.status, "cancellation_requested", "Status must remain cancellation_requested");
assert.ok(normalizedFlatCancel.cancellation, "Cancellation object must be created from flat fields");
assert.strictEqual(normalizedFlatCancel.cancellation.status, "pending", "Cancellation status must be pending");
assert.strictEqual(normalizedFlatCancel.cancellation.reason, "Change of travel dates by family");
assert.strictEqual(normalizedFlatCancel.cancellation.requestedAt, "2026-11-06T07:53:28.205Z");
assert.strictEqual(normalizedFlatCancel.cancellation.requestedBy, "user_789");
console.log("✓ Legacy flat cancellation fields converted and normalized seamlessly!");

// 7. Customer Information Join Test (booking.userId === user.uid)
console.log("\n[TEST 7] Testing Customer Information Join from usersMap...");
const usersMap = {
  "user_join_999": {
    uid: "user_join_999",
    name: "Veeresh Kumar",
    phone: "7019211758",
    email: "veeresh@zeneratrips.com",
  },
};
const bookingWithoutCustomer = {
  bookingId: "ZEN-JOIN-008",
  userId: "user_join_999",
  startLocation: "Bangalore",
  destination: "Mysore",
  totalFare: 5500,
};
const normalizedJoinedBooking = normalizeAdminBooking("ZEN-JOIN-008", bookingWithoutCustomer, usersMap);
assert.strictEqual(normalizedJoinedBooking.customerName, "Veeresh Kumar", "Customer name should be joined from usersMap");
assert.strictEqual(normalizedJoinedBooking.customerPhone, "7019211758", "Customer phone should be joined from usersMap");
assert.strictEqual(normalizedJoinedBooking.customerEmail, "veeresh@zeneratrips.com", "Customer email should be joined from usersMap");
console.log("✓ Customer details successfully joined from users collection using booking.userId!");

// 8. Payment Status Normalization ("paid" vs "completed") & Refunds
console.log("\n[TEST 8] Testing Payment Statuses ('paid', 'completed') and Refund Deductions...");
const paidPaymentDoc = {
  paymentId: "pay_live_01",
  bookingId: "ZEN-PAID-010",
  amount: 4500,
  status: "paid", // Live Firestore format
};
const normalizedPaidPayment = normalizeAdminPayment("pay_live_01", paidPaymentDoc);
assert.strictEqual(normalizedPaidPayment.status, "completed", "Status 'paid' should normalize to 'completed'");
assert.strictEqual(normalizedPaidPayment.isSuccessful, true, "isSuccessful should be true");
assert.strictEqual(normalizedPaidPayment.amount, 4500);

const testBookingsWithPendingCancel = [
  normalizedWeb, // confirmed
  normalizedFlatCancel, // cancellation_requested -> MUST NOT BE IN cancelledCount
  normalizedJoinedBooking, // pending
];
const testPaymentsWithPaid = [
  normalizedPaidPayment,
  {
    id: "pay_refunded",
    bookingId: "ZEN-REF-011",
    amount: 3000,
    status: "completed",
    refundStatus: "completed",
    refundAmount: 2500,
  },
];
const stats2 = calculateDashboardStatistics(testBookingsWithPendingCancel, testPaymentsWithPaid);
assert.strictEqual(stats2.cancelledCount, 0, "cancellation_requested must NOT be counted as cancelled");
assert.strictEqual(stats2.pendingCancellationsCount, 1, "cancellation_requested must be in pending cancellations");
assert.strictEqual(stats2.grossCollected, 4500 + 3000 + 3625);
assert.strictEqual(stats2.totalRefunds, 2500);
assert.strictEqual(stats2.totalRevenue, (4500 + 3000 + 3625) - 2500);
console.log("✓ Payment normalization, refund deduction, and pending cancellation isolation verified!");

console.log("\n=== ALL ADMIN DATA NORMALIZATION TESTS PASSED! ===");

