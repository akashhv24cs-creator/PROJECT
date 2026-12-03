import { resolveBookingTotalFare } from "../components/bookings/bookingUtils";

/**
 * Formats an INR currency amount consistently across all booking, payment, and refund views.
 */
export function formatINR(amount, fallback = "Unavailable") {
  if (typeof amount !== "number" || isNaN(amount)) return fallback;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/**
 * Resolves authoritative cancellation metadata from a booking record.
 * Ensures BookingDetailsDrawer, BookingDetailPage, and CancellationRefundPage
 * always display the exact same reason, details, timestamp, and status.
 */
export function resolveBookingCancellation(booking) {
  if (!booking) {
    return {
      reason: "Not specified",
      details: null,
      timestamp: null,
      status: null,
    };
  }

  const reason =
    booking.cancellation?.reason ||
    booking.cancellationReason ||
    booking.reason ||
    booking.deductionReason ||
    "Not specified";

  const details =
    booking.cancellation?.details ||
    booking.cancellationDetails ||
    booking.details ||
    null;

  const timestamp =
    booking.cancelledAt ||
    booking.cancellation?.reviewedAt ||
    booking.cancellation?.requestedAt ||
    booking.updatedAt ||
    null;

  const rawStatus = (booking.status || "").toLowerCase();
  const status =
    booking.cancellation?.status ||
    (rawStatus === "cancelled"
      ? "approved"
      : rawStatus === "cancellation_requested"
        ? "pending"
        : rawStatus === "cancellation_rejected"
          ? "rejected"
          : null);

  return { reason, details, timestamp, status };
}

/**
 * Resolves authoritative financial, payment, and refund fields from a booking record
 * and optional payments[] array without fabricating missing payment information.
 *
 * @param {object} booking
 * @param {Array} payments
 * @param {string|null} paymentsError - Non-null when Firestore payments read was blocked/failed
 */
export function resolveBookingFinancials(booking, payments = [], paymentsError = null) {
  if (!booking) {
    return {
      totalFare: 0,
      amountPaid: null,
      balanceDue: null,
      advancePercent: 25,
      paymentStatusLabel: "Unavailable",
      paymentUnavailable: true,
      paymentSource: "none",
      paymentRef: null,
      paymentMethod: null,
      refund: null,
    };
  }

  const totalFare = resolveBookingTotalFare(booking);
  const policy = booking.cancellationPolicy || {};
  const hasPaymentRecords = Array.isArray(payments) && payments.length > 0;

  let amountPaid = null;
  let paymentSource = "none";
  let paymentUnavailable = false;

  if (hasPaymentRecords) {
    amountPaid = payments.reduce((acc, p) => {
      // Cancellation changes the record status but retains the original payment state.
      const recordStatus = (p.status || "").toLowerCase();
      const status = recordStatus === "cancelled" || !recordStatus
        ? (p.paymentStatus || "").toLowerCase()
        : recordStatus;
      if (["completed", "paid", "captured", "success", "successful", "refunded"].includes(status) && Number.isFinite(p.amount) && p.amount > 0) {
        return acc + p.amount;
      }
      return acc;
    }, 0);
    paymentSource = "payments_collection";
  } else if (typeof policy.amountPaid === "number") {
    amountPaid = Math.round(policy.amountPaid);
    paymentSource = "cancellation_policy";
  } else if (typeof booking.amountPaid === "number") {
    amountPaid = Math.round(booking.amountPaid);
    paymentSource = "booking_amount_paid";
  } else if (
    typeof booking.advanceAmount === "number" &&
    booking.advanceAmount > 0 &&
    ["paid", "captured", "partial", "partially_paid"].includes((booking.paymentStatus || "").toLowerCase())
  ) {
    amountPaid = Math.round(booking.advanceAmount);
    paymentSource = "booking_advance_paid";
  } else if (paymentsError) {
    // Firestore payments collection failed (e.g., permission-denied) and no confirmed paid amount is stored on booking
    amountPaid = null;
    paymentUnavailable = true;
    paymentSource = "unavailable";
  } else if ((booking.paymentStatus || "").toLowerCase() === "pending") {
    amountPaid = 0;
    paymentSource = "pending";
  } else {
    amountPaid = null;
    paymentUnavailable = true;
    paymentSource = "unavailable";
  }

  const advancePercent =
    booking.advancePaidPercent ||
    (totalFare && typeof amountPaid === "number" && amountPaid > 0
      ? Math.round((amountPaid / totalFare) * 100)
      : booking.advancePercent || 25);

  const balanceDue =
    typeof totalFare === "number" && typeof amountPaid === "number"
      ? Math.max(0, totalFare - amountPaid)
      : null;

  let paymentStatusLabel = "Payment Pending";
  if (paymentUnavailable) {
    paymentStatusLabel = "Payment Info Unavailable";
  } else if (typeof amountPaid === "number" && amountPaid > 0) {
    paymentStatusLabel = amountPaid >= totalFare ? "Paid in Full" : "Payment Successful";
  }

  const latestPayment = hasPaymentRecords ? payments[0] : null;
  const paymentRef =
    latestPayment?.razorpayPaymentId ||
    latestPayment?.transactionId ||
    latestPayment?.paymentId ||
    latestPayment?.id ||
    booking.razorpayPaymentId ||
    booking.paymentId ||
    booking.razorpayOrderId ||
    booking.orderId ||
    null;

  const paymentMethod =
    latestPayment?.method ||
    booking.paymentMethod ||
    (paymentUnavailable ? "Unavailable" : "Razorpay Online");

  // Refund resolution
  const refund = (() => {
    let rawStatus = null;
    let amount = null;
    let deductionAmount = null;
    let date = null;
    let reason = null;

    if (hasPaymentRecords) {
      for (const pmt of payments) {
        if (pmt.refundStatus || typeof pmt.refundAmount === "number" || pmt.refundedAt) {
          rawStatus = pmt.refundStatus || "processing";
          amount = typeof pmt.refundAmount === "number" ? pmt.refundAmount : null;
          date = pmt.refundedAt || pmt.refundInitiatedAt || null;
          reason = pmt.deductionReason || null;
          break;
        }
      }
    }

    if (rawStatus === null && (booking.refundStatus || typeof booking.refundAmount === "number" || typeof policy.refundableAmount === "number")) {
      rawStatus = booking.refundStatus || "processing";
      amount =
        typeof booking.refundAmount === "number"
          ? booking.refundAmount
          : typeof policy.refundableAmount === "number"
            ? policy.refundableAmount
            : null;
      date = booking.refundedAt || booking.refundInitiatedAt || booking.cancelledAt || null;
      reason = booking.deductionReason || null;
    }

    if (!rawStatus && (booking.status || "").toLowerCase() !== "cancelled") {
      return null;
    }

    if (typeof policy.deductionAmount === "number") {
      deductionAmount = policy.deductionAmount;
    } else if (typeof booking.deductionAmount === "number") {
      deductionAmount = booking.deductionAmount;
    } else if (typeof amountPaid === "number" && typeof amount === "number") {
      deductionAmount = Math.max(0, amountPaid - amount);
    }

    const lower = String(rawStatus || "processing").toLowerCase();
    let statusLabel = "PROCESSING";
    if (["completed", "refunded", "processed"].includes(lower)) statusLabel = "COMPLETED";
    else if (lower === "not_applicable") statusLabel = "NOT APPLICABLE";
    else if (lower.includes("review") || lower.includes("manual")) statusLabel = "IN REVIEW";

    return {
      status: rawStatus || "processing",
      statusLabel,
      amount,
      deductionAmount,
      date,
      reason,
    };
  })();

  return {
    totalFare,
    amountPaid,
    balanceDue,
    advancePercent,
    paymentStatusLabel,
    paymentUnavailable,
    paymentSource,
    paymentRef,
    paymentMethod,
    refund,
  };
}
