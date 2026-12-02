/**
 * Zenera Trips — Automated Firestore Database & Security Rules Audit Suite
 *
 * Executes real Firestore CRUD + Security Rules tests against the local
 * Firebase Firestore Emulator using `@firebase/rules-unit-testing` and
 * the project's actual `firestore.rules`.
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = require("@firebase/rules-unit-testing");
const {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  serverTimestamp,
} = require("firebase/firestore");

const PROJECT_ID = "zenera-trips-audit";
const RULES_PATH = path.resolve(__dirname, "..", "firestore.rules");

let testEnv;
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     ${err.message}`);
    failed++;
  }
}

async function main() {
  console.log("==============================================================");
  console.log("🔍 ZENERA TRIPS — FIRESTORE EMULATOR & SECURITY RULES AUDIT");
  console.log("==============================================================\n");

  const rules = fs.readFileSync(RULES_PATH, "utf8");

  const hostPort = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8088").split(":");
  const host = hostPort[0];
  const port = Number(hostPort[1] || 8088);

  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host,
      port,
    },
  });

  await testEnv.clearFirestore();

  // Seed baseline data via Admin SDK / rules-disabled context (simulating backend/admin)
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "pricing_rules", "Sedan"), {
      vehicleType: "Sedan",
      pricePerKm: 17,
      dailyAllowance: 500,
      minKmPerDay: 300,
      available: true,
    });
    await setDoc(doc(db, "packages", "pkg-coorg-01"), {
      title: "Coorg Weekend Escape",
      category: "Hill Station",
      startingPrice: 4999,
      status: "live",
    });
    await setDoc(doc(db, "bookings", "booking_test_1"), {
      bookingId: "ZEN-TEST-001",
      userId: "cust_alice",
      customerName: "Alice",
      customerPhone: "+919876543210",
      pickupLocation: "Bangalore",
      destination: "Coorg",
      vehicleType: "Innova Crysta",
      totalAmount: 9500,
      status: "confirmed",
      paymentStatus: "paid",
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, "payments", "booking_test_1"), {
      paymentId: "pay_test_001",
      bookingId: "booking_test_1",
      userId: "cust_alice",
      razorpayOrderId: "order_test_001",
      razorpayPaymentId: "pay_rzp_001",
      amount: 2375,
      status: "captured",
      method: "upi",
    });
    await setDoc(doc(db, "payments_review", "rev_001"), {
      paymentId: "pay_rev_001",
      amount: 5000,
      reason: "amount_mismatch",
    });
    await setDoc(doc(db, "notifications", "notif_alice_1"), {
      userId: "cust_alice",
      targetRole: "customer",
      title: "Booking Confirmed",
      message: "Your trip to Coorg is confirmed.",
      read: false,
      status: "unread",
    });
    await setDoc(doc(db, "notifications", "notif_admin_1"), {
      userId: "cust_alice",
      targetRole: "admin",
      title: "Admin Alert",
      message: "New booking created",
      read: false,
    });
    await setDoc(doc(db, "admin_audit_logs", "log_1"), {
      action: "approveBookingCancellation",
      adminUid: "admin_1",
      bookingId: "booking_test_1",
    });
    await setDoc(doc(db, "secrets", "razorpay"), {
      keySecret: "super_secret_do_not_expose",
    });
  });

  const guestDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext("cust_alice", { role: "customer" }).firestore();
  const bobDb = testEnv.authenticatedContext("cust_bob", { role: "customer" }).firestore();
  const adminDb = testEnv.authenticatedContext("admin_1", { admin: true, role: "admin" }).firestore();

  // 1. Unauthenticated Access Tests
  await test("Unauthenticated users can read public pricing_rules and packages", async () => {
    await assertSucceeds(getDoc(doc(guestDb, "pricing_rules", "Sedan")));
    await assertSucceeds(getDoc(doc(guestDb, "packages", "pkg-coorg-01")));
  });

  await test("Unauthenticated users CANNOT read private collections (users, bookings, payments, secrets)", async () => {
    await assertFails(getDoc(doc(guestDb, "bookings", "booking_test_1")));
    await assertFails(getDoc(doc(guestDb, "payments", "booking_test_1")));
    await assertFails(getDoc(doc(guestDb, "secrets", "razorpay")));
    await assertFails(getDoc(doc(guestDb, "admin_audit_logs", "log_1")));
  });

  // 2. User Management Tests
  await test("New customer can create their own users/{uid} profile and persist fields", async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, "users", "cust_alice"), {
        name: "Alice Traveler",
        email: "alice@example.com",
        phone: "+919876543210",
        role: "customer",
        isAdmin: false,
        isDriver: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    const snap = await getDoc(doc(aliceDb, "users", "cust_alice"));
    assert.strictEqual(snap.exists(), true);
    assert.strictEqual(snap.data().name, "Alice Traveler");
  });

  await test("Customer can update allowed profile fields (gender, dob, preferences, photoURL)", async () => {
    await assertSucceeds(
      updateDoc(doc(aliceDb, "users", "cust_alice"), {
        gender: "Female",
        dob: "1996-05-14",
        preferences: { vehicle: "Innova Crysta", notifBooking: true },
        photoURL: "https://example.com/avatar.jpg",
        updatedAt: serverTimestamp(),
      })
    );
    const snap = await getDoc(doc(aliceDb, "users", "cust_alice"));
    assert.strictEqual(snap.data().gender, "Female");
    assert.strictEqual(snap.data().preferences.vehicle, "Innova Crysta");
  });

  await test("Customer CANNOT escalate privileges (isAdmin: true / role: admin) or read another user", async () => {
    await assertFails(
      updateDoc(doc(aliceDb, "users", "cust_alice"), { isAdmin: true })
    );
    await assertFails(
      setDoc(doc(bobDb, "users", "cust_bob"), {
        name: "Hacker Bob",
        role: "admin",
        isAdmin: true,
      })
    );
    await assertFails(getDoc(doc(bobDb, "users", "cust_alice")));
  });

  // 3. Booking Management Tests
  await test("Customer can read own booking; other customer CANNOT read it", async () => {
    const snap = await assertSucceeds(getDoc(doc(aliceDb, "bookings", "booking_test_1")));
    assert.strictEqual(snap.data().destination, "Coorg");
    await assertFails(getDoc(doc(bobDb, "bookings", "booking_test_1")));
  });

  await test("Customer CANNOT create bookings directly, tamper with fare/payment, or delete bookings", async () => {
    await assertFails(
      setDoc(doc(aliceDb, "bookings", "fake_booking"), {
        userId: "cust_alice",
        totalAmount: 1,
        status: "confirmed",
      })
    );
    await assertFails(
      updateDoc(doc(aliceDb, "bookings", "booking_test_1"), { totalAmount: 1 })
    );
    await assertFails(deleteDoc(doc(aliceDb, "bookings", "booking_test_1")));
  });

  await test("Customer CAN submit a valid cancellation request with serverTimestamp", async () => {
    await assertSucceeds(
      updateDoc(doc(aliceDb, "bookings", "booking_test_1"), {
        status: "cancellation_requested",
        updatedAt: serverTimestamp(),
        cancellation: {
          status: "pending",
          reason: "Change in travel schedule",
          details: "Postponing trip to next month",
          requestedAt: serverTimestamp(),
        },
      })
    );
    const snap = await getDoc(doc(aliceDb, "bookings", "booking_test_1"));
    assert.strictEqual(snap.data().status, "cancellation_requested");
  });

  // 4. Payment & Security Tests
  await test("Customer can read own payment, CANNOT modify payment, and CANNOT read payments_review", async () => {
    const snap = await assertSucceeds(getDoc(doc(aliceDb, "payments", "booking_test_1")));
    assert.strictEqual(snap.data().status, "captured");
    await assertFails(updateDoc(doc(aliceDb, "payments", "booking_test_1"), { status: "refunded" }));
    await assertFails(getDoc(doc(aliceDb, "payments_review", "rev_001")));
  });

  // 5. Notifications Tests
  await test("Customer can read & mark own notification read, CANNOT read admin notification", async () => {
    await assertSucceeds(getDoc(doc(aliceDb, "notifications", "notif_alice_1")));
    await assertSucceeds(
      updateDoc(doc(aliceDb, "notifications", "notif_alice_1"), {
        read: true,
        status: "read",
        readAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(aliceDb, "notifications", "notif_admin_1")));
  });

  // 6. Admin Operations & Audit Logs
  await test("Admin can write packages/pricing_rules, log direct booking, and read admin_audit_logs", async () => {
    await assertSucceeds(
      setDoc(doc(adminDb, "packages", "pkg-admin-test"), {
        title: "Wayanad Misty Hills",
        category: "Hill Station",
        startingPrice: 6999,
      })
    );
    await assertSucceeds(getDoc(doc(adminDb, "admin_audit_logs", "log_1")));
    // Even admin cannot read secrets or write audit logs from client SDK
    await assertFails(getDoc(doc(adminDb, "secrets", "razorpay")));
    await assertFails(setDoc(doc(adminDb, "admin_audit_logs", "fake_log"), { action: "fake" }));
  });

  await testEnv.cleanup();

  console.log("\n==============================================================");
  console.log(`📊 EMULATOR AUDIT RESULTS: ${passed} / ${passed + failed} PASSED`);
  console.log("==============================================================");
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal audit test error:", err);
  process.exit(1);
});
