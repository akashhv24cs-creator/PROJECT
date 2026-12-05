const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { randomUUID } = require("node:crypto");

async function main() {
  assert.ok(/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || ""), "Use the local Firestore emulator");
  process.env.GCLOUD_PROJECT = "demo-zenera";
  process.env.RAZORPAY_KEY_ID = "test-key";
  process.env.RAZORPAY_KEY_SECRET = "test-secret";
  const { createRazorpayOrder, verifyRazorpayPayment } = require("./index");
  const db = require("firebase-admin/firestore").getFirestore();
  const auth = { uid: "test-user" };
  let orders = 0;
  let paidOrder;
  let capturedPaise = 250000;
  global.fetch = async (url) => {
    if (url === "https://api.razorpay.com/v1/orders") return Response.json({ id: "order_" + ++orders });
    assert.equal(url, "https://api.razorpay.com/v1/payments/pay_test");
    return Response.json({ status: "captured", order_id: paidOrder, amount: capturedPaise, currency: "INR" });
  };

  const incomplete = db.collection("bookings").doc(randomUUID());
  await incomplete.set({ userId: auth.uid, status: "pending", advanceAmount: 2500 });
  await assert.rejects(createRazorpayOrder.run({
    auth, data: { bookingId: incomplete.id, amount: 2500, totalFare: 10000 },
  }), /missing authoritative total fare/);
  assert.equal(orders, 0, "Missing server fare must block checkout before contacting Razorpay");

  for (const legacy of [false, true]) {
    const booking = db.collection("bookings").doc(randomUUID());
    const payment = db.collection("payments").doc(booking.id);
    await booking.set({ userId: auth.uid, status: "pending", advanceAmount: 2500, totalAmount: legacy ? 0 : 10000, totalFare: 10000 });
    if (legacy) {
      paidOrder = "order_legacy";
      await payment.set({ bookingId: booking.id, userId: auth.uid, orderId: paidOrder });
    } else {
      const request = { auth, data: { bookingId: booking.id, amount: 2500 } };
      const [a, b] = await Promise.all([createRazorpayOrder.run(request), createRazorpayOrder.run(request)]);
      paidOrder = a.orderId;
      assert.equal(b.orderId, paidOrder);
      assert.equal((await booking.get()).data().orderId, paidOrder);
      assert.equal((await payment.get()).data().orderId, paidOrder);
    }
    const data = { bookingId: booking.id, razorpayOrderId: paidOrder, razorpayPaymentId: "pay_test",
      razorpaySignature: createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(paidOrder + "|pay_test").digest("hex") };
    await assert.rejects(verifyRazorpayPayment.run({ auth, data: { ...data, razorpaySignature: "invalid" } }));
    const result = await verifyRazorpayPayment.run({ auth, data });
    assert.equal(result.status, "success");
    assert.equal((await booking.get()).data().status, "confirmed");
    assert.equal((await payment.get()).data().status, "completed");
    assert.equal((await verifyRazorpayPayment.run({ auth, data })).idempotent, true);
  }
  const booking = db.collection("bookings").doc(randomUUID());
  paidOrder = "order_estimate";
  await booking.set({ userId: auth.uid, status: "pending", orderId: paidOrder, totalEstimate: 11860, estimatedFare: 11200 });
  await db.collection("payments").doc(booking.id).set({ bookingId: booking.id, userId: auth.uid, orderId: paidOrder, currency: "INR", amountInPaise: 443500 });
  const request = { auth, data: { bookingId: booking.id, razorpayOrderId: paidOrder, razorpayPaymentId: "pay_test",
    razorpaySignature: createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(paidOrder + "|pay_test").digest("hex") } };
  capturedPaise = 443499;
  await assert.rejects(verifyRazorpayPayment.run(request), /does not match/);
  capturedPaise = 443500;
  await verifyRazorpayPayment.run(request);
  const confirmed = (await booking.get()).data();
  assert.equal(confirmed.status, "confirmed");
  assert.equal(confirmed.balanceDue, 7425);
  assert.equal(confirmed.amountPaid, 4435);
  const estimated = db.collection("bookings").doc(randomUUID());
  await estimated.set({ userId: auth.uid, status: "pending", totalEstimate: 11860 });
  const startOrder = amount => createRazorpayOrder.run({ auth, data: { bookingId: estimated.id, amount } });
  await assert.rejects(startOrder(100), /amount mismatch/);
  const estimateOrder = await startOrder(2965);
  assert.equal(estimateOrder.amountInPaise, 296500);
  paidOrder = estimateOrder.orderId;
  capturedPaise = 296500;
  await verifyRazorpayPayment.run({ auth, data: {
    bookingId: estimated.id, razorpayOrderId: paidOrder, razorpayPaymentId: "pay_test",
    razorpaySignature: createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(paidOrder + "|pay_test").digest("hex")
  } });
  assert.equal((await estimated.get()).data().balanceDue, 8895);
  console.log("New and legacy orders verified and confirmed.");
}
main().catch(err => { console.error(err); process.exitCode = 1; });
