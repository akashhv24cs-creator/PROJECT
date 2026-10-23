/**
 * ZENERA TRIPS — Cancellation & Refund Policy Engine
 * Single Source of Truth for Policy Brackets, Fare Deductions, and Estimations.
 */

export const REFUND_POLICY_TABLE = [
  {
    id: "72h_plus",
    hoursLabel: "72 hours or more",
    timeWindow: "72+ hours before departure",
    minHours: 72,
    maxHours: Infinity,
    deductionLabel: "₹0 deducted",
    deductionRule: "Full refund; ₹0 deducted",
    deductionType: "zero",
    rateText: "0%",
    description: "Full refund of collected advance payment. Zero cancellation deduction.",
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
    description: "Flat fee of ₹200 deducted from collected advance; remainder refunded.",
    color: "blue",
  },
  {
    id: "24_48h",
    hoursLabel: "24–48 hours",
    timeWindow: "24 to less than 48 hours before departure",
    minHours: 24,
    maxHours: 48,
    deductionLabel: "12.5% of total booking fare",
    deductionRule: "12.5% of total booking fare deducted",
    deductionType: "percent",
    rateText: "12.5% of fare",
    description: "12.5% of total trip fare deducted; remainder of advance refunded.",
    color: "amber",
  },
  {
    id: "12_24h",
    hoursLabel: "12–24 hours",
    timeWindow: "12 to less than 24 hours before departure",
    minHours: 12,
    maxHours: 24,
    deductionLabel: "18.75% of total booking fare",
    deductionRule: "18.75% of total booking fare deducted",
    deductionType: "percent",
    rateText: "18.75% of fare",
    description: "18.75% of total trip fare deducted; remainder of advance refunded.",
    color: "orange",
  },
  {
    id: "under_12h",
    hoursLabel: "Less than 12 hours",
    timeWindow: "Less than 12 hours before departure",
    minHours: 0,
    maxHours: 12,
    deductionLabel: "25% of total booking fare",
    deductionRule: "25% of total booking fare deducted",
    deductionType: "percent",
    rateText: "25% of fare",
    description: "25% of total trip fare deducted; remainder of advance refunded.",
    color: "rose",
  },
];

export const CANCELLATION_REASONS = [
  "Change in travel plans",
  "Personal reasons",
  "Date or schedule changed",
  "Booking made by mistake",
  "Found an alternative",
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
 * Robustly parses trip start Date from booking object.
 */
export function getTripStartDateTime(booking) {
  if (!booking) return null;
  if (booking.startDateTime) {
    const d = new Date(booking.startDateTime);
    if (!isNaN(d.getTime())) return d;
  }
  const dateVal = booking.requestedStartDate || booking.startDate;
  if (!dateVal) return null;
  let dateStr = "";
  if (typeof dateVal === "string") {
    dateStr = dateVal.split("T")[0];
  } else if (dateVal instanceof Date && !isNaN(dateVal.getTime())) {
    dateStr = dateVal.toISOString().split("T")[0];
  } else if (dateVal.toDate && typeof dateVal.toDate === "function") {
    dateStr = dateVal.toDate().toISOString().split("T")[0];
  } else if (typeof dateVal.seconds === "number") {
    dateStr = new Date(dateVal.seconds * 1000).toISOString().split("T")[0];
  }
  if (!dateStr) return null;

  const timeStr = booking.tripTime || booking.time || "06:00 AM";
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
    const fallback = new Date(dateVal);
    return isNaN(fallback.getTime()) ? null : fallback;
  }
  return new Date(parts[0], parts[1] - 1, parts[2], hours, minutes, 0, 0);
}

/**
 * Calculates authoritative preliminary estimate of cancellation deduction and refund.
 */
export function calculateCancellationEstimate(booking, referenceTime = new Date()) {
  if (!booking) {
    return {
      isCancellable: false,
      reason: "No booking data",
      hoursRemaining: 0,
      activeBracket: null,
      totalFare: 0,
      amountPaid: 0,
      deductionAmount: 0,
      refundableAmount: 0,
    };
  }

  const status = (booking.status || "").toLowerCase();
  if (NON_CANCELLABLE_LIFECYCLE_STATUSES.includes(status)) {
    return {
      isCancellable: false,
      reason: `Booking is ${status === "cancelled" ? "already cancelled" : "in progress or completed"}`,
      hoursRemaining: 0,
      activeBracket: null,
      totalFare: Number(booking.totalAmount || booking.totalFare || 0),
      amountPaid: Number(booking.amountPaid || booking.advanceAmount || 0),
      deductionAmount: Number(booking.deductionAmount || 0),
      refundableAmount: Number(booking.refundAmount || 0),
    };
  }

  const tripStart = getTripStartDateTime(booking);
  const now = referenceTime instanceof Date ? referenceTime : new Date();

  let hoursRemaining = 999;
  let isTripDeparted = false;

  if (tripStart) {
    const diffMs = tripStart.getTime() - now.getTime();
    hoursRemaining = diffMs / (1000 * 60 * 60);
    if (hoursRemaining <= 0) {
      isTripDeparted = true;
    }
  }

  const totalFare = Number(
    booking.totalAmount ||
    booking.totalFare ||
    booking.estimatedFare ||
    0
  );

  let amountPaid = 0;
  if (typeof booking.amountPaid === "number") {
    amountPaid = Math.max(0, booking.amountPaid);
  } else if (typeof booking.advanceAmount === "number" && ((booking.paymentStatus || "").toLowerCase() === "completed" || status === "confirmed")) {
    amountPaid = Math.max(0, booking.advanceAmount);
  } else if (typeof booking.advanceFare === "number" && ((booking.paymentStatus || "").toLowerCase() === "completed" || status === "confirmed")) {
    amountPaid = Math.max(0, booking.advanceFare);
  } else if ((booking.paymentStatus || "").toLowerCase() === "completed" || status === "confirmed") {
    amountPaid = Math.round((totalFare * (booking.advancePercent || 25)) / 100);
  }

  // Bracket Selection
  let activeBracket = null;
  let deductionAmount = 0;

  if (isTripDeparted) {
    activeBracket = null;
    deductionAmount = totalFare;
  } else if (hoursRemaining >= 72) {
    activeBracket = REFUND_POLICY_TABLE[0]; // 72h+
    deductionAmount = 0;
  } else if (hoursRemaining >= 48) {
    activeBracket = REFUND_POLICY_TABLE[1]; // 48-72h
    deductionAmount = 200;
  } else if (hoursRemaining >= 24) {
    activeBracket = REFUND_POLICY_TABLE[2]; // 24-48h
    deductionAmount = Math.round(totalFare * 0.125);
  } else if (hoursRemaining >= 12) {
    activeBracket = REFUND_POLICY_TABLE[3]; // 12-24h
    deductionAmount = Math.round(totalFare * 0.1875);
  } else {
    activeBracket = REFUND_POLICY_TABLE[4]; // <12h
    deductionAmount = Math.round(totalFare * 0.25);
  }

  // Safe refund computation: capped between 0 and actual amount collected
  const rawRefund = amountPaid - deductionAmount;
  const refundableAmount = Math.max(0, Math.min(amountPaid, rawRefund));

  return {
    isCancellable: !isTripDeparted && !NON_CANCELLABLE_LIFECYCLE_STATUSES.includes(status),
    tripStartDateTime: tripStart,
    hoursRemaining: Math.max(0, Math.round(hoursRemaining * 10) / 10),
    isTripDeparted,
    activeBracket,
    totalFare,
    amountPaid,
    deductionAmount,
    refundableAmount,
  };
}
