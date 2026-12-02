import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.resolve(__dirname, "..", "firestore.rules");
const rulesContent = fs.readFileSync(rulesPath, "utf8");

const PROJECT_ID = "zenera-trips-rules-test-" + Date.now();

async function runRulesSuite() {
  console.log("==========================================================");
  console.log("ZENERA TRIPS — FIRESTORE SECURITY RULES UNIT TEST SUITE");
  console.log("Using @firebase/rules-unit-testing with Authenticated Contexts");
  console.log("==========================================================\n");

  let testEnv;
  let passed = 0;
  let failed = 0;

  async function testCase(name, fn) {
    try {
      await fn();
      console.log(`✓ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`✗ FAIL: ${name}`);
      console.error("  Error:", err.message);
      failed++;
    }
  }

  try {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: rulesContent,
        host: "127.0.0.1",
        port: 8088,
      },
    });

    // Seed initial data using admin context
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      
      // Existing customer booking
      await setDoc(doc(adminDb, "bookings", "cust_booking_1"), {
        userId: "customer_alice",
        status: "pending",
        totalFare: 5000,
        advanceAmount: 1250,
        assignedDriverId: "driver_bob",
        createdAt: new Date().toISOString(),
      });

      // Existing customer payment record
      await setDoc(doc(adminDb, "payments", "cust_booking_1"), {
        bookingId: "cust_booking_1",
        userId: "customer_alice",
        amount: 1250,
        status: "completed",
      });

      // Existing payments_review record
      await setDoc(doc(adminDb, "payments_review", "pay_review_1"), {
        bookingId: "cust_booking_1",
        paymentId: "pay_review_1",
        amount: 1250,
        requiresRefundReview: true,
      });

      // Existing admin alert notification (targetRole: 'admin', no userId)
      await setDoc(doc(adminDb, "notifications", "alert_notif_1"), {
        type: "PAYMENTS_REVIEW_ALERT",
        title: "⚠️ Action Required",
        message: "Duplicate payment captured",
        amount: 2500,
        refundReviewReason: "Captured on cancelled booking",
        targetRole: "admin",
        createdAt: new Date().toISOString(),
      });

      // Existing customer notification (for Alice)
      await setDoc(doc(adminDb, "notifications", "alice_notif_1"), {
        userId: "customer_alice",
        type: "booking_confirmed",
        message: "Your booking is confirmed",
        createdAt: new Date().toISOString(),
      });

      // Existing user profile
      await setDoc(doc(adminDb, "users", "customer_alice"), {
        name: "Alice Customer",
        email: "alice@example.com",
        phone: "+919999999999",
        role: "customer",
        isAdmin: false,
        isDriver: false,
        createdAt: new Date().toISOString(),
      });
    });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const customerAliceDb = testEnv.authenticatedContext("customer_alice", {
      role: "customer",
    }).firestore();
    const attackerEveDb = testEnv.authenticatedContext("attacker_eve", {
      role: "customer",
    }).firestore();
    const driverBobDb = testEnv.authenticatedContext("driver_bob", {
      isDriver: true,
      role: "driver",
    }).firestore();
    const driverCharlieDb = testEnv.authenticatedContext("driver_charlie", {
      isDriver: true,
      role: "driver",
    }).firestore();
    const adminDb = testEnv.authenticatedContext("admin_dave", {
      admin: true,
      role: "admin",
    }).firestore();

    // ------------------------------------------------------------------
    // TEST GROUP 1: BOOKING CREATION RULES (Finding #3)
    // ------------------------------------------------------------------
    console.log("[1. Direct Client Booking Creation Tests (Finding #3)]");

    await testCase("Exploit Blocked: Customer cannot create direct booking with arbitrary fare", async () => {
      await assertFails(
        setDoc(doc(attackerEveDb, "bookings", "spoofed_booking_1"), {
          userId: "attacker_eve",
          status: "pending",
          totalFare: 1,
          advanceAmount: 1,
          vehicleType: "Luxury Bus",
          createdAt: new Date().toISOString(),
        })
      );
    });

    await testCase("Legitimate Flow: Admin can log verified operator booking", async () => {
      await assertSucceeds(
        setDoc(doc(adminDb, "bookings", "admin_log_sale_1"), {
          userId: "customer_alice",
          status: "confirmed",
          totalFare: 6500,
          advanceAmount: 1625,
          vehicleType: "Innova Crysta",
        })
      );
    });

    // ------------------------------------------------------------------
    // TEST GROUP 2: USER PROFILE & PRIVILEGE ESCALATION (Finding #2 & User Update)
    // ------------------------------------------------------------------
    console.log("\n[2. User Profile Creation & Privilege Escalation Tests (Finding #2)]");

    await testCase("Exploit Blocked: User cannot create profile with role: 'driver'", async () => {
      await assertFails(
        setDoc(doc(attackerEveDb, "users", "attacker_eve"), {
          name: "Eve Attacker",
          email: "eve@example.com",
          role: "driver",
          isAdmin: false,
          isDriver: false,
        })
      );
    });

    await testCase("Exploit Blocked: User cannot create profile with isAdmin: true", async () => {
      await assertFails(
        setDoc(doc(attackerEveDb, "users", "attacker_eve"), {
          name: "Eve Attacker",
          email: "eve@example.com",
          role: "customer",
          isAdmin: true,
          isDriver: false,
        })
      );
    });

    await testCase("Legitimate Flow: User can create profile with role: 'customer'", async () => {
      await assertSucceeds(
        setDoc(doc(attackerEveDb, "users", "attacker_eve"), {
          name: "Eve Legit",
          email: "eve@example.com",
          phone: "+919888888888",
          role: "customer",
          isAdmin: false,
          isDriver: false,
        })
      );
    });

    await testCase("Exploit Blocked: User cannot modify role on update (Privilege Escalation)", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "users", "customer_alice"), {
          role: "admin",
        })
      );
    });

    await testCase("Exploit Blocked: User cannot modify isAdmin or isDriver on update", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "users", "customer_alice"), {
          isAdmin: true,
        })
      );
    });

    await testCase("Legitimate Flow: User can update their own phone and address", async () => {
      await assertSucceeds(
        updateDoc(doc(customerAliceDb, "users", "customer_alice"), {
          phone: "+919111111111",
          city: "Bangalore",
        })
      );
    });

    // ------------------------------------------------------------------
    // TEST GROUP 3: BOOKINGS AUTHORIZATION & DRIVER SEGREGATION (Finding #2)
    // ------------------------------------------------------------------
    console.log("\n[3. Bookings Authorization & Driver Segregation Tests (Finding #2)]");

    await testCase("Legitimate Flow: Customer can read their own booking", async () => {
      await assertSucceeds(getDoc(doc(customerAliceDb, "bookings", "cust_booking_1")));
    });

    await testCase("Legitimate Flow: Assigned driver (Bob) can read assigned booking", async () => {
      await assertSucceeds(getDoc(doc(driverBobDb, "bookings", "cust_booking_1")));
    });

    await testCase("Exploit Blocked: Unassigned driver (Charlie) CANNOT read unassigned booking", async () => {
      await assertFails(getDoc(doc(driverCharlieDb, "bookings", "cust_booking_1")));
    });

    await testCase("Exploit Blocked: Other customer (Eve) CANNOT read Alice's booking", async () => {
      await assertFails(getDoc(doc(attackerEveDb, "bookings", "cust_booking_1")));
    });

    // ------------------------------------------------------------------
    // TEST GROUP 4: PAYMENTS AUTHORIZATION & DATA PRIVACY (Finding #2)
    // ------------------------------------------------------------------
    console.log("\n[4. Payments Authorization & Data Privacy Tests (Finding #2)]");

    await testCase("Legitimate Flow: Customer Alice can read her own payment", async () => {
      await assertSucceeds(getDoc(doc(customerAliceDb, "payments", "cust_booking_1")));
    });

    await testCase("Legitimate Flow: Admin Dave can read payments", async () => {
      await assertSucceeds(getDoc(doc(adminDb, "payments", "cust_booking_1")));
    });

    await testCase("Exploit Blocked: Driver Bob CANNOT read customer payment records", async () => {
      await assertFails(getDoc(doc(driverBobDb, "payments", "cust_booking_1")));
    });

    await testCase("Exploit Blocked: Other customer Eve CANNOT read Alice's payment", async () => {
      await assertFails(getDoc(doc(attackerEveDb, "payments", "cust_booking_1")));
    });

    await testCase("Exploit Blocked: Client cannot create payment directly", async () => {
      await assertFails(
        setDoc(doc(customerAliceDb, "payments", "cust_booking_2"), {
          amount: 500,
          status: "completed",
        })
      );
    });

    // ------------------------------------------------------------------
    // TEST GROUP 4B: PAYMENTS REVIEW AUTHORIZATION (Requirement 3)
    // ------------------------------------------------------------------
    console.log("\n[4B. Payments Review Authorization Tests (Requirement 3)]");

    await testCase("Legitimate Flow: Admin can read payments_review", async () => {
      await assertSucceeds(getDoc(doc(adminDb, "payments_review", "pay_review_1")));
    });

    await testCase("Exploit Blocked: Customer CANNOT read payments_review", async () => {
      await assertFails(getDoc(doc(customerAliceDb, "payments_review", "pay_review_1")));
    });

    await testCase("Exploit Blocked: Unauthenticated user CANNOT read payments_review", async () => {
      await assertFails(getDoc(doc(unauthDb, "payments_review", "pay_review_1")));
    });

    await testCase("Exploit Blocked: Customer CANNOT write to payments_review", async () => {
      await assertFails(
        setDoc(doc(customerAliceDb, "payments_review", "pay_review_tamper"), {
          bookingId: "cust_booking_1",
          amount: 1000,
        })
      );
    });

    await testCase("Exploit Blocked: Admin client write to payments_review is strictly denied (Cloud Functions only)", async () => {
      await assertFails(
        setDoc(doc(adminDb, "payments_review", "pay_review_admin_write"), {
          bookingId: "cust_booking_1",
          amount: 1000,
        })
      );
    });

    // ------------------------------------------------------------------
    // TEST GROUP 5: BOOKINGS TAMPERING & DELETION PREVENTION (Item 1)
    // ------------------------------------------------------------------
    console.log("\n[5. Bookings Modification & Tampering Prevention Tests (Item 1)]");

    await testCase("Exploit Blocked: Customer CANNOT change status to completed on their booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          status: "completed",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT change paymentStatus on their booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          paymentStatus: "completed",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT change totalFare on their booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          totalFare: 100,
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT change advanceAmount on their booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          advanceAmount: 0,
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT change userId on their booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          userId: "attacker_eve",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT change assignedDriverId or driverId on their booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          assignedDriverId: "driver_charlie",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT delete their booking document", async () => {
      await assertFails(
        deleteDoc(doc(customerAliceDb, "bookings", "cust_booking_1"))
      );
    });

    await testCase("Legitimate Flow: Customer CAN update allowed contact fields on their booking", async () => {
      await assertSucceeds(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          customerPhone: "+919876543210",
        })
      );
    });

    await testCase("Legitimate Flow: Customer CAN submit cancellation request with status 'cancellation_requested' and server timestamp", async () => {
      await assertSucceeds(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_1"), {
          status: "cancellation_requested",
          cancellation: {
            status: "pending",
            reason: "Personal reasons",
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    // ============================================================
    // GROUP 6: Cancellation Allowlist & Timestamp Hardening Tests
    // ============================================================

    console.log("\n[Group 6: Cancellation Rule Allowlist & Timestamp Hardening]");

    // Reset/seed bookings for cancellation tests
    const adminDbCancTest = testEnv.authenticatedContext("admin_uid", { admin: true }).firestore();
    await setDoc(doc(adminDbCancTest, "bookings", "cust_booking_cancel"), {
      userId: "customer_alice",
      status: "pending",
      totalFare: 5000,
      advanceAmount: 1250,
      paymentStatus: "pending",
    });

    await setDoc(doc(adminDbCancTest, "bookings", "cust_booking_cancel_2"), {
      userId: "customer_alice",
      status: "pending",
      totalFare: 5000,
      advanceAmount: 1250,
      paymentStatus: "pending",
    });

    await setDoc(doc(adminDbCancTest, "bookings", "cust_booking_confirmed_1"), {
      userId: "customer_alice",
      status: "confirmed",
      totalFare: 6000,
      advanceAmount: 1500,
      paymentStatus: "paid",
      tripTime: "06:00 AM",
      time: "06:00 AM",
    });

    await setDoc(doc(adminDbCancTest, "bookings", "cust_booking_pending_1"), {
      userId: "customer_alice",
      status: "pending",
      totalFare: 4000,
      advanceAmount: 1000,
      paymentStatus: "pending",
      tripTime: "06:00 AM",
      time: "06:00 AM",
    });

    await setDoc(doc(adminDbCancTest, "bookings", "cust_booking_pending_with_payment"), {
      userId: "customer_alice",
      status: "pending",
      totalFare: 4000,
      advanceAmount: 1000,
      paymentStatus: "pending",
      paymentId: "pay_pre_assigned_1",
      tripTime: "06:00 AM",
      time: "06:00 AM",
    });

    await setDoc(doc(adminDbCancTest, "bookings", "cust_booking_pending_with_rzp_payment"), {
      userId: "customer_alice",
      status: "pending",
      totalFare: 4000,
      advanceAmount: 1000,
      paymentStatus: "pending",
      razorpayPaymentId: "pay_pre_assigned_2",
      tripTime: "06:00 AM",
      time: "06:00 AM",
    });

    await testCase("Exploit Blocked: Cancellation request with extra key 'totalFare' in diff (not in allowlist) is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          totalFare: 1,         // extra key — not in ['status','cancellation','updatedAt']
          cancellation: {
            status: "pending",
            reason: "Changed plans",
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    await testCase("Exploit Blocked: Cancellation request with extra key 'advanceAmount' in diff is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          advanceAmount: 1,     // must not be touched
          cancellation: {
            status: "pending",
            reason: "Changed plans",
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    await testCase("Exploit Blocked: Cancellation map with extra key 'refundAmount' is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "Changed plans",
            requestedAt: serverTimestamp(),
            refundAmount: 5000,  // extra key in cancellation map — rejected
          },
        })
      );
    });

    await testCase("Exploit Blocked: Cancellation reason too short (< 5 chars) is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "No",  // only 2 chars — rejected
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    await testCase("Exploit Blocked: Cancellation reason oversized (> 200 chars) is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "A".repeat(201), // 201 chars — rejected
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    await testCase("Exploit Blocked: Cancellation details oversized (> 500 chars) is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "Valid cancellation reason",
            details: "X".repeat(501), // 501 chars — rejected
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    await testCase("Exploit Blocked: Backdated or client-supplied requestedAt timestamp is rejected", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "Attempting to backdate cancellation",
            requestedAt: new Date(Date.now() - 3600000).toISOString(), // Client timestamp string — must fail!
          },
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT edit tripTime or time on a confirmed booking", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_confirmed_1"), {
          tripTime: "11:00 AM",
        })
      );
    });

    await testCase("Legitimate Flow: Customer CAN edit tripTime on a pending unpaid booking", async () => {
      await assertSucceeds(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_pending_1"), {
          tripTime: "08:00 AM",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT edit tripTime on a pending booking if paymentId exists in resource.data", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_pending_with_payment"), {
          tripTime: "08:00 AM",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT edit tripTime on a pending booking if razorpayPaymentId exists in resource.data", async () => {
      await assertFails(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_pending_with_rzp_payment"), {
          tripTime: "08:00 AM",
        })
      );
    });

    await testCase("Legitimate Flow: Clean cancellation request with allowlist keys succeeds", async () => {
      await assertSucceeds(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "Changed travel plans",
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    await testCase("Legitimate Flow: Clean cancellation request with valid serverTimestamp succeeds", async () => {
      await assertSucceeds(
        updateDoc(doc(customerAliceDb, "bookings", "cust_booking_cancel_2"), {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: "Changed travel plans",
            details: "Need to postpone trip by a week",
            requestedAt: serverTimestamp(),
          },
        })
      );
    });

    // ------------------------------------------------------------------
    // TEST GROUP 7: INTERNAL CONCURRENCY & AUDIT LOGS PRIVACY (Item 4)
    // ------------------------------------------------------------------
    console.log("\n[7. Internal Concurrency Locks & Audit Logs Privacy Tests (Item 4)]");

    // Seed test lock and audit log via admin context
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminRawDb = context.firestore();
      await setDoc(doc(adminRawDb, "idempotency_locks", "lock_test_1"), {
        bookingId: "b_test_1",
        status: "processing",
      });
      await setDoc(doc(adminRawDb, "admin_audit_logs", "log_test_1"), {
        action: "APPROVE_CANCELLATION",
        bookingId: "b_test_1",
      });
    });

    await testCase("Exploit Blocked: Customer CANNOT read idempotency_locks collection", async () => {
      await assertFails(getDoc(doc(customerAliceDb, "idempotency_locks", "lock_test_1")));
    });

    await testCase("Exploit Blocked: Customer CANNOT write to idempotency_locks collection", async () => {
      await assertFails(
        setDoc(doc(customerAliceDb, "idempotency_locks", "lock_spoof"), {
          status: "tampered",
        })
      );
    });

    await testCase("Exploit Blocked: Customer CANNOT read admin_audit_logs collection", async () => {
      await assertFails(getDoc(doc(customerAliceDb, "admin_audit_logs", "log_test_1")));
    });

    await testCase("Exploit Blocked: Customer CANNOT write to admin_audit_logs collection", async () => {
      await assertFails(
        setDoc(doc(customerAliceDb, "admin_audit_logs", "log_spoof"), {
          action: "FAKED_LOG",
        })
      );
    });

    await testCase("Exploit Blocked: Admin CANNOT write directly to admin_audit_logs via client SDK", async () => {
      await assertFails(
        setDoc(doc(adminDb, "admin_audit_logs", "log_admin_client"), {
          action: "CLIENT_ADMIN_WRITE",
        })
      );
    });

    await testCase("Legitimate Flow: Admin CAN read admin_audit_logs collection", async () => {
      await assertSucceeds(getDoc(doc(adminDb, "admin_audit_logs", "log_test_1")));
    });

    // ------------------------------------------------------------------
    // TEST GROUP 8: NOTIFICATIONS & ADMIN ALERT ISOLATION (Requirement 2 & 4)
    // ------------------------------------------------------------------
    console.log("\n[8. Notifications & Admin Alert Isolation Tests (Requirement 2 & 4)]");

    await testCase("Legitimate Flow: Customer Alice can read her own notification", async () => {
      await assertSucceeds(getDoc(doc(customerAliceDb, "notifications", "alice_notif_1")));
    });

    await testCase("Exploit Blocked: Customer Alice CANNOT read admin alert notification in notifications", async () => {
      await assertFails(getDoc(doc(customerAliceDb, "notifications", "alert_notif_1")));
    });

    await testCase("Exploit Blocked: Other customer Eve CANNOT read Alice's notification", async () => {
      await assertFails(getDoc(doc(attackerEveDb, "notifications", "alice_notif_1")));
    });

    await testCase("Exploit Blocked: Unauthenticated user CANNOT read notifications", async () => {
      await assertFails(getDoc(doc(unauthDb, "notifications", "alice_notif_1")));
    });

    await testCase("Exploit Blocked: Customer CANNOT create or write notifications directly", async () => {
      await assertFails(
        setDoc(doc(customerAliceDb, "notifications", "spoof_notif"), {
          message: "Fake notification",
          userId: "customer_alice",
        })
      );
    });

    await testCase("Legitimate Flow: Admin Dave can read admin alert notification in notifications", async () => {
      await assertSucceeds(getDoc(doc(adminDb, "notifications", "alert_notif_1")));
    });

    console.log("\n==========================================================");
    console.log(`TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
    console.log("==========================================================");

  } finally {
    if (testEnv) {
      await testEnv.cleanup();
    }
  }

  if (failed > 0) {
    process.exit(1);
  }
}

runRulesSuite().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
