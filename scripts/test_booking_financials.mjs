import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ configFile: false, server: { middlewareMode: true } });
try {
  const { resolveBookingFinancials } = await server.ssrLoadModule("/src/utils/bookingFinancials.js");
  const booking = { totalAmount: 10000 };
  const summary = (...payments) => resolveBookingFinancials(booking, payments);
  const advance = { amount: 2500, status: "pending" };

  for (const status of ["pending", "created", "authorized", "failed", "", "unknown"]) {
    const result = summary({ ...advance, status });
    assert.equal(result.amountPaid, 0, status);
    assert.equal(result.balanceDue, 10000, status);
    assert.equal(result.paymentStatusLabel, "Payment Pending", status);
  }

  const paid = { ...advance, status: "completed" };
  const confirmed = summary(paid, advance);
  assert.equal(confirmed.amountPaid, 2500);
  assert.equal(confirmed.balanceDue, 7500);
  assert.equal(confirmed.paymentStatusLabel, "Payment Successful");
  assert.equal(summary({ ...paid, amount: 10000 }).paymentStatusLabel, "Paid in Full");

  const cancelled = { ...paid, status: "cancelled", paymentStatus: "completed" };
  assert.equal(summary(cancelled).amountPaid, 2500);
  assert.equal(summary({ ...cancelled, paymentStatus: "pending" }).amountPaid, 0);
  for (const status of ["processed", "completed", "refunded"]) {
    assert.equal(summary({ ...cancelled, refundStatus: status }).refund.statusLabel, "COMPLETED");
  }
  assert.equal(summary({ ...cancelled, refundStatus: "initiated" }).refund.statusLabel, "PROCESSING");
  console.log("Booking payment and refund regression checks passed.");
} finally {
  await server.close();
}
