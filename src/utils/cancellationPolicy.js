/**
 * ZENERA TRIPS — Cancellation & Refund Policy Engine
 * Single Source of Truth for Policy Brackets, Fare Deductions, and Estimations.
 */

export const REFUND_POLICY_TABLE = [
  {
    id: "72h_plus",
    hoursLabel: "72+ hours",
    timeWindow: "72 hours or more before departure",
    minHours: 72,
    maxHours: Infinity,
    deductionLabel: "0% – Full Refund",
    deductionRule: "0% – Full Refund (₹0 deduction)",
    deductionType: "zero",
    rateText: "0%",
    description: "Full refund of collected payment. Zero cancellation deduction.",
    color: "emerald",
  },
  {
    id: "48_72h",
    hoursLabel: "48–72 hours",
    timeWindow: "48 to less than 72 hours before departure",
    minHours: 48,
    maxHours: 72,
    deductionLabel: "₹200 flat deduction",
    deductionRule: "₹200 flat deduction",
    deductionType: "flat",
    rateText: "Flat ₹200",
    description: "Flat fee of ₹200 deducted from collected payment; remainder refunded.",
    color: "blue",
  },
  {
    id: "24_48h",
    hoursLabel: "24–48 hours",
    timeWindow: "24 to less than 48 hours before departure",
    minHours: 24,
    maxHours: 48,
    deductionLabel: "12.5% of Total Fare",
    deductionRule: "12.5% of total booking fare deducted",
    deductionType: "percent",
    rateText: "12.5% of fare",
    description: "12.5% of total trip fare deducted; remainder of payment refunded.",
    color: "amber",
  },
  {
    id: "12_24h",
    hoursLabel: "12–24 hours",
    timeWindow: "12 to less than 24 hours before departure",
    minHours: 12,
    maxHours: 24,
    deductionLabel: "18.75% of Total Fare",
    deductionRule: "18.75% of total booking fare deducted",
    deductionType: "percent",
    rateText: "18.75% of fare",
    description: "18.75% of total trip fare deducted; remainder of payment refunded.",
    color: "orange",
  },
  {
    id: "under_12h",
    hoursLabel: "Less than 12 hours",
    timeWindow: "Less than 12 hours before departure",
    minHours: 0,
    maxHours: 12,
    deductionLabel: "25% of Total Fare",
    deductionRule: "25% of total booking fare deducted",
    deductionType: "percent",
    rateText: "25% of fare",
    description: "25% of total trip fare deducted; remainder of payment refunded.",
    color: "rose",
  },
];

export const CANCELLATION_REASONS = [
  "Change in travel plans",
  "Personal reasons",
  "Found an alternative vehicle",
  "Trip postponed",
  "Booking made by mistake",
  "Pricing or payment issues",
  "Vehicle-related concerns",
  "Other",
];

export const NON_CANCELLABLE_LIFECYCLE_STATUSES = [
  "cancelled",
  "trip_started",
  "ongoing",
  "trip_completed",
  "completed",
  "reviewed",
];

/**
 * Robustly parses trip start Date from booking object across all possible field names.
 */
export function getTripStartDateTime(booking) {
  if (!booking) return null;
  const rawDate =
    booking.departureDateTime ||
    booking.startDateTime ||
    booking.travelDate ||
    booking.requestedStartDate ||
    booking.startDate ||
    booking.pickupDate ||
    booking.date;

  if (!rawDate) return null;

  if (typeof rawDate === "string" && rawDate.includes("T")) {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) return d;
  }

  let dateStr = "";
  if (typeof rawDate === "string") {
    dateStr = rawDate.split("T")[0];
  } else if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
    dateStr = rawDate.toISOString().split("T")[0];
  } else if (rawDate.toDate && typeof rawDate.toDate === "function") {
    dateStr = rawDate.toDate().toISOString().split("T")[0];
  } else if (typeof rawDate.seconds === "number") {
    dateStr = new Date(rawDate.seconds * 1000).toISOString().split("T")[0];
  }

  if (!dateStr) return null;

  const timeStr =
    booking.departureTime ||
    booking.travelTime ||
    booking.tripTime ||
    booking.time ||
    booking.pickupTime ||
    "06:00 AM";

  let hours = 6;
  let minutes = 0;
  const timeMatch = String(timeStr).match(/(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?/);
  if (timeMatch) {
    hours = parseInt(timeMatch[1], 10);
    minutes = parseInt(timeMatch[2], 10);
    const meridiem = timeMatch[3]?.toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
  }

  const parts = dateStr.split("-").map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
    const fallback = new Date(rawDate);
    return isNaN(fallback.getTime()) ? null : fallback;
  }

  return new Date(parts[0], parts[1] - 1, parts[2], hours, minutes, 0, 0);
}

/**
 * Calculates authoritative preliminary estimate of cancellation deduction and refund.
 * Follows the exact official policy brackets and financial rules.
 */
export function calculateCancellationEstimate(booking, referenceTime = new Date()) {
  if (!booking) {
    return {
      isCancellable: false,
      reason: "No booking data",
      hoursRemaining: 0,
      activeBracket: null,
      bracketId: "72h_plus",
      bracketTitle: "72+ Hours – Full Refund",
      deductionRule: "0% – Full Refund",
      totalFare: 0,
      amountPaid: 0,
      collectedAmount: 0,
      deductionAmount: 0,
      refundableAmount: 0,
      eligibleRefund: 0,
    };
  }

  const status = (booking.status || "").toLowerCase();

  // Parse departure time
  const tripStart = getTripStartDateTime(booking);

  // Parse authoritative reference time:
  // If cancellation request timestamp exists on booking, calculate remaining time relative to request timestamp!
  const reqTimeRaw =
    booking.cancellation?.requestedAt ||
    booking.cancellationRequestedAt ||
    booking.cancelledAt;

  let refDate = referenceTime instanceof Date ? referenceTime : new Date();
  if (reqTimeRaw) {
    const parsedReq = new Date(reqTimeRaw);
    if (!isNaN(parsedReq.getTime())) {
      refDate = parsedReq;
    }
  }

  let hoursRemaining = 999;
  let isTripDeparted = false;

  if (tripStart) {
    const diffMs = tripStart.getTime() - refDate.getTime();
    hoursRemaining = diffMs / (1000 * 60 * 60);
    if (hoursRemaining <= 0) {
      isTripDeparted = true;
    }
  }

  const totalFare = Number(
    booking.totalAmount ||
    booking.totalFare ||
    booking.estimatedFare ||
    booking.fare ||
    0
  );

  // Authoritative amount collected from the customer:
  // Check explicit amountPaid first, then advanceAmount, advanceFare, advancePaymentAmount, paidAmount
  let amountPaid = Number(
    booking.amountPaid ??
    booking.advanceAmount ??
    booking.advanceFare ??
    booking.advancePaymentAmount ??
    booking.paidAmount ??
    0
  );

  // If amountPaid is not set, but booking has completed payment status or was confirmed, resolve collected fare
  if (amountPaid === 0 && booking.amountPaid == null) {
    const pStat = String(booking.paymentStatus || "").toLowerCase();
    const bStat = String(booking.status || "").toLowerCase();
    if (pStat === "completed" || pStat === "paid" || bStat === "confirmed" || booking.isDirectSale) {
      amountPaid = totalFare;
    } else if (bStat === "cancellation_requested" || booking.previousStatus === "confirmed") {
      const advPct = Number(booking.advancePercent || 25);
      if (totalFare > 0 && advPct > 0) {
        amountPaid = Math.round((totalFare * advPct) / 100);
      }
    }
  }

  // Exact Cancellation Policy Bracket Selection
  let activeBracket = REFUND_POLICY_TABLE[0];
  let deductionAmount = 0;

  if (isTripDeparted) {
    activeBracket = null;
    deductionAmount = totalFare;
  } else if (hoursRemaining >= 72) {
    activeBracket = REFUND_POLICY_TABLE[0]; // 72+ hours: 0% deduction
    deductionAmount = 0;
  } else if (hoursRemaining >= 48) {
    activeBracket = REFUND_POLICY_TABLE[1]; // 48–72 hours: ₹200 flat deduction
    deductionAmount = 200;
  } else if (hoursRemaining >= 24) {
    activeBracket = REFUND_POLICY_TABLE[2]; // 24–48 hours: 12.5% of Total Fare
    deductionAmount = Math.round(totalFare * 0.125);
  } else if (hoursRemaining >= 12) {
    activeBracket = REFUND_POLICY_TABLE[3]; // 12–24 hours: 18.75% of Total Fare
    deductionAmount = Math.round(totalFare * 0.1875);
  } else {
    activeBracket = REFUND_POLICY_TABLE[4]; // Less than 12 hours: 25% of Total Fare
    deductionAmount = Math.round(totalFare * 0.25);
  }

  // Financial Rules:
  // 1. Refund = Amount Actually Paid - Cancellation Deduction
  // 2. Refund can NEVER exceed Amount Actually Paid
  // 3. Refund cannot be negative (min ₹0)
  // 4. Never charge any additional cancellation amount beyond amount collected
  const rawRefund = amountPaid - deductionAmount;
  const refundableAmount = Math.max(0, Math.min(amountPaid, rawRefund));

  return {
    isCancellable: !isTripDeparted && !NON_CANCELLABLE_LIFECYCLE_STATUSES.includes(status),
    tripStartDateTime: tripStart,
    cancellationRequestedAt: refDate,
    hoursRemaining: Math.round(hoursRemaining * 10) / 10,
    isTripDeparted,
    activeBracket,
    bracketId: activeBracket?.id || (isTripDeparted ? "departed" : "under_12h"),
    bracketTitle: activeBracket?.hoursLabel || (isTripDeparted ? "Past Departure" : "Less than 12 hours"),
    deductionRule: activeBracket?.deductionRule || (isTripDeparted ? "Trip departed; no refund" : "25% of Total Fare deducted"),
    totalFare,
    amountPaid,
    collectedAmount: amountPaid,
    deductionAmount,
    cancellationDeduction: deductionAmount,
    refundableAmount,
    eligibleRefund: refundableAmount,
  };
}
