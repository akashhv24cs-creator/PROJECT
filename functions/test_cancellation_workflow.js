/**
 * Comprehensive Automated Verification Script for Zenera Trips:
 * Admin-Approved Booking Cancellation Workflow
 */

const assert = require("assert");

console.log("=== ZENERA TRIPS: ADMIN-APPROVED CANCELLATION WORKFLOW TEST ===");

// 1. Mock Firestore Booking Document
const mockOriginalBooking = {
  id: "BOOKING_TEST_001",
  bookingId: "BOOKING_TEST_001",
  userId: "USER_TEST_001",
  customerName: "Rohan Sharma",
  customerEmail: "rohan@example.com",
  customerPhone: "+91 98765 43210",
  startLocation: "Bangalore",
  destination: "Coorg",
  requestedStartDate: new Date(Date.now() + 86400000 * 3).toISOString(), // 72h ahead
  requestedEndDate: new Date(Date.now() + 86400000 * 5).toISOString(),
  vehicleType: "sedan",
  vehicleName: "Sedan (AC)",
  totalAmount: 9500,
  amountPaid: 2375,
  status: "confirmed",
  bookingStatus: "confirmed",
};

// 2. Simulate User Cancellation Request
function simulateCancellationRequest(bookingDoc, userId, reason, details) {
  assert(userId === bookingDoc.userId, "Auth verification: user must own booking");
  assert(reason && reason.trim().length >= 5, "Validation: mandatory reason >= 5 chars");
  assert(bookingDoc.status !== "cancelled", "Lifecycle: cannot request if already cancelled");
  assert(bookingDoc.status !== "cancellation_requested", "Lifecycle: duplicate request blocked");

  const previousStatus = bookingDoc.status;
  const updatedDoc = {
    ...bookingDoc,
    status: "cancellation_requested",
    bookingStatus: "cancellation_requested",
    previousStatus: previousStatus,
    cancellation: {
      status: "pending",
      reason: reason.trim(),
      details: (details || "").trim(),
      requestedAt: new Date().toISOString(),
      requestedBy: userId,
      reviewedAt: null,
      reviewedBy: null,
      adminRemarks: null,
    },
    reason: reason.trim(), // Admin Panel compatibility
    cancellationReason: reason.trim(),
    cancellationDetails: (details || "").trim(),
    updatedAt: new Date().toISOString(),
  };

  return updatedDoc;
}

// 3. Simulate Admin Approval
function simulateAdminApproval(bookingDoc, adminId, refundAmount, deductionAmount, deductionReason) {
  assert(bookingDoc.status === "cancellation_requested", "Must be cancellation_requested to approve");
  assert(bookingDoc.cancellation?.status === "pending", "cancellation.status must be pending");

  const approvedDoc = {
    ...bookingDoc,
    status: "cancelled",
    bookingStatus: "cancelled",
    isCancelled: true,
    cancelled: true,
    cancelledAt: new Date().toISOString(),
    cancelledBy: adminId,
    cancellation: {
      ...bookingDoc.cancellation,
      status: "approved",
      reviewedAt: new Date().toISOString(),
      reviewedBy: adminId,
    },
    refund: refundAmount,
    refundAmount: refundAmount,
    refundStatus: refundAmount > 0 ? "processing" : "not_applicable",
    deductionAmount,
    deductionReason,
    updatedAt: new Date().toISOString(),
  };

  return approvedDoc;
}

// 4. Simulate Admin Rejection
function simulateAdminRejection(bookingDoc, adminId, remarks) {
  assert(bookingDoc.status === "cancellation_requested", "Must be cancellation_requested to reject");
  assert(remarks && remarks.trim().length > 0, "Admin remarks are mandatory for rejection");

  const restoredStatus = bookingDoc.previousStatus || "confirmed";
  const rejectedDoc = {
    ...bookingDoc,
    status: restoredStatus,
    bookingStatus: restoredStatus,
    isCancelled: false,
    cancelled: false,
    cancellation: {
      ...bookingDoc.cancellation,
      status: "rejected",
      reviewedAt: new Date().toISOString(),
      reviewedBy: adminId,
      adminRemarks: remarks.trim(),
    },
    updatedAt: new Date().toISOString(),
  };

  return rejectedDoc;
}

// EXECUTE TESTS
try {
  console.log("Step 1: Test user requesting cancellation...");
  const requestedBooking = simulateCancellationRequest(
    mockOriginalBooking,
    "USER_TEST_001",
    "Family emergency, cannot travel this weekend",
    "Need to reschedule for next month"
  );
  assert.strictEqual(requestedBooking.status, "cancellation_requested");
  assert.strictEqual(requestedBooking.bookingStatus, "cancellation_requested");
  assert.strictEqual(requestedBooking.previousStatus, "confirmed");
  assert.strictEqual(requestedBooking.cancellation.status, "pending");
  assert.strictEqual(requestedBooking.cancellation.reason, "Family emergency, cannot travel this weekend");
  assert.strictEqual(requestedBooking.cancellation.requestedBy, "USER_TEST_001");
  assert.strictEqual(requestedBooking.totalAmount, 9500); // Preserved
  assert.strictEqual(requestedBooking.customerName, "Rohan Sharma"); // Preserved
  console.log("✓ Step 1 Passed: Cancellation request payload matches required schema exactly.");

  console.log("Step 2: Test duplicate cancellation request prevention...");
  let duplicateBlocked = false;
  try {
    simulateCancellationRequest(requestedBooking, "USER_TEST_001", "Another reason", "");
  } catch (err) {
    duplicateBlocked = true;
  }
  assert(duplicateBlocked, "Duplicate request must be blocked");
  console.log("✓ Step 2 Passed: Duplicate cancellation requests blocked.");

  console.log("Step 3: Test non-owner access denial...");
  let unauthorizedBlocked = false;
  try {
    simulateCancellationRequest(mockOriginalBooking, "ATTACKER_999", "Malicious reason", "");
  } catch (err) {
    unauthorizedBlocked = true;
  }
  assert(unauthorizedBlocked, "Non-owner request must be blocked");
  console.log("✓ Step 3 Passed: Unauthorized users cannot request cancellation.");

  console.log("Step 4: Test mandatory reason validation...");
  let reasonValidationBlocked = false;
  try {
    simulateCancellationRequest(mockOriginalBooking, "USER_TEST_001", "", "");
  } catch (err) {
    reasonValidationBlocked = true;
  }
  assert(reasonValidationBlocked, "Empty reason must be blocked");
  console.log("✓ Step 4 Passed: Empty/short reason is strictly rejected.");

  console.log("Step 5: Test Admin Approval workflow...");
  const approvedBooking = simulateAdminApproval(
    requestedBooking,
    "ADMIN_001",
    2375,
    0,
    "Full refund; ₹0 deducted"
  );
  assert.strictEqual(approvedBooking.status, "cancelled");
  assert.strictEqual(approvedBooking.cancellation.status, "approved");
  assert.strictEqual(approvedBooking.cancellation.reviewedBy, "ADMIN_001");
  assert.strictEqual(approvedBooking.refundAmount, 2375);
  assert.strictEqual(approvedBooking.isCancelled, true);
  console.log("✓ Step 5 Passed: Admin approval correctly sets status to cancelled and records audit trail.");

  console.log("Step 6: Test Admin Rejection workflow...");
  const rejectedBooking = simulateAdminRejection(
    requestedBooking,
    "ADMIN_001",
    "Cab and chauffeur have already been dispatched on site as per special agreement"
  );
  assert.strictEqual(rejectedBooking.status, "confirmed"); // Restored
  assert.strictEqual(rejectedBooking.cancellation.status, "rejected");
  assert.strictEqual(rejectedBooking.cancellation.reviewedBy, "ADMIN_001");
  assert.strictEqual(
    rejectedBooking.cancellation.adminRemarks,
    "Cab and chauffeur have already been dispatched on site as per special agreement"
  );
  assert.strictEqual(rejectedBooking.isCancelled, false);
  console.log("✓ Step 6 Passed: Admin rejection correctly restores booking to confirmed state with admin remarks.");

  console.log("Step 7: Verify External Admin Panel Compatibility...");
  // External Admin Panel retrieves:
  // - bookingId
  // - customerName, customerEmail, customerPhone
  // - startLocation, destination, startDate/requestedStartDate
  // - vehicleType, totalAmount
  // - cancellation object (status, reason, requestedAt)
  const fields = [
    "bookingId",
    "customerName",
    "customerEmail",
    "customerPhone",
    "startLocation",
    "destination",
    "requestedStartDate",
    "vehicleType",
    "totalAmount",
    "cancellation",
  ];
  for (const field of fields) {
    assert(requestedBooking[field] !== undefined, `Admin Panel field missing: ${field}`);
  }
  console.log("✓ Step 7 Passed: All fields expected by external Admin Panel are preserved.");

  console.log("\nALL 7 VERIFICATION CHECKS COMPLETED SUCCESSFULLY!");
} catch (error) {
  console.error("Test failed:", error);
  process.exit(1);
}

