/**
 * ZENERA TRIPS — Comprehensive Cloud Functions & Payment Resilience Security Suite
 * Tests computeBackendTripFare & verifyPaymentAuthoritative from functions/lib/payments.js
 * Tests razorpayWebhook, verifyRazorpayPayment, and approveBookingCancellation hardening.
 */

const assert = require("assert");
const crypto = require("crypto");

console.log("==========================================================");
console.log("ZENERA TRIPS — CLOUD FUNCTIONS & PAYMENT RESILIENCE TESTS");
console.log("Testing functions/lib/payments.js & Webhook / Cancellation Hardening");
console.log("==========================================================\n");

let passed = 0;
let failed = 0;

async function test(description, fn) {
  try {
    await fn();
    console.log(`✓ PASS: ${description}`);
    passed++;
  } catch (err) {
    console.error(`✗ FAIL: ${description}`);
    console.error(`  Error: ${err.message}`);
    failed++;
  }
}

// Set up mock environment variables for test execution
process.env.RAZORPAY_KEY_ID = "rzp_test_mockKey123";
process.env.RAZORPAY_KEY_SECRET = "mockSecretKey456789";
process.env.RAZORPAY_WEBHOOK_SECRET = "mockWebhookSecret987654";

// Requirement 4: Load from functions/lib/payments.js (not index.js)
const paymentsLib = require("../functions/lib/payments.js");
const computeBackendTripFare = paymentsLib.computeBackendTripFare;
const verifyPaymentAuthoritative = paymentsLib.verifyPaymentAuthoritative;

const testKeySecret = process.env.RAZORPAY_KEY_SECRET;
const testWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

function generateValidSignature(orderId, paymentId, secret) {
  return crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

function generateWebhookSignature(bodyString, secret) {
  return crypto.createHmac("sha256", secret).update(bodyString).digest("hex");
}

// Test runner for authoritative payment verification logic
async function simulateVerifyPayment({ auth, data, bookingDoc, mockGatewayPayment }) {
  return verifyPaymentAuthoritative({
    authUid: auth?.uid,
    data,
    bookingData: bookingDoc,
    gatewayPayment: mockGatewayPayment,
    keySecret: testKeySecret,
  });
}

// Enable resolving functions/node_modules for firebase-admin
const path = require("path");
module.paths.push(path.resolve(__dirname, "../functions/node_modules"));
process.env.GCLOUD_PROJECT = "zenera-trips-test";

// Initialize Firebase Admin & mock Firestore singleton before importing functions
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
if (!getApps().length) {
  initializeApp({ projectId: "zenera-trips-test" });
}
const db = getFirestore();

// In-memory store backing the mock db methods
const cancelStore = {
  bookings: {},
  payments: {},
  idempotency_locks: {},
  refund_pending_reconcile: {},
  admin_audit_logs: [],
  notifications: [],
};

const gatewayRefundCalls = [];
let mockRzpPaymentLookup = null;

// Mock global fetch for Razorpay API (handles payments lookup, refunds check, and refund create)
global.fetch = async (url, options = {}) => {
  if (url.includes("/refunds")) {
    return {
      ok: true,
      json: async () => ({ items: [] }),
    };
  }
  if (url.includes("/refund")) {
    gatewayRefundCalls.push({ url, options });
    return {
      ok: true,
      json: async () => ({ id: "rfnd_mock_" + Date.now() }),
    };
  }
  if (url.includes("/payments/")) {
    if (typeof mockRzpPaymentLookup === "function") {
      return mockRzpPaymentLookup(url, options);
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ status: "captured", amount: 250000, amount_refunded: 0 }),
    };
  }
  return { ok: false, status: 404 };
};

// Wire db.collection to intercept Firestore calls
db.collection = (name) => ({
  doc: (id) => ({
    id,
    path: `${name}/${id}`,
    async get() {
      const data = cancelStore[name]?.[id];
      return {
        exists: Boolean(data),
        id,
        ref: this,
        data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
      };
    },
    async set(data, opt = {}) {
      if (!cancelStore[name]) cancelStore[name] = {};
      if (opt.merge && cancelStore[name][id]) {
        cancelStore[name][id] = { ...cancelStore[name][id], ...data };
      } else {
        cancelStore[name][id] = { ...data };
      }
      return { writeTime: new Date() };
    },
    async create(data) {
      if (!cancelStore[name]) cancelStore[name] = {};
      if (cancelStore[name][id]) {
        const err = new Error("Document already exists: " + id);
        err.code = 6;
        throw err;
      }
      cancelStore[name][id] = { ...data };
      return { writeTime: new Date() };
    },
    async update(data) {
      if (!cancelStore[name]?.[id]) {
        throw new Error("Document does not exist: " + id);
      }
      const target = cancelStore[name][id];
      for (const [key, val] of Object.entries(data)) {
        if (key.includes(".")) {
          const parts = key.split(".");
          let curr = target;
          for (let i = 0; i < parts.length - 1; i++) {
            if (!curr[parts[i]]) curr[parts[i]] = {};
            curr = curr[parts[i]];
          }
          curr[parts[parts.length - 1]] = val;
        } else {
          target[key] = val;
        }
      }
      return { writeTime: new Date() };
    },
  }),
  where: (field, op, val) => ({
    limit: (n) => ({
      get: async () => {
        const docs = [];
        const storeObj = cancelStore[name] || {};
        for (const [id, docData] of Object.entries(storeObj)) {
          if (op === "==" && docData[field] === val) {
            docs.push({
              id,
              ref: { id, path: `${name}/${id}` },
              data: () => JSON.parse(JSON.stringify(docData)),
            });
            if (docs.length >= n) break;
          }
        }
        return {
          empty: docs.length === 0,
          docs,
        };
      },
    }),
  }),
  add: async (data) => {
    if (!Array.isArray(cancelStore[name])) cancelStore[name] = [];
    cancelStore[name].push({ ...data, id: "auto_" + Date.now() });
    return { id: "auto_" + Date.now() };
  },
});

db.runTransaction = async (updateFunction) => {
  const transaction = {
    get: async (ref) => ref.get(),
    set: async (ref, data, opt) => ref.set(data, opt),
    update: async (ref, data) => ref.update(data),
    delete: async (ref) => {},
  };
  return updateFunction(transaction);
};

// Authoritative Cloud Functions imports from functions/index.js
const {
  createWebBooking,
  createRazorpayOrder,
  razorpayWebhookHandler,
  approveBookingCancellation,
  parseTripStartDateTimeServer,
  onPaymentsReviewCreatedHandler,
} = require("../functions/index.js");

// Call REAL razorpayWebhookHandler with fake req and res (Requirement 4)
async function callRealRazorpayWebhook({ rawPayload, headers = {} }) {
  const parsedBody = JSON.parse(rawPayload);
  const signature = headers["x-razorpay-signature"] !== undefined
    ? headers["x-razorpay-signature"]
    : generateWebhookSignature(rawPayload, testWebhookSecret);

  const reqHeaders = { ...headers };
  if (signature !== undefined && signature !== null) {
    reqHeaders["x-razorpay-signature"] = signature;
  }

  const req = {
    method: "POST",
    headers: reqHeaders,
    rawBody: Buffer.from(rawPayload),
    body: parsedBody,
  };

  let statusCode = 200;
  let responseData = null;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
    send(data) {
      responseData = data;
      return this;
    },
    setHeader() {},
  };

  await razorpayWebhookHandler(req, res);
  return { status: statusCode, body: responseData };
}

async function runSuite() {
  await test("Expired unpaid web trips cannot start a payment", async () => {
    cancelStore.bookings.expired_web = {
      userId: "schedule-test", bookingChannel: "Website", paymentStatus: "pending",
      amountPaid: 0, requestedStartDate: "2001-01-01", tripTime: "22:30",
    };
    await assert.rejects(createRazorpayOrder.run({
      auth: { uid: "schedule-test" }, data: { bookingId: "expired_web", amount: 500 },
    }), (err) => err.code === "failed-precondition" && /Pickup time has passed/.test(err.message));
    delete cancelStore.bookings.expired_web;
  });

  await test("Web reservations reject elapsed pickup before database access", async () => {
    await assert.rejects(createWebBooking.run({
      auth: { uid: "schedule-test" },
      data: { startDate: "2001-01-01", endDate: "2001-01-01", time: "22:30" },
    }), (err) => err.code === "invalid-argument" && /future pickup/.test(err.message));
  });

  console.log("[1. computeBackendTripFare Security & Authorization Tests (functions/lib/payments.js)]");

  // Test 1: Throws HttpsError when distance cannot be computed
  await test("Throws HttpsError when distance cannot be computed (no route)", async () => {
    let thrown = false;
    try {
      await computeBackendTripFare({
        pickupLocation: "",
        destination: "",
        vehicleId: "sedan",
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 2: Client routeDistanceKm override is ignored
  await test("Client routeDistanceKm tampering is ignored when server route cannot be calculated", async () => {
    let thrown = false;
    try {
      await computeBackendTripFare({
        pickupLocation: "",
        destination: "",
        vehicleId: "sedan",
        routeDistanceKm: 50,
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 3: Minimum fare floor of 2,500
  await test("Enforces minimum fare floor of ₹2,500 on all trips", async () => {
    const result = await computeBackendTripFare({
      pickupLocation: "Bangalore",
      destination: "Mysore",
      vehicleId: "sedan",
      advancePercent: 25,
    });
    assert.ok(result.totalFare >= 2500);
    assert.strictEqual(result.minimumFareFloor, 2500);
  });

  // Test 4: Fare calculation math
  await test("Calculates authoritative fare math for valid distances", async () => {
    const result = await computeBackendTripFare({
      pickupLocation: "Bangalore",
      destination: "Ooty",
      vehicleId: "suv",
      advancePercent: 25,
    });
    assert.ok(result.totalFare >= 2500);
    assert.strictEqual(result.advanceAmount, Math.round(result.totalFare * 0.25));
  });

  // Test 5: Clamps advance percent
  await test("Clamps tampered advancePercent (e.g. 1%) to verified minimum 25%", async () => {
    const result = await computeBackendTripFare({
      pickupLocation: "Bangalore",
      destination: "Mysore",
      vehicleId: "sedan",
      advancePercent: 1,
    });
    assert.strictEqual(result.advancePercent, 25);
    assert.strictEqual(result.advanceAmount, Math.round(result.totalFare * 0.25));
  });

  console.log("\n[2. verifyRazorpayPayment Security & Signature Verification Tests]");

  // Test 6: Missing required parameters
  await test("verifyRazorpayPayment fails closed when orderId or signature is missing", async () => {
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 7: Invalid HMAC signature
  await test("verifyRazorpayPayment rejects forged cryptographic signature", async () => {
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_123",
          razorpaySignature: "forged_signature_0000000000000000000000000000000000000000000000000000000000000000",
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000 },
        mockGatewayPayment: { status: "captured", order_id: "order_123", amount: 125000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 8: IDOR check
  await test("verifyRazorpayPayment blocks IDOR: cannot verify payment for another user's booking", async () => {
    const validSig = generateValidSignature("order_123", "pay_123", testKeySecret);
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "attacker_eve" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_123",
          razorpaySignature: validSig,
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000 },
        mockGatewayPayment: { status: "captured", order_id: "order_123", amount: 125000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "permission-denied");
    }
    assert.ok(thrown);
  });

  // Test 9: Order ID mismatch
  await test("verifyRazorpayPayment rejects mismatched order ID", async () => {
    const validSig = generateValidSignature("order_spoofed_999", "pay_123", testKeySecret);
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_spoofed_999",
          razorpaySignature: validSig,
        },
        bookingDoc: { userId: "user_alice", orderId: "order_authoritative_123", advanceAmount: 1250, totalFare: 5000 },
        mockGatewayPayment: { status: "captured", order_id: "order_spoofed_999", amount: 125000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 10: Gateway order_id mismatch
  await test("verifyRazorpayPayment rejects gateway order ID mismatch", async () => {
    const validSig = generateValidSignature("order_123", "pay_123", testKeySecret);
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_123",
          razorpaySignature: validSig,
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000 },
        mockGatewayPayment: { status: "captured", order_id: "order_different_gateway", amount: 125000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 11: Underpayment check
  await test("verifyRazorpayPayment unconditionally rejects gateway underpayment", async () => {
    const validSig = generateValidSignature("order_123", "pay_123", testKeySecret);
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_123",
          razorpaySignature: validSig,
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000 },
        mockGatewayPayment: { status: "captured", order_id: "order_123", amount: 10000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(thrown);
  });

  // Test 12: Legitimate payment flow
  await test("verifyRazorpayPayment succeeds when signature, ownership, order ID, and captured amount match", async () => {
    const validSig = generateValidSignature("order_123", "pay_123", testKeySecret);
    const result = await simulateVerifyPayment({
      auth: { uid: "user_alice" },
      data: {
        bookingId: "b_123",
        razorpayPaymentId: "pay_123",
        razorpayOrderId: "order_123",
        razorpaySignature: validSig,
      },
      bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000 },
      mockGatewayPayment: { status: "captured", order_id: "order_123", amount: 125000 },
    });
    assert.strictEqual(result.status, "success");
    assert.strictEqual(result.bookingId, "b_123");
    assert.strictEqual(result.paymentId, "pay_123");
  });

  // Test 13: verifyRazorpayPayment on a cancelled booking (Requirement 6)
  await test("verify on a cancelled booking: verifyRazorpayPayment rejects with failed-precondition", async () => {
    const validSig = generateValidSignature("order_123", "pay_123", testKeySecret);
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_123",
          razorpaySignature: validSig,
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 5000, status: "cancelled" },
        mockGatewayPayment: { status: "captured", order_id: "order_123", amount: 125000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "failed-precondition");
      assert.ok(err.message.includes("cancelled"));
    }
    assert.ok(thrown, "Expected failed-precondition on cancelled booking");
  });

  // Test 14: verifyRazorpayPayment throws when authoritative total is missing (Requirement 3)
  await test("verifyRazorpayPayment: throws if authoritative total is missing (no fallback to paidAmount)", async () => {
    const validSig = generateValidSignature("order_123", "pay_123", testKeySecret);
    let thrown = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_alice" },
        data: {
          bookingId: "b_123",
          razorpayPaymentId: "pay_123",
          razorpayOrderId: "order_123",
          razorpaySignature: validSig,
        },
        bookingDoc: { userId: "user_alice", orderId: "order_123", advanceAmount: 1250, totalFare: 0, totalAmount: 0 },
        mockGatewayPayment: { status: "captured", order_id: "order_123", amount: 125000 },
      });
    } catch (err) {
      thrown = true;
      assert.strictEqual(err.code, "failed-precondition");
      assert.ok(err.message.includes("missing authoritative total fare"));
    }
    assert.ok(thrown, "Expected failed-precondition on missing totalFare");
  });

  console.log("\n[3. razorpayWebhook Security & Transactional Hardening Tests (Requirement 1, 2, 6)]");

  // Test 15: Webhook wrong orderId (calls real razorpayWebhookHandler)
  await test("webhook wrong orderId: rejects payment when event order_id does not match booking storedOrderId", async () => {
    cancelStore.bookings.b_100 = { status: "pending", orderId: "order_authoritative_100", advanceAmount: 1250 };
    delete cancelStore.payments.b_100;
    cancelStore.notifications = [];

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_100",
            order_id: "order_attacker_spoofed",
            amount: 125000,
            currency: "INR",
            notes: { bookingId: "b_100" },
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, "order_id_mismatch");
    assert.strictEqual(cancelStore.bookings.b_100.status, "pending"); // No write
    assert.strictEqual(cancelStore.notifications.length, 0); // No notification
  });

  for (const [name, fields] of [
    ["zero advance and missing total", { advanceAmount: 0 }],
    ["missing advance", { totalAmount: 1000 }],
    ["zero advance", { totalAmount: 1000, advanceAmount: 0 }],
    ["negative advance", { totalAmount: 1000, advanceAmount: -5 }],
    ["invalid advance", { totalAmount: 1000, advanceAmount: "invalid" }],
  ]) {
    await test(`webhook rejects ${name} without confirming the booking`, async () => {
      cancelStore.bookings.b_200 = { status: "pending", orderId: "order_200", ...fields };
      delete cancelStore.payments.b_200;
      cancelStore.notifications = [];

      const entity = {
        id: "pay_200",
        order_id: "order_200",
        amount: 100000,
        currency: "INR",
        notes: { bookingId: "b_200" },
      };
      const rawPayload = JSON.stringify({
        event: "payment.captured",
        payload: { payment: { entity } },
      });
      const res = await callRealRazorpayWebhook({ rawPayload });
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.status, "missing_advance_amount");
      assert.strictEqual(cancelStore.bookings.b_200.status, "pending");
      assert.strictEqual(cancelStore.payments.b_200, undefined);
      assert.strictEqual(cancelStore.notifications.length, 0);
    });
  }

  // Test 17: Webhook duplicate event on already confirmed booking with SAME paymentId (calls real razorpayWebhookHandler)
  await test("webhook duplicate event: confirmed booking with SAME paymentId does nothing (no writes, no notifications)", async () => {
    cancelStore.bookings.b_300 = {
      status: "confirmed",
      orderId: "order_300",
      advanceAmount: 1250,
      paymentId: "pay_300_same",
    };
    cancelStore.payments.b_300 = { status: "completed", amount: 1250, originalConfirmed: true, paymentId: "pay_300_same" };
    cancelStore.notifications = [];
    cancelStore.payments_review = {};

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_300_same",
            order_id: "order_300",
            amount: 125000,
            currency: "INR",
            notes: { bookingId: "b_300" },
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, "already_confirmed");
    assert.strictEqual(cancelStore.payments.b_300.originalConfirmed, true); // No overwrite
    assert.strictEqual(Object.keys(cancelStore.payments_review).length, 0); // No payments_review doc written
    assert.strictEqual(cancelStore.notifications.length, 0); // No duplicate notification
  });

  // Test 17b: Confirmed booking with DIFFERENT captured paymentId writes separate payments_review doc WITHOUT touching existing payments doc
  await test("webhook conflicting payment: confirmed booking with DIFFERENT paymentId writes separate payments_review doc without touching existing payments doc", async () => {
    cancelStore.bookings.b_300_diff = {
      status: "confirmed",
      orderId: "order_300",
      advanceAmount: 1250,
      paymentId: "pay_300_existing",
    };
    cancelStore.payments.b_300_diff = {
      status: "completed",
      amount: 1250,
      originalConfirmed: true,
      paymentId: "pay_300_existing",
    };
    cancelStore.notifications = [];
    cancelStore.payments_review = {};

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_300_different",
            order_id: "order_300",
            amount: 125000,
            currency: "INR",
            notes: { bookingId: "b_300_diff" },
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, "requires_refund_review");
    // Existing payments doc NOT touched:
    assert.strictEqual(cancelStore.payments.b_300_diff.originalConfirmed, true);
    assert.strictEqual(cancelStore.payments.b_300_diff.paymentId, "pay_300_existing");
    assert.strictEqual(cancelStore.payments.b_300_diff.status, "completed");
    // Existing booking doc NOT touched:
    assert.strictEqual(cancelStore.bookings.b_300_diff.status, "confirmed");
    // Separate payments_review record written:
    const reviewDoc = cancelStore.payments_review["pay_300_different"];
    assert.ok(reviewDoc, "Expected payments_review document for pay_300_different");
    assert.strictEqual(reviewDoc.requiresRefundReview, true);
    assert.strictEqual(reviewDoc.status, "requires_refund_review");
    assert.strictEqual(reviewDoc.bookingId, "b_300_diff");
    assert.strictEqual(reviewDoc.existingPaymentId, "pay_300_existing");
    assert.strictEqual(cancelStore.notifications.length, 0); // No confirmed notification
  });

  // Test 18: Webhook replay after cancel+refund leaves payments doc untouched (Requirement 1)
  await test("webhook replay after cancel+refund leaves payments doc untouched (idempotent 200, no writes)", async () => {
    cancelStore.bookings.b_cancel_replay = {
      status: "cancelled",
      orderId: "order_cancel_replay",
      paymentId: "pay_replay_123",
      advanceAmount: 1250,
    };
    cancelStore.payments.b_cancel_replay = {
      bookingId: "b_cancel_replay",
      paymentId: "pay_replay_123",
      status: "cancelled",
      refundStatus: "completed",
      refundAmount: 1250,
      originalUntouched: true,
    };
    delete cancelStore.payments_review.pay_replay_123;
    cancelStore.notifications = [];

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_replay_123",
            order_id: "order_cancel_replay",
            amount: 125000,
            currency: "INR",
            notes: { bookingId: "b_cancel_replay" },
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });

    assert.strictEqual(res.status, 200);
    // Booking doc untouched:
    assert.strictEqual(cancelStore.bookings.b_cancel_replay.status, "cancelled");
    // Payments doc completely untouched:
    assert.strictEqual(cancelStore.payments.b_cancel_replay.originalUntouched, true);
    assert.strictEqual(cancelStore.payments.b_cancel_replay.status, "cancelled");
    assert.strictEqual(cancelStore.payments.b_cancel_replay.refundStatus, "completed");
    // No payments_review doc written:
    assert.strictEqual(cancelStore.payments_review.pay_replay_123, undefined);
    assert.strictEqual(cancelStore.notifications.length, 0);
  });

  // Test 18b: Webhook with DIFFERENT paymentId on cancelled booking writes ONLY to payments_review (Requirement 1)
  await test("webhook different paymentId on cancelled booking writes ONLY to payments_review (payments doc untouched)", async () => {
    cancelStore.bookings.b_cancel_diff = {
      status: "cancelled",
      orderId: "order_cancel_diff",
      paymentId: "pay_original_123",
      advanceAmount: 1250,
    };
    cancelStore.payments.b_cancel_diff = {
      bookingId: "b_cancel_diff",
      paymentId: "pay_original_123",
      status: "cancelled",
      refundStatus: "completed",
      refundAmount: 1250,
      originalUntouched: true,
    };
    delete cancelStore.payments_review.pay_new_conflicting;
    cancelStore.notifications = [];

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_new_conflicting",
            order_id: "order_cancel_diff",
            amount: 125000,
            currency: "INR",
            notes: { bookingId: "b_cancel_diff" },
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, "requires_refund_review");
    // Booking doc untouched:
    assert.strictEqual(cancelStore.bookings.b_cancel_diff.status, "cancelled");
    // Payments doc completely untouched:
    assert.strictEqual(cancelStore.payments.b_cancel_diff.originalUntouched, true);
    assert.strictEqual(cancelStore.payments.b_cancel_diff.paymentId, "pay_original_123");
    // Payments review doc created with requiresRefundReview: true
    const revDoc = cancelStore.payments_review.pay_new_conflicting;
    assert.ok(revDoc, "Expected payments_review document for pay_new_conflicting");
    assert.strictEqual(revDoc.requiresRefundReview, true);
    assert.strictEqual(revDoc.status, "requires_refund_review");
    assert.strictEqual(revDoc.bookingId, "b_cancel_diff");
    assert.strictEqual(revDoc.existingPaymentId, "pay_original_123");
    assert.strictEqual(cancelStore.notifications.length, 0);
  });

  // Test 19: Webhook refund.processed resolves via refundEntity.payment_id (calls real razorpayWebhookHandler)
  await test("webhook refund.processed: resolves booking via refundEntity.payment_id and updates payment", async () => {
    cancelStore.bookings = {};
    cancelStore.payments.b_500 = { razorpayPaymentId: "pay_target_500", status: "completed", amount: 1250 };
    cancelStore.notifications = [];

    const rawPayload = JSON.stringify({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_500",
            payment_id: "pay_target_500", // Booking resolved via payment_id lookup
            amount: 125000,
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(cancelStore.payments.b_500.refundStatus, "processed");
    assert.strictEqual(cancelStore.payments.b_500.refundAmount, 1250);
    assert.strictEqual(cancelStore.payments.b_500.refundPaymentId, "pay_target_500");
  });

  console.log("\n[4. approveBookingCancellation Real Cloud Function Handler Tests (Requirement 3)]");

  const adminAuth = { uid: "admin_tester", token: { admin: true, role: "admin" } };

  // Test 20: Real Handler - Bracket 72h+ (>= 72h): 0% deduction / Full Refund
  await test("real handler bracket 72h+: calculates 0% deduction and issues full refund", async () => {
    cancelStore.bookings.b_bracket_72h = {
      userId: "user_72h",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Trip rescheduled",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM", // 96h remaining
      totalFare: 10000,
      paymentId: "pay_72h",
    };
    cancelStore.payments.b_bracket_72h = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_72h",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_bracket_72h" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.deductionAmount, 0);
    assert.strictEqual(res.refundAmount, 2500);
    assert.strictEqual(res.refundStatus, "completed");
    assert.strictEqual(cancelStore.bookings.b_bracket_72h.cancellationPolicyBracket, "72h_plus");
    assert.strictEqual(cancelStore.bookings.b_bracket_72h.status, "cancelled");
  });

  // Test 21: Real Handler - Bracket 48-72h: Rs 200 flat deduction
  await test("real handler bracket 48-72h: calculates flat Rs 200 deduction", async () => {
    cancelStore.bookings.b_bracket_48_72h = {
      userId: "user_48h",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Emergency cancellation",
        requestedAt: new Date("2026-12-08T06:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM", // 54h remaining
      totalFare: 10000,
      paymentId: "pay_48h",
    };
    cancelStore.payments.b_bracket_48_72h = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_48h",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_bracket_48_72h" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.deductionAmount, 200);
    assert.strictEqual(res.refundAmount, 2300); // 2500 - 200 = 2300
    assert.strictEqual(cancelStore.bookings.b_bracket_48_72h.cancellationPolicyBracket, "48_72h");
  });

  // Test 22: Real Handler - Bracket 24-48h: 12.5% of total fare deduction
  await test("real handler bracket 24-48h: calculates 12.5% deduction on total fare", async () => {
    cancelStore.bookings.b_bracket_24_48h = {
      userId: "user_24h",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Personal issue",
        requestedAt: new Date("2026-12-09T06:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM", // 30h remaining
      totalFare: 10000,
      paymentId: "pay_24h",
    };
    cancelStore.payments.b_bracket_24_48h = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_24h",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_bracket_24_48h" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.deductionAmount, 1250); // 12.5% of 10000 = 1250
    assert.strictEqual(res.refundAmount, 1250); // 2500 - 1250 = 1250
    assert.strictEqual(cancelStore.bookings.b_bracket_24_48h.cancellationPolicyBracket, "24_48h");
  });

  // Test 23: Real Handler - Bracket 12-24h: 18.75% of total fare deduction
  await test("real handler bracket 12-24h: calculates 18.75% deduction on total fare", async () => {
    cancelStore.bookings.b_bracket_12_24h = {
      userId: "user_12h",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Urgent cancellation",
        requestedAt: new Date("2026-12-09T18:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM", // 18h remaining
      totalFare: 10000,
      paymentId: "pay_12h",
    };
    cancelStore.payments.b_bracket_12_24h = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_12h",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_bracket_12_24h" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.deductionAmount, 1875); // 18.75% of 10000 = 1875
    assert.strictEqual(res.refundAmount, 625); // 2500 - 1875 = 625
    assert.strictEqual(cancelStore.bookings.b_bracket_12_24h.cancellationPolicyBracket, "12_24h");
  });

  // Test 24: Real Handler - Bracket <12h: 25% of total fare deduction
  await test("real handler bracket <12h: calculates 25% deduction on total fare", async () => {
    cancelStore.bookings.b_bracket_under_12h = {
      userId: "user_under_12h",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Last minute cancel",
        requestedAt: new Date("2026-12-10T06:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM", // 6h remaining
      totalFare: 10000,
      paymentId: "pay_under12",
    };
    cancelStore.payments.b_bracket_under_12h = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_under12",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_bracket_under_12h" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.deductionAmount, 2500); // 25% of 10000 = 2500
    assert.strictEqual(res.refundAmount, 0); // 2500 - 2500 = 0
    assert.strictEqual(cancelStore.bookings.b_bracket_under_12h.cancellationPolicyBracket, "under_12h");
  });

  // Test 24b: approveBookingCancellation verifies booking status BEFORE calling Razorpay (fails if not cancellation_requested)
  await test("approveBookingCancellation: verifies booking status BEFORE calling Razorpay (fails if not cancellation_requested)", async () => {
    cancelStore.bookings.b_not_cancellation_req = {
      userId: "user_not_req",
      status: "confirmed", // Not cancellation_requested!
      orderId: "order_not_req",
      totalFare: 10000,
      paymentId: "pay_not_req",
    };
    cancelStore.payments.b_not_cancellation_req = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_not_req",
    };

    let caughtErr = null;
    try {
      await approveBookingCancellation.run({
        auth: adminAuth,
        data: { bookingId: "b_not_cancellation_req" },
      });
    } catch (err) {
      caughtErr = err;
    }

    assert.ok(caughtErr, "Expected non-cancellation_requested booking to be rejected");
    assert.strictEqual(caughtErr.code, "failed-precondition");
    assert.strictEqual(cancelStore.bookings.b_not_cancellation_req.status, "confirmed"); // Untouched!
  });

  // Test 24c: approveBookingCancellation writes gateway refund id to reconcile record immediately after refund call
  await test("approveBookingCancellation writes gateway refund id to reconcile record immediately after refund call", async () => {
    cancelStore.bookings.b_reconcile_check = {
      userId: "user_reconcile",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Trip cancelled",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_reconcile",
    };
    cancelStore.payments.b_reconcile_check = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_reconcile",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_reconcile_check" },
    });

    assert.strictEqual(res.success, true);
    const recDoc = cancelStore.refund_pending_reconcile.b_reconcile_check;
    assert.ok(recDoc, "Expected reconcile doc to exist");
    assert.ok(recDoc.gatewayRefundId || recDoc.refundId, "Expected gatewayRefundId to be written to reconcile record");
    assert.strictEqual(recDoc.refundAmount, 2500);
    assert.strictEqual(recDoc.status, "completed");
  });

  // Test 25: Real Handler - Unparseable trip date throws HttpsError invalid-argument
  await test("real handler unparseable trip date: throws HttpsError invalid-argument", async () => {
    cancelStore.bookings.b_unparseable_date = {
      userId: "user_bad_date",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Cancel trip",
        requestedAt: new Date(),
      },
      departureDateTime: "invalid-trip-date-non-parseable",
      date: null,
      travelDate: null,
      startDate: null,
      totalFare: 10000,
    };

    let caughtError = null;
    try {
      await approveBookingCancellation.run({
        auth: adminAuth,
        data: { bookingId: "b_unparseable_date" },
      });
    } catch (err) {
      caughtError = err;
    }

    assert.ok(caughtError, "Expected approveBookingCancellation to throw");
    assert.strictEqual(caughtError.code, "invalid-argument");
  });

  // Test 26: Real Handler - Unpaid booking refunds 0 and skips gateway call
  await test("real handler unpaid booking: refunds 0 and skips payment gateway refund call", async () => {
    cancelStore.bookings.b_unpaid_booking = {
      userId: "user_unpaid",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Customer did not pay",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
    };
    // No entry in cancelStore.payments (collectedAmount = 0)

    const initialGatewayCalls = gatewayRefundCalls.length;
    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_unpaid_booking" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.refundAmount, 0);
    assert.strictEqual(res.refundStatus, "not_applicable");
    assert.strictEqual(gatewayRefundCalls.length, initialGatewayCalls, "No gateway refund call should be made");
    assert.strictEqual(cancelStore.bookings.b_unpaid_booking.status, "cancelled");
  });

  // Test 27: Real Handler - Double-approve race creates only one refund (atomic idempotency lock)
  await test("real handler double-approve race: atomic idempotency lock rejects duplicate call", async () => {
    cancelStore.bookings.b_double_approve = {
      userId: "user_race",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "First cancel attempt",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_race_1",
    };
    cancelStore.payments.b_double_approve = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_race_1",
    };

    // First call succeeds
    const firstRes = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_double_approve" },
    });
    assert.strictEqual(firstRes.success, true);

    // Second call immediately attempts to approve same booking
    let secondError = null;
    try {
      await approveBookingCancellation.run({
        auth: adminAuth,
        data: { bookingId: "b_double_approve" },
      });
    } catch (err) {
      secondError = err;
    }

    assert.ok(secondError, "Expected second approval to be blocked by idempotency lock");
    assert.ok(
      secondError.code === "already-exists" || secondError.code === "failed-precondition",
      `Expected already-exists or failed-precondition, got ${secondError.code}`
    );
  });

  // Test 28: Real Handler - Refund never exceeds captured amount
  await test("real handler captured cap: refund never exceeds captured amount", async () => {
    cancelStore.bookings.b_captured_cap = {
      userId: "user_cap",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Early cancel",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_cap",
    };
    // Suppose captured amount was only 500
    cancelStore.payments.b_captured_cap = {
      status: "completed",
      amount: 500,
      razorpayPaymentId: "pay_cap",
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_captured_cap" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.refundAmount, 500); // Capped at captured amount
    assert.strictEqual(cancelStore.bookings.b_captured_cap.refundAmount, 500);
  });

  // Test 29: Real Handler - Client-supplied refund fields are ignored
  await test("real handler tamper resistance: ignores client-supplied refund and deduction fields", async () => {
    cancelStore.bookings.b_tamper_client = {
      userId: "user_tamper",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Client trying to game refund",
        requestedAt: new Date("2026-12-09T06:00:00.000Z"), // 30h remaining -> 24-48h bracket (12.5% deduction)
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_tamper",
    };
    cancelStore.payments.b_tamper_client = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_tamper",
    };

    // Client passes arbitrary tampered fields in request payload
    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: {
        bookingId: "b_tamper_client",
        refundAmount: 99999, // Client claims 99k refund
        refund: 99999,
        deductionAmount: 0,
        cancellationDeduction: 0,
      },
    });

    assert.strictEqual(res.success, true);
    // Must be calculated authoritatively server-side: 10000 * 12.5% = 1250 deduction, refund = 1250
    assert.strictEqual(res.deductionAmount, 1250);
    assert.strictEqual(res.refundAmount, 1250);
    assert.strictEqual(cancelStore.bookings.b_tamper_client.refundAmount, 1250);
  });

  // Test 30: Razorpay lookup failure keeps booking pending (Requirement 5)
  await test("Razorpay lookup failure keeps booking pending: aborts without cancelling or refunding 0", async () => {
    cancelStore.bookings.b_rzp_lookup_fail = {
      userId: "user_lookup_fail",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Gateway check test",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_bad_lookup",
    };
    // No payments doc exists for b_rzp_lookup_fail, so it must query Razorpay gateway
    delete cancelStore.payments.b_rzp_lookup_fail;

    // Simulate gateway lookup error (HTTP 500)
    mockRzpPaymentLookup = async (url) => {
      if (url.includes("pay_bad_lookup")) {
        return { ok: false, status: 500, json: async () => ({ error: "Gateway down" }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: "captured", amount: 250000, amount_refunded: 0 }) };
    };

    let caughtError = null;
    try {
      await approveBookingCancellation.run({
        auth: adminAuth,
        data: { bookingId: "b_rzp_lookup_fail" },
      });
    } catch (err) {
      caughtError = err;
    }

    assert.ok(caughtError, "Expected approveBookingCancellation to abort on Razorpay lookup failure");
    assert.strictEqual(caughtError.code, "unavailable");
    // CRITICAL: Booking MUST remain in cancellation_requested, NOT cancelled with refund 0!
    assert.strictEqual(cancelStore.bookings.b_rzp_lookup_fail.status, "cancellation_requested");
    assert.strictEqual(cancelStore.bookings.b_rzp_lookup_fail.cancellation.status, "pending");
    assert.strictEqual(cancelStore.bookings.b_rzp_lookup_fail.refundAmount, undefined);
  });

  // Test 31: Handler failure after lock marks lock failed and reconcile failed (Requirement 1 & 5)
  await test("handler failure after lock: marks lock as failed and reconcile record as failed", async () => {
    const lockDoc = cancelStore.idempotency_locks["refund_b_rzp_lookup_fail"];
    const reconcileDoc = cancelStore.refund_pending_reconcile["b_rzp_lookup_fail"];

    assert.ok(lockDoc, "Lock document should exist");
    assert.strictEqual(lockDoc.status, "failed");
    assert.ok(lockDoc.error, "Lock document should record error description");

    assert.ok(reconcileDoc, "Reconcile document should exist");
    assert.strictEqual(reconcileDoc.status, "failed");
    assert.ok(reconcileDoc.error, "Reconcile document should record error description");
  });

  // Test 32: Retry after failure works (Requirement 5)
  await test("retry after failure works: succeeds once payment gateway succeeds and completes lock/reconcile", async () => {
    // Now gateway connectivity is restored for this payment
    mockRzpPaymentLookup = async (url) => {
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "captured", amount: 250000, amount_refunded: 0 }),
      };
    };

    const retryRes = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_rzp_lookup_fail" },
    });

    assert.strictEqual(retryRes.success, true);
    assert.strictEqual(retryRes.status, "cancelled");
    assert.strictEqual(retryRes.refundAmount, 2500); // 72h+ bracket -> full refund of ₹2,500
    assert.strictEqual(cancelStore.bookings.b_rzp_lookup_fail.status, "cancelled");
    assert.strictEqual(cancelStore.idempotency_locks["refund_b_rzp_lookup_fail"].status, "completed");
    assert.strictEqual(cancelStore.refund_pending_reconcile["b_rzp_lookup_fail"].status, "completed");
  });

  console.log("\n[5. Session 5 Regression & Security Hardening Tests (Requirement 6)]");

  // Test 33: A 6:00 AM IST trip at exactly 72h/48h/24h/12h boundaries (verify correct bracket with server timezone set to UTC)
  await test("6:00 AM IST trip at exact boundaries (72h, 48h, 24h, 12h) calculates exact brackets under UTC", async () => {
    // 1. Verify parseTripStartDateTimeServer produces exact IST departure in UTC
    const istBooking = {
      travelDate: "2026-12-10",
      departureTime: "06:00 AM",
    };
    const departure = parseTripStartDateTimeServer(istBooking);
    // 06:00 IST on 2026-12-10 is 00:30 UTC on 2026-12-10
    assert.strictEqual(departure.toISOString(), "2026-12-10T00:30:00.000Z");

    // 2. Exact 72h boundary (tripStart - 72h = 2026-12-07T00:30:00.000Z) -> 72h_plus (0% deduction)
    cancelStore.bookings.b_bound_72h = {
      userId: "user_bound_72h",
      status: "cancellation_requested",
      travelDate: "2026-12-10",
      departureTime: "06:00 AM",
      totalFare: 10000,
      paymentId: "pay_bound_72h",
      cancellation: {
        status: "pending",
        requestedAt: new Date("2026-12-07T00:30:00.000Z"),
      },
    };
    cancelStore.payments.b_bound_72h = { status: "completed", amount: 2500, razorpayPaymentId: "pay_bound_72h" };
    const res72 = await approveBookingCancellation.run({ auth: adminAuth, data: { bookingId: "b_bound_72h" } });
    assert.strictEqual(cancelStore.bookings.b_bound_72h.cancellationPolicyBracket, "72h_plus");
    assert.strictEqual(res72.deductionAmount, 0);
    assert.strictEqual(res72.refundAmount, 2500);

    // 3. Exact 48h boundary (tripStart - 48h = 2026-12-08T00:30:00.000Z) -> 48_72h (Rs 200 deduction)
    cancelStore.bookings.b_bound_48h = {
      userId: "user_bound_48h",
      status: "cancellation_requested",
      travelDate: "2026-12-10",
      departureTime: "06:00 AM",
      totalFare: 10000,
      paymentId: "pay_bound_48h",
      cancellation: {
        status: "pending",
        requestedAt: new Date("2026-12-08T00:30:00.000Z"),
      },
    };
    cancelStore.payments.b_bound_48h = { status: "completed", amount: 2500, razorpayPaymentId: "pay_bound_48h" };
    const res48 = await approveBookingCancellation.run({ auth: adminAuth, data: { bookingId: "b_bound_48h" } });
    assert.strictEqual(cancelStore.bookings.b_bound_48h.cancellationPolicyBracket, "48_72h");
    assert.strictEqual(res48.deductionAmount, 200);
    assert.strictEqual(res48.refundAmount, 2300);

    // 4. Exact 24h boundary (tripStart - 24h = 2026-12-09T00:30:00.000Z) -> 24_48h (12.5% deduction)
    cancelStore.bookings.b_bound_24h = {
      userId: "user_bound_24h",
      status: "cancellation_requested",
      travelDate: "2026-12-10",
      departureTime: "06:00 AM",
      totalFare: 10000,
      paymentId: "pay_bound_24h",
      cancellation: {
        status: "pending",
        requestedAt: new Date("2026-12-09T00:30:00.000Z"),
      },
    };
    cancelStore.payments.b_bound_24h = { status: "completed", amount: 2500, razorpayPaymentId: "pay_bound_24h" };
    const res24 = await approveBookingCancellation.run({ auth: adminAuth, data: { bookingId: "b_bound_24h" } });
    assert.strictEqual(cancelStore.bookings.b_bound_24h.cancellationPolicyBracket, "24_48h");
    assert.strictEqual(res24.deductionAmount, 1250);
    assert.strictEqual(res24.refundAmount, 1250);

    // 5. Exact 12h boundary (tripStart - 12h = 2026-12-09T12:30:00.000Z) -> 12_24h (18.75% deduction)
    cancelStore.bookings.b_bound_12h = {
      userId: "user_bound_12h",
      status: "cancellation_requested",
      travelDate: "2026-12-10",
      departureTime: "06:00 AM",
      totalFare: 10000,
      paymentId: "pay_bound_12h",
      cancellation: {
        status: "pending",
        requestedAt: new Date("2026-12-09T12:30:00.000Z"),
      },
    };
    cancelStore.payments.b_bound_12h = { status: "completed", amount: 2500, razorpayPaymentId: "pay_bound_12h" };
    const res12 = await approveBookingCancellation.run({ auth: adminAuth, data: { bookingId: "b_bound_12h" } });
    assert.strictEqual(cancelStore.bookings.b_bound_12h.cancellationPolicyBracket, "12_24h");
    assert.strictEqual(res12.deductionAmount, 1875);
    assert.strictEqual(res12.refundAmount, 625);
  });

  // Test 34: Missing or unparseable trip time throws invalid-argument
  await test("missing trip departure time throws invalid-argument (never defaults to 6:00 AM)", async () => {
    let missingThrown = false;
    try {
      parseTripStartDateTimeServer({ travelDate: "2026-12-10" });
    } catch (err) {
      missingThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("Missing authoritative trip departure time"));
    }
    assert.ok(missingThrown, "Expected missing departure time to throw");

    let unparseableThrown = false;
    try {
      parseTripStartDateTimeServer({ travelDate: "2026-12-10", departureTime: "morning" });
    } catch (err) {
      unparseableThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("Unparseable trip departure time format"));
    }
    assert.ok(unparseableThrown, "Expected unparseable departure time to throw");
  });

  // Test 34b: Bare Timestamp or Date object without departure time throws invalid-argument (Requirement 3)
  await test("bare Timestamp/Date without time field throws invalid-argument", async () => {
    let dateObjThrown = false;
    try {
      parseTripStartDateTimeServer({ departureDate: new Date("2026-12-10T00:00:00.000Z") });
    } catch (err) {
      dateObjThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("bare Timestamp or Date"));
    }
    assert.ok(dateObjThrown, "Expected bare Date to throw without time field");

    let timestampObjThrown = false;
    try {
      parseTripStartDateTimeServer({ departureDate: { seconds: 1795000000, nanoseconds: 0 } });
    } catch (err) {
      timestampObjThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("bare Timestamp or Date"));
    }
    assert.ok(timestampObjThrown, "Expected bare Timestamp to throw without time field");

    // With a time field, bare Date succeeds
    const parsedWithTime = parseTripStartDateTimeServer({
      departureDate: new Date("2026-12-10T00:00:00.000Z"),
      departureTime: "06:00 AM",
    });
    assert.ok(parsedWithTime instanceof Date);
    assert.strictEqual(isNaN(parsedWithTime.getTime()), false);
  });

  // Test 34c: Unsupported rawDate types throw invalid-argument (Requirement 3)
  await test("unsupported rawDate types throw invalid-argument", async () => {
    let numThrown = false;
    try {
      parseTripStartDateTimeServer({ departureDate: 1795000000000, departureTime: "06:00 AM" });
    } catch (err) {
      numThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("Unsupported departure date type"));
    }
    assert.ok(numThrown, "Expected numeric timestamp to throw");

    let boolThrown = false;
    try {
      parseTripStartDateTimeServer({ departureDate: true, departureTime: "06:00 AM" });
    } catch (err) {
      boolThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("Unsupported departure date type"));
    }
    assert.ok(boolThrown, "Expected boolean to throw");

    let arrayThrown = false;
    try {
      parseTripStartDateTimeServer({ departureDate: ["2026-12-10"], departureTime: "06:00 AM" });
    } catch (err) {
      arrayThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
      assert.ok(err.message.includes("Unsupported departure date type"));
    }
    assert.ok(arrayThrown, "Expected array to throw");
  });

  // Test 34d: Invalid final Date throws invalid-argument (Requirement 3)
  await test("invalid final Date throws invalid-argument", async () => {
    let invalidThrown = false;
    try {
      parseTripStartDateTimeServer({ departureDate: "invalid-date-format", departureTime: "10:00 AM" });
    } catch (err) {
      invalidThrown = true;
      assert.strictEqual(err.code, "invalid-argument");
    }
    assert.ok(invalidThrown, "Expected invalid date string to throw");
  });

  // Test 35: Webhook-before-verify then verify returns success (idempotent)
  await test("webhook-before-verify then verify returns success idempotently", async () => {
    cancelStore.bookings.b_race_test = {
      userId: "user_race_test",
      status: "pending",
      orderId: "order_race_test_123",
      advanceAmount: 2500,
      totalFare: 10000,
    };
    delete cancelStore.payments.b_race_test;
    cancelStore.notifications = [];

    // Step 1: Webhook arrives first and confirms the booking
    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_race_test_123",
            order_id: "order_race_test_123",
            amount: 250000,
            currency: "INR",
            notes: { bookingId: "b_race_test" },
          },
        },
      },
    });
    const whRes = await callRealRazorpayWebhook({ rawPayload });
    assert.strictEqual(whRes.status, 200);
    assert.strictEqual(cancelStore.bookings.b_race_test.status, "confirmed");
    assert.strictEqual(cancelStore.bookings.b_race_test.paymentId, "pay_race_test_123");

    // Step 2: Client verify arrives after webhook confirmation with the same paymentId
    const validClientSig = generateValidSignature("order_race_test_123", "pay_race_test_123", testKeySecret);
    const verifyRes = await simulateVerifyPayment({
      auth: { uid: "user_race_test" },
      data: {
        bookingId: "b_race_test",
        razorpayOrderId: "order_race_test_123",
        razorpayPaymentId: "pay_race_test_123",
        razorpaySignature: validClientSig,
      },
      bookingDoc: cancelStore.bookings.b_race_test,
      mockGatewayPayment: { status: "captured", order_id: "order_race_test_123", amount: 250000 },
    });

    assert.strictEqual(verifyRes.status, "success");
    assert.strictEqual(verifyRes.idempotent, true);
  });

  // Test 36: Verify after a different paymentId fails
  await test("verify after a different paymentId fails with failed-precondition", async () => {
    const bookingDoc = {
      userId: "user_race_test",
      status: "confirmed",
      orderId: "order_race_test_123",
      paymentId: "pay_legitimate_123",
      advanceAmount: 2500,
      totalFare: 10000,
    };
    const forgedSig = generateValidSignature("order_race_test_123", "pay_different_999", testKeySecret);

    let verifyFailed = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_race_test" },
        data: {
          bookingId: "b_race_test",
          razorpayOrderId: "order_race_test_123",
          razorpayPaymentId: "pay_different_999",
          razorpaySignature: forgedSig,
        },
        bookingDoc,
        mockGatewayPayment: { status: "captured", order_id: "order_race_test_123", amount: 250000 },
      });
    } catch (err) {
      verifyFailed = true;
      assert.strictEqual(err.code, "failed-precondition");
      assert.ok(err.message.includes("pay_legitimate_123"));
    }
    assert.ok(verifyFailed, "Expected verify with different paymentId to fail");
  });

  // Test 37: Confirming a 'cancellation_requested' booking is rejected in both verify and webhook
  await test("confirming a cancellation_requested booking is rejected in both verify and webhook", async () => {
    // 1. In verifyRazorpayPayment:
    const validClientSig = generateValidSignature("order_cancel_req_1", "pay_cancel_req_1", testKeySecret);
    let verifyRejected = false;
    try {
      await simulateVerifyPayment({
        auth: { uid: "user_cancel_req" },
        data: {
          bookingId: "b_cancel_req",
          razorpayOrderId: "order_cancel_req_1",
          razorpayPaymentId: "pay_cancel_req_1",
          razorpaySignature: validClientSig,
        },
        bookingDoc: {
          userId: "user_cancel_req",
          status: "cancellation_requested",
          orderId: "order_cancel_req_1",
          advanceAmount: 2500,
          totalFare: 10000,
        },
        mockGatewayPayment: { status: "captured", order_id: "order_cancel_req_1", amount: 250000 },
      });
    } catch (err) {
      verifyRejected = true;
      assert.strictEqual(err.code, "failed-precondition");
      assert.ok(err.message.includes("cancellation_requested"));
    }
    assert.ok(verifyRejected, "Expected verify on cancellation_requested to fail");

    // 2. In webhook (writes payments_review doc with requiresRefundReview: true, returns 200, preserves status):
    cancelStore.bookings.b_cancel_req = {
      userId: "user_cancel_req",
      status: "cancellation_requested",
      orderId: "order_cancel_req_1",
      advanceAmount: 2500,
      totalFare: 10000,
    };
    delete cancelStore.payments.b_cancel_req;
    delete cancelStore.payments_review.pay_cancel_req_1;
    cancelStore.notifications = [];

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_cancel_req_1",
            order_id: "order_cancel_req_1",
            amount: 250000,
            currency: "INR",
            notes: { bookingId: "b_cancel_req" },
          },
        },
      },
    });
    const whRes = await callRealRazorpayWebhook({ rawPayload });
    assert.strictEqual(whRes.status, 200);
    assert.strictEqual(whRes.body.status, "requires_refund_review");
    assert.strictEqual(cancelStore.bookings.b_cancel_req.status, "cancellation_requested");
    assert.strictEqual(cancelStore.payments_review.pay_cancel_req_1.requiresRefundReview, true);
    assert.strictEqual(cancelStore.payments_review.pay_cancel_req_1.status, "requires_refund_review");
    assert.strictEqual(cancelStore.payments.b_cancel_req, undefined); // payments doc untouched!
    assert.strictEqual(cancelStore.notifications.length, 0);
  });

  // Test 38: Non-INR webhook rejected with HTTP 400
  await test("non-INR webhook is rejected with HTTP 400", async () => {
    cancelStore.bookings.b_usd_test = { status: "pending", orderId: "order_usd_123", advanceAmount: 2500 };
    delete cancelStore.payments.b_usd_test;
    cancelStore.notifications = [];

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_usd_123",
            order_id: "order_usd_123",
            amount: 5000,
            currency: "USD", // Non-INR currency
            notes: { bookingId: "b_usd_test" },
          },
        },
      },
    });
    const whRes = await callRealRazorpayWebhook({ rawPayload });
    assert.strictEqual(whRes.status, 400);
    assert.ok(whRes.body.error.includes("currency must be INR"));
    assert.strictEqual(cancelStore.bookings.b_usd_test.status, "pending"); // Preserved pending
    assert.strictEqual(cancelStore.notifications.length, 0);
  });

  // Test 39: approveBookingCancellation stale-lock recovery (> 10 mins) reclaims lock after checking Razorpay refunds and succeeds (Requirement 2)
  await test("approveBookingCancellation stale-lock recovery (> 10 mins) reclaims lock after checking Razorpay refunds and succeeds", async () => {
    cancelStore.bookings.b_stale_lock = {
      userId: "user_stale_lock",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Stale lock recovery test",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_stale_123",
    };
    cancelStore.payments.b_stale_lock = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_stale_123",
    };
    // Seed stale lock older than 10 minutes (15 minutes ago)
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    cancelStore.idempotency_locks["refund_b_stale_lock"] = {
      bookingId: "b_stale_lock",
      status: "processing",
      lockedAt: fifteenMinutesAgo,
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_stale_lock" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.refundAmount, 2500);
    assert.strictEqual(cancelStore.bookings.b_stale_lock.status, "cancelled");
    assert.strictEqual(cancelStore.idempotency_locks["refund_b_stale_lock"].status, "completed");
  });

  // Test 40: approveBookingCancellation active lock (< 10 mins) is not stale and throws already-exists (Requirement 2)
  await test("approveBookingCancellation active lock (< 10 mins) throws already-exists", async () => {
    cancelStore.bookings.b_active_lock = {
      userId: "user_active_lock",
      status: "cancellation_requested",
      cancellation: {
        status: "pending",
        reason: "Active lock test",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_active_123",
    };
    cancelStore.payments.b_active_lock = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_active_123",
    };
    // Seed active lock created 2 minutes ago
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
    cancelStore.idempotency_locks["refund_b_active_lock"] = {
      bookingId: "b_active_lock",
      status: "processing",
      lockedAt: twoMinutesAgo,
    };

    let lockErr = null;
    try {
      await approveBookingCancellation.run({
        auth: adminAuth,
        data: { bookingId: "b_active_lock" },
      });
    } catch (err) {
      lockErr = err;
    }

    assert.ok(lockErr, "Expected active lock to reject approval");
    assert.strictEqual(lockErr.code, "already-exists");
    assert.strictEqual(cancelStore.bookings.b_active_lock.status, "cancellation_requested");
  });

  // Test 41: parseTripStartDateTimeServer parses exact document shape written by createBooking (Requirement 4)
  await test("parseTripStartDateTimeServer parses exact document shape written by createBooking", async () => {
    const createBookingFixture = {
      userId: "user_fixture_123",
      vehicleType: "Sedan",
      startLocation: "Bangalore",
      pickupLocation: "Bangalore",
      origin: "Bangalore",
      majorDestinations: ["Mysore"],
      detailedDestinations: [],
      secondaryStops: [],
      orderedItinerary: [
        { name: "Bangalore", type: "pickup", distanceKm: 0 },
        { name: "Mysore", type: "destination", distanceKm: 145 },
      ],
      routeLegs: [],
      legs: [],
      requestedStartDate: "2026-12-10",
      requestedEndDate: "2026-12-12",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      tripTime: "06:00 AM",
      time: "06:00 AM",
      departureDate: "2026-12-10",
      departureTime: "06:00 AM",
      travelDate: "2026-12-10",
      status: "pending",
      tripDays: 3,
      totalAmount: 10000,
      estimatedFare: 10000,
      totalFare: 10000,
      advancePercent: 25,
      advanceAmount: 2500,
      balanceDue: 7500,
      remainingBalance: 7500,
    };

    const tripStart = parseTripStartDateTimeServer(createBookingFixture);
    assert.ok(tripStart instanceof Date);
    assert.strictEqual(tripStart.toISOString(), "2026-12-10T00:30:00.000Z"); // 06:00 IST is 00:30 UTC
  });

  // Test 42: approveBookingCancellation starting from 'cancellation_processing' with a stale lock (> 10 mins) reclaims lock and succeeds (Requirement 1)
  await test("approveBookingCancellation starting from 'cancellation_processing' with a stale lock (> 10 mins) reclaims lock and succeeds", async () => {
    cancelStore.bookings.b_stale_processing = {
      userId: "user_stale_proc",
      status: "cancellation_processing",
      bookingStatus: "cancellation_processing",
      cancellation: {
        status: "pending",
        reason: "Stale lock processing recovery test",
        requestedAt: new Date("2026-12-06T12:00:00.000Z"),
      },
      departureDate: "2026-12-10",
      departureTime: "05:30 PM",
      totalFare: 10000,
      paymentId: "pay_proc_123",
    };
    cancelStore.payments.b_stale_processing = {
      status: "completed",
      amount: 2500,
      razorpayPaymentId: "pay_proc_123",
    };
    // Seed stale lock older than 10 minutes (12 minutes ago)
    const twelveMinutesAgo = new Date(Date.now() - 12 * 60 * 1000);
    cancelStore.idempotency_locks["refund_b_stale_processing"] = {
      bookingId: "b_stale_processing",
      status: "processing",
      lockedAt: twelveMinutesAgo,
    };

    const res = await approveBookingCancellation.run({
      auth: adminAuth,
      data: { bookingId: "b_stale_processing" },
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.refundAmount, 2500);
    assert.strictEqual(cancelStore.bookings.b_stale_processing.status, "cancelled");
    assert.strictEqual(cancelStore.bookings.b_stale_processing.bookingStatus, "cancelled");
    assert.strictEqual(cancelStore.idempotency_locks["refund_b_stale_processing"].status, "completed");
  });

  // Test 43: razorpayWebhookHandler: payment.captured with NO resolvable booking writes payments_review and returns 200 (Requirement 3)
  await test("razorpayWebhookHandler: payment.captured with no resolvable booking writes payments_review and returns 200", async () => {
    cancelStore.payments_review = cancelStore.payments_review || {};

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_unresolvable_no_notes",
            order_id: "order_orphan_123",
            amount: 500000, // ₹5,000
            currency: "INR",
            notes: {}, // No bookingId or userId
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, "requires_refund_review");
    assert.strictEqual(res.body.unresolvableBooking, true);

    const reviewDoc = cancelStore.payments_review.pay_unresolvable_no_notes;
    assert.ok(reviewDoc, "Expected payments_review document to be created");
    assert.strictEqual(reviewDoc.requiresRefundReview, true);
    assert.strictEqual(reviewDoc.amount, 5000);
    assert.strictEqual(reviewDoc.bookingId, null);
    assert.strictEqual(reviewDoc.bookingStatusAtCapture, "unresolved");
  });

  // Test 44: razorpayWebhookHandler: payment.captured with non-existent booking ID writes payments_review and returns 200 (Requirement 3)
  await test("razorpayWebhookHandler: payment.captured with non-existent booking ID writes payments_review and returns 200", async () => {
    cancelStore.payments_review = cancelStore.payments_review || {};

    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_unresolvable_missing_booking",
            order_id: "order_missing_booking_456",
            amount: 350000, // ₹3,500
            currency: "INR",
            notes: {
              bookingId: "b_does_not_exist_in_db",
              userId: "user_orphan_456",
            },
          },
        },
      },
    });

    const res = await callRealRazorpayWebhook({ rawPayload });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, "requires_refund_review");

    const reviewDoc = cancelStore.payments_review.pay_unresolvable_missing_booking;
    assert.ok(reviewDoc, "Expected payments_review document to be created");
    assert.strictEqual(reviewDoc.requiresRefundReview, true);
    assert.strictEqual(reviewDoc.amount, 3500);
    assert.strictEqual(reviewDoc.bookingId, "b_does_not_exist_in_db");
    assert.strictEqual(reviewDoc.bookingStatusAtCapture, "not_found");
  });

  // Test 45: onPaymentsReviewCreatedHandler: reads real field names (amount, refundReviewReason) and writes admin alert to notifications (Requirement 2)
  await test("onPaymentsReviewCreatedHandler: reads real fields amount & refundReviewReason, writes admin alert to notifications", async () => {
    cancelStore.notifications = [];

    const mockEvent = {
      params: { reviewId: "pay_review_alert_test" },
      data: {
        data: () => ({
          bookingId: "b_test_alert_123",
          paymentId: "pay_review_alert_test",
          amount: 4200, // Real field name
          refundReviewReason: "Payment captured on non-pending booking (stored payment: pay_original)", // Real field name
          requiresRefundReview: true,
        }),
      },
    };

    await onPaymentsReviewCreatedHandler(mockEvent);

    assert.strictEqual(cancelStore.notifications.length, 1);
    const alertNotif = cancelStore.notifications[0];
    assert.strictEqual(alertNotif.type, "PAYMENTS_REVIEW_ALERT");
    assert.strictEqual(alertNotif.targetRole, "admin");
    assert.strictEqual(alertNotif.amount, 4200);
    assert.strictEqual(alertNotif.refundReviewReason, "Payment captured on non-pending booking (stored payment: pay_original)");
    assert.ok(alertNotif.message.includes("₹4200"));
    assert.ok(alertNotif.message.includes("pay_review_alert_test"));
  });

  // Test 46: onPaymentsReviewCreatedHandler: safe try/catch ensures Slack / webhook outage never throws (Requirement 2)
  await test("onPaymentsReviewCreatedHandler: swallows webhook / fetch outage without throwing (no retry storm)", async () => {
    process.env.SECURITY_ALERT_WEBHOOK_URL = "https://hooks.slack.com/services/mock/fail";

    // Mock global fetch to reject simulating Slack API downtime / network outage
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
      if (url.includes("hooks.slack.com")) {
        throw new Error("ETIMEDOUT: Slack API unreachable");
      }
      return originalFetch(url);
    };

    try {
      const mockEvent = {
        params: { reviewId: "pay_outage_test" },
        data: {
          data: () => ({
            bookingId: "b_outage_123",
            paymentId: "pay_outage_test",
            amount: 2500,
            refundReviewReason: "Outage resilience test",
          }),
        },
      };

      // Handler must not throw
      let threw = false;
      try {
        await onPaymentsReviewCreatedHandler(mockEvent);
      } catch (err) {
        threw = true;
      }
      assert.strictEqual(threw, false, "Expected handler to swallow webhook outage safely without throwing");
    } finally {
      global.fetch = originalFetch;
      delete process.env.SECURITY_ALERT_WEBHOOK_URL;
    }
  });

  console.log("\n==========================================================");
  console.log(`TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
  console.log("==========================================================");

  if (failed > 0) process.exit(1);
}

runSuite().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
