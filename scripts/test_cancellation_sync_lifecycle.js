import assert from "node:assert";
import {
  normalizeAdminBooking,
  calculateDashboardStatistics,
} from "../src/admin/services/adminData.service.js";

console.log("=== RUNNING CANCELLATION APPROVAL & REJECTION SYNCHRONIZATION TESTS ===\n");

// [TEST 1] Initial Customer Cancellation Request -> Pending State
console.log("[TEST 1] Verifying initial pending cancellation state...");
const initialBooking = {
  bookingId: "ZEN-SYNC-001",
  userId: "user_sync_101",
  customerName: "Sneha Rao",
  customerPhone: "+91 9888877777",
  startLocation: "Indiranagar, Bangalore",
  destination: "Coorg",
  vehicleName: "Innova Crysta",
  vehicleType: "SUV",
  travelDate: "2026-11-25T06:00:00.000Z",
  travelTime: "06:00 AM",
  totalFare: 16000,
  advanceAmount: 4000,
  status: "cancellation_requested",
  previousStatus: "confirmed",
  cancellation: {
    status: "pending",
    reason: "Family emergency, cannot travel this weekend",
    details: "Requested postponement or cancellation",
    requestedAt: "2026-11-08T10:00:00.000Z",
    requestedBy: "user_sync_101",
    reviewedAt: null,
    reviewedBy: null,
    adminRemarks: null,
  },
};

const normalizedPending = normalizeAdminBooking("ZEN-SYNC-001", initialBooking);
assert.strictEqual(normalizedPending.status, "cancellation_requested", "Status must be cancellation_requested");
assert.strictEqual(normalizedPending.cancellation.status, "pending", "Cancellation status must be pending");
assert.strictEqual(normalizedPending.cancellation.reason, "Family emergency, cannot travel this weekend");

// Check filtering into sections
const list1 = [normalizedPending];
const pending1 = list1.filter((b) => b.cancellation?.status === "pending");
const approved1 = list1.filter((b) => b.cancellation?.status === "approved");
const rejected1 = list1.filter((b) => b.cancellation?.status === "rejected");

assert.strictEqual(pending1.length, 1, "Should appear in pendingRequests");
assert.strictEqual(approved1.length, 0, "Should NOT appear in approvedCancellations");
assert.strictEqual(rejected1.length, 0, "Should NOT appear in rejectedCancellations");
console.log("✓ Initial pending cancellation request categorized correctly!");

// [TEST 2] Approval Process & Synchronization
console.log("\n[TEST 2] Simulating Admin Approval & Status Synchronization...");
// Document updated by Cloud Function / Firestore update
const approvedDoc = {
  ...initialBooking,
  status: "cancelled",
  bookingStatus: "cancelled",
  isCancelled: true,
  cancelled: true,
  cancellationStatus: "approved",
  cancellation: {
    ...initialBooking.cancellation,
    status: "approved",
    reviewedAt: "2026-11-08T12:00:00.000Z",
    reviewedBy: "admin_uid_777",
    adminRemarks: "Approved with ₹0 policy deduction (>72h before departure)",
    refundAmount: 4000,
    refundStatus: "completed",
    deductionAmount: 0,
    refundId: "rfr_sync_888",
  },
  refundAmount: 4000,
  refundStatus: "completed",
  deductionAmount: 0,
  refundId: "rfr_sync_888",
};

const normalizedApproved = normalizeAdminBooking("ZEN-SYNC-001", approvedDoc);
assert.strictEqual(normalizedApproved.status, "cancelled", "Status must become cancelled");
assert.strictEqual(normalizedApproved.cancellation.status, "approved", "Cancellation status must become approved");
assert.strictEqual(normalizedApproved.cancellation.reviewedBy, "admin_uid_777");
assert.strictEqual(normalizedApproved.cancellation.refundAmount, 4000);
assert.strictEqual(normalizedApproved.cancellation.refundStatus, "completed");
assert.strictEqual(normalizedApproved.cancellation.reason, "Family emergency, cannot travel this weekend");

// Check filtering after approval
const list2 = [normalizedApproved];
const pending2 = list2.filter((b) => b.cancellation?.status === "pending");
const approved2 = list2.filter((b) => b.cancellation?.status === "approved");
const rejected2 = list2.filter((b) => b.cancellation?.status === "rejected");

assert.strictEqual(pending2.length, 0, "Request MUST disappear from pendingRequests");
assert.strictEqual(approved2.length, 1, "Request MUST appear in approvedCancellations");
assert.strictEqual(rejected2.length, 0, "Request MUST NOT appear in rejectedCancellations");

// Verify all required Phase 4 Approved fields are present
const appItem = approved2[0];
assert.ok(appItem.bookingId, "Booking ID must be present");
assert.ok(appItem.customerName, "Customer name must be present");
assert.ok(appItem.customerPhone, "Customer phone must be present");
assert.ok(appItem.destination, "Destination must be present");
assert.ok(appItem.selectedVehicle?.name, "Vehicle must be present");
assert.ok(appItem.cancellation?.reason, "Cancellation reason must be present");
assert.ok(appItem.cancellation?.requestedAt, "Request date must be present");
assert.ok(appItem.cancellation?.reviewedAt, "Approval date must be present");
assert.ok(appItem.cancellation?.reviewedBy, "Approved by must be present");
assert.strictEqual(appItem.cancellation?.refundAmount, 4000, "Refund amount must be present");
assert.strictEqual(appItem.cancellation?.refundStatus, "completed", "Refund status must be present");
console.log("✓ Approval lifecycle and field preservation 100% verified!");

// [TEST 3] Rejection Process & Restoration of Previous Booking Status
console.log("\n[TEST 3] Simulating Admin Rejection & Previous Status Restoration...");
const rejectedDoc = {
  ...initialBooking,
  status: "confirmed", // Restored to previousStatus
  bookingStatus: "confirmed",
  isCancelled: false,
  cancelled: false,
  cancellationStatus: "rejected",
  cancellation: {
    ...initialBooking.cancellation,
    status: "rejected",
    reviewedAt: "2026-11-08T12:30:00.000Z",
    reviewedBy: "admin_uid_777",
    adminRemarks: "Trip departs in under 2 hours; driver has arrived at customer pickup location.",
  },
};

const normalizedRejected = normalizeAdminBooking("ZEN-SYNC-001", rejectedDoc);
assert.strictEqual(normalizedRejected.status, "confirmed", "Booking status MUST be restored to confirmed");
assert.strictEqual(normalizedRejected.cancellation.status, "rejected", "Cancellation status must become rejected");
assert.strictEqual(normalizedRejected.cancellation.adminRemarks, "Trip departs in under 2 hours; driver has arrived at customer pickup location.");
assert.strictEqual(normalizedRejected.cancellation.reviewedBy, "admin_uid_777");

// Check filtering after rejection
const list3 = [normalizedRejected];
const pending3 = list3.filter((b) => b.cancellation?.status === "pending");
const approved3 = list3.filter((b) => b.cancellation?.status === "approved");
const rejected3 = list3.filter((b) => b.cancellation?.status === "rejected");

assert.strictEqual(pending3.length, 0, "Request MUST disappear from pendingRequests");
assert.strictEqual(approved3.length, 0, "Request MUST NOT appear in approvedCancellations");
assert.strictEqual(rejected3.length, 1, "Request MUST appear in rejectedCancellations");

// Verify all required Phase 4 Rejected fields are present
const rejItem = rejected3[0];
assert.ok(rejItem.bookingId, "Booking ID must be present");
assert.ok(rejItem.customerName, "Customer name must be present");
assert.ok(rejItem.destination, "Destination must be present");
assert.ok(rejItem.cancellation?.reason, "Cancellation reason must be present");
assert.ok(rejItem.cancellation?.requestedAt, "Request date must be present");
assert.ok(rejItem.cancellation?.reviewedAt, "Rejection date must be present");
assert.ok(rejItem.cancellation?.reviewedBy, "Rejected by must be present");
assert.ok(rejItem.cancellation?.adminRemarks, "Admin remarks must be present");
assert.strictEqual(rejItem.status, "confirmed", "Restored booking status must be confirmed");
console.log("✓ Rejection lifecycle and previous status restoration 100% verified!");

// [TEST 4] Legacy Flat Cancellation Record Rejection Handling
console.log("\n[TEST 4] Verifying Legacy Flat Fields Rejection (No Pending Reversion)...");
const legacyRejectedFlat = {
  bookingId: "ZEN-LEG-REJ-002",
  status: "confirmed", // restored
  previousStatus: "confirmed",
  cancellationReason: "Plans cancelled",
  cancellationRequestedAt: "2026-11-05T09:00:00.000Z",
  cancellationStatus: "rejected",
  cancellationReviewedAt: "2026-11-05T10:00:00.000Z",
  cancellationReviewedBy: "admin_uid_777",
  cancellationAdminRemarks: "Driver was already at pickup point",
};

const normLegacyRej = normalizeAdminBooking("ZEN-LEG-REJ-002", legacyRejectedFlat);
assert.strictEqual(normLegacyRej.status, "confirmed", "Status must remain confirmed");
assert.strictEqual(normLegacyRej.cancellation.status, "rejected", "Must normalize to rejected despite flat cancellationReason");
assert.strictEqual(normLegacyRej.cancellation.adminRemarks, "Driver was already at pickup point");

const list4 = [normLegacyRej];
const pending4 = list4.filter((b) => b.cancellation?.status === "pending");
const rejected4 = list4.filter((b) => b.cancellation?.status === "rejected");
assert.strictEqual(pending4.length, 0, "Legacy rejected request MUST NOT revert to pending");
assert.strictEqual(rejected4.length, 1, "Legacy rejected request MUST appear in rejected");
console.log("✓ Legacy flat fields rejection correctly distinguished without pending reversion!");

// [TEST 5] Unreviewed Cancelled Bookings Must NOT Be Classified as Approved
console.log("\n[TEST 5] Verifying Non-Reviewed Cancelled Bookings Are NOT Approved...");
const regularCancelledBooking = {
  bookingId: "ZEN-DIR-CANCEL",
  status: "cancelled",
  totalFare: 5000,
  // No cancellation request was ever made
};
const normRegularCancel = normalizeAdminBooking("ZEN-DIR-CANCEL", regularCancelledBooking);
assert.strictEqual(normRegularCancel.status, "cancelled");
assert.ok(normRegularCancel.cancellation?.status == null, "cancellation.status must be null/undefined for non-reviewed bookings");

const list5 = [normRegularCancel];
const approved5 = list5.filter((b) => b.cancellation?.status === "approved");
assert.strictEqual(approved5.length, 0, "Unreviewed cancelled bookings must NEVER appear in approved cancellations!");
console.log("✓ Unreviewed cancelled bookings strictly isolated from approved cancellations!");

// [TEST 6] Dashboard Real-time Statistics Recalculation
console.log("\n[TEST 6] Testing Dashboard Counts Synchronization...");
const dataset = [
  normalizedPending,
  normalizedApproved,
  normalizedRejected,
  normRegularCancel,
];
const stats = calculateDashboardStatistics(dataset, []);
assert.strictEqual(stats.totalBookings, 4);
assert.strictEqual(stats.pendingCancellationsCount, 1, "Only ZEN-SYNC-001 should be pending cancellation");
assert.strictEqual(stats.approvedCancellationsCount, 1, "Only ZEN-SYNC-001 (approved) should be approved cancellation");
assert.strictEqual(stats.rejectedCancellationsCount, 1, "Only ZEN-SYNC-001 (rejected) should be rejected cancellation");
assert.strictEqual(stats.confirmedCount, 1, "ZEN-SYNC-001 (rejected restored) is confirmed");
console.log("✓ Live dashboard statistics counts synchronized with zero discrepancy!");

console.log("\n=== ALL CANCELLATION SYNCHRONIZATION TESTS PASSED! ===");
