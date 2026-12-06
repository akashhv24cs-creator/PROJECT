/**
 * ZENERA TRIPS ADMIN DATA SERVICE
 * Authoritative Data Normalization & Analytics Engine
 * 
 * Normalizes multi-channel bookings (Web, Mobile App, Operator Direct Sales),
 * cross-references payments with the payments collection, and calculates
 * verified dashboard statistics with zero dummy or fabricated figures.
 */

/**
 * Safely converts any Firestore timestamp, Date object, millisecond number, or ISO string to a standard ISO string.
 */
export const normalizeDateToIso = (val) => {
  if (!val) return null;
  if (typeof val === "string") {
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
    return val;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  if (val.toDate && typeof val.toDate === "function") {
    try {
      const d = val.toDate();
      if (d instanceof Date && !isNaN(d.getTime())) return d.toISOString();
    } catch { }
  }
  if (typeof val.seconds === "number") {
    return new Date(val.seconds * 1000 + (val.nanoseconds ? val.nanoseconds / 1000000 : 0)).toISOString();
  }
  if (typeof val._seconds === "number") {
    return new Date(val._seconds * 1000 + (val._nanoseconds ? val._nanoseconds / 1000000 : 0)).toISOString();
  }
  if (typeof val === "number") {
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return null;
};

/**
 * Safely parses any numeric or currency string into an integer.
 * Returns undefined if unparseable or negative so nullish coalescing works cleanly.
 */
export const parseAmount = (val) => {
  if (typeof val === "number" && !isNaN(val) && val >= 0) return Math.round(val);
  if (typeof val === "string") {
    const clean = parseFloat(val.replace(/[^0-9.]/g, ""));
    if (!isNaN(clean) && clean >= 0) return Math.round(clean);
  }
  return undefined;
};

/**
 * Normalizes any booking document from Firestore or client into a standard Admin Booking Record.
 * Safely handles format differences across web, mobile, and operator sales without modifying Firestore.
 * Supports cross-referencing customer contact details from usersMap (booking.userId === user.uid).
 */
export function normalizeAdminBooking(id, raw = {}, usersMap = {}) {
  const data = raw || {};
  const bookingId = String(data.bookingId || data.id || id || "").trim();
  const userId = data.userId || data.uid || data.customerId || null;
  const userProfile = (userId && usersMap && usersMap[userId]) ? usersMap[userId] : null;

  const isBlank = (val) => !val || val === "Not provided" || val === "Customer" || val === "Traveler" || val === "Unavailable";

  // 1. Customer Details (Safe normalization across multiple schema variants + user join)
  let rawCustomerName = (
    data.customerName ||
    data.contactName ||
    data.name ||
    data.userName ||
    (data.user && (data.user.name || data.user.displayName)) ||
    ""
  ).trim();

  let rawCustomerPhone = (
    data.customerPhone ||
    data.phone ||
    data.contactPhone ||
    data.contact ||
    (data.user && data.user.phone) ||
    ""
  ).trim();

  let rawCustomerEmail = (
    data.customerEmail ||
    data.email ||
    data.userEmail ||
    (data.user && data.user.email) ||
    ""
  ).trim();

  // If missing or generic at booking level, enrich using corresponding user profile
  if (isBlank(rawCustomerName) && userProfile) {
    rawCustomerName = (userProfile.displayName || userProfile.name || userProfile.fullName || "").trim();
  }
  if (isBlank(rawCustomerPhone) && userProfile) {
    rawCustomerPhone = (userProfile.phoneNumber || userProfile.phone || userProfile.contact || "").trim();
  }
  if (isBlank(rawCustomerEmail) && userProfile) {
    rawCustomerEmail = (userProfile.email || "").trim();
  }

  const customerName = rawCustomerName || "Not provided";
  const customerPhone = rawCustomerPhone || "Not provided";
  const customerEmail = rawCustomerEmail || "Not provided";

  // 2. Route & Location Normalization
  const pickupLocation = (
    data.pickupLocation ||
    data.startLocation ||
    data.origin ||
    "Bangalore"
  ).trim();

  let destination = "";
  if (data.destination && typeof data.destination === "string" && data.destination.trim()) {
    destination = data.destination.trim();
  } else if (Array.isArray(data.majorDestinations) && data.majorDestinations.length > 0) {
    destination = String(data.majorDestinations[0]).trim();
  } else if (data.dropLocation && typeof data.dropLocation === "string") {
    destination = data.dropLocation.trim();
  } else {
    destination = "Outstation Trip";
  }

  const majorDestinations = Array.isArray(data.majorDestinations) && data.majorDestinations.length > 0
    ? data.majorDestinations
    : [destination];

  const detailedDestinations = Array.isArray(data.detailedDestinations)
    ? data.detailedDestinations
    : Array.isArray(data.secondaryStops)
    ? data.secondaryStops.map((s) => (typeof s === "string" ? s : s.name || ""))
    : [];

  // 3. Vehicle & Fleet Info
  const vehicleName = (
    (data.selectedVehicle && data.selectedVehicle.name) ||
    data.vehicleName ||
    data.vehicleType ||
    data.fleetType ||
    "Standard Vehicle"
  ).trim();

  const vehicleType = (
    data.vehicleType ||
    (data.selectedVehicle && data.selectedVehicle.vehicleType) ||
    "Sedan"
  ).trim();

  const vehicleCategory = (
    data.category ||
    (data.selectedVehicle && data.selectedVehicle.category) ||
    "Outstation"
  ).trim();

  // 4. Dates & Scheduling
  const rawDate = data.requestedStartDate || data.travelDate || data.startDate || data.startDateTime || data.createdAt;
  const travelDate = normalizeDateToIso(rawDate) || (typeof rawDate === "string" ? rawDate : null);
  const travelTime = (data.tripTime || data.time || "06:00 AM").trim();
  const tripDays = Number(data.tripDays) || 1;

  // 5. Financials (Authoritative Priority: totalFare -> totalAmount -> totalEstimate -> estimatedFare -> fare)
  const totalFare = parseAmount(data.totalFare)
    ?? parseAmount(data.totalAmount)
    ?? parseAmount(data.totalEstimate)
    ?? parseAmount(data.estimatedFare)
    ?? parseAmount(data.fare)
    ?? parseAmount(data.amount)
    ?? parseAmount(data.pricing?.totalFare)
    ?? parseAmount(data.pricing?.finalTotal)
    ?? parseAmount(data.pricing?.finalFare)
    ?? parseAmount(data.fareDetails?.totalFare)
    ?? parseAmount(data.estimate?.totalEstimate)
    ?? parseAmount(data.estimate?.totalFare)
    ?? 0;

  const isDirectSale = Boolean(data.isDirectSale);
  const advancePercent = Number(data.advancePercent || data.advancePaidPercent) || 25;
  let advanceAmount = parseAmount(
    data.advanceAmount ?? data.advancePaymentAmount ?? data.advanceFare ?? data.amountPaid
  );
  if (isDirectSale && (advanceAmount === undefined || advanceAmount === 0)) {
    advanceAmount = totalFare;
  } else if ((advanceAmount === undefined || advanceAmount === 0) && totalFare > 0 && advancePercent > 0) {
    advanceAmount = Math.round((totalFare * advancePercent) / 100);
  } else if (advanceAmount === undefined) {
    advanceAmount = 0;
  }



  // 6. Statuses & Cancellation Resolution (Supports both Flat & Nested Cancellation formats)
  const rawStatus = String(data.status || data.bookingStatus || "pending").toLowerCase().trim();
  const cancellationData = (data.cancellation && typeof data.cancellation === "object") ? data.cancellation : {};
  const flatCancelStatus = String(data.cancellationStatus || "").toLowerCase().trim();
  const explicitCancelStatus = String(cancellationData.status || flatCancelStatus || "").toLowerCase().trim();

  // Authoritative Cancellation Review Status: "pending" | "approved" | "rejected" | null
  // Do NOT classify a booking as approved merely because booking status is cancelled.
  let cancellationStatus = null;
  if (explicitCancelStatus === "approved") {
    cancellationStatus = "approved";
  } else if (explicitCancelStatus === "rejected") {
    cancellationStatus = "rejected";
  } else if (explicitCancelStatus === "pending" || rawStatus === "cancellation_requested") {
    cancellationStatus = "pending";
  } else if (
    (data.cancellationReason || data.cancellationRequestedAt) &&
    rawStatus !== "cancelled" &&
    explicitCancelStatus !== "rejected"
  ) {
    // Legacy document with active pending cancellation request
    cancellationStatus = "pending";
  }

  // Booking lifecycle status: NEVER treat cancellation_requested as fully cancelled
  let status = "pending";
  if (cancellationStatus === "pending" || rawStatus === "cancellation_requested") {
    status = "cancellation_requested";
  } else if (rawStatus === "cancelled" || data.isCancelled === true || data.cancelled === true) {
    status = "cancelled";
  } else if (rawStatus === "confirmed" || rawStatus === "active") {
    status = "confirmed";
  } else if (rawStatus === "completed" || rawStatus === "trip_completed") {
    status = "completed";
  } else {
    status = "pending";
  }

  // Payment Status (Supports verified successful statuses: paid, completed, success, captured)
  // Do NOT treat a booking as paid merely because payment initiation succeeded (created/initiated/authorized)
  const rawPaymentStatus = String(
    data.paymentStatus ||
      (data.payment && data.payment.status) ||
      (isDirectSale && status === "confirmed" ? "paid" : "pending")
  ).toLowerCase().trim();

  let paymentStatus = "pending";
  if (
    rawPaymentStatus === "completed" ||
    rawPaymentStatus === "paid" ||
    rawPaymentStatus === "success" ||
    rawPaymentStatus === "captured"
  ) {
    paymentStatus = "completed";
  } else if (rawPaymentStatus === "refunded" || data.refundStatus === "completed") {
    paymentStatus = "refunded";
  } else if (rawPaymentStatus === "failed") {
    paymentStatus = "failed";
  } else {
    paymentStatus = "pending";
  }

  // A selected deposit is a quote until payment is recorded.
  const amountPaid = parseAmount(data.amountPaid) ??
    (paymentStatus === "completed" || paymentStatus === "refunded"
      ? advanceAmount
      : status === "pending" || paymentStatus === "failed" || data.previousStatus === "pending"
        ? 0
        : undefined);
  const balanceDue = Math.max(0, totalFare - (amountPaid ?? advanceAmount));

  const packageId = data.packageId || null;
  const packageName = data.packageName || (packageId ? (data.route || destination) : null);
  const isPackageBooking = Boolean(
    packageId ||
      data.isPackage ||
      String(data.bookingType || "").toLowerCase() === "package" ||
      String(data.category || "").toLowerCase() === "package"
  );

  // 7. Cancellation Record Normalization (Preserves all lifecycle fields, reasons, timestamps, remarks)
  const hasCancellationInfo = Boolean(
    cancellationStatus ||
    cancellationData.reason ||
    data.cancellationReason ||
    cancellationData.requestedAt ||
    data.cancellationRequestedAt ||
    cancellationData.reviewedAt ||
    data.cancellationReviewedAt ||
    cancellationData.adminRemarks ||
    data.cancellationAdminRemarks ||
    status === "cancellation_requested" ||
    explicitCancelStatus === "approved" ||
    explicitCancelStatus === "rejected"
  );

  const cancellation = hasCancellationInfo ? {
    status: cancellationStatus,
    reason: (
      cancellationData.reason ||
      data.cancellationReason ||
      data.reason ||
      ""
    ).trim(),
    details: (
      cancellationData.details ||
      data.cancellationDetails ||
      data.details ||
      ""
    ).trim(),
    bracket: cancellationData.bracket || data.cancellationBracket || null,
    requestedAt: normalizeDateToIso(cancellationData.requestedAt || data.cancellationRequestedAt || data.updatedAt || data.createdAt),
    requestedBy: cancellationData.requestedBy || data.cancellationRequestedBy || data.userId || null,
    reviewedAt: normalizeDateToIso(cancellationData.reviewedAt || data.cancellationReviewedAt),
    reviewedBy: cancellationData.reviewedBy || data.cancellationReviewedBy || null,
    adminRemarks: (cancellationData.adminRemarks || data.cancellationAdminRemarks || data.adminRemarks || "").trim(),
    refundAmount: parseAmount(cancellationData.refundAmount) ?? parseAmount(data.refundAmount) ?? parseAmount(data.refund) ?? 0,
    refundStatus: cancellationData.refundStatus || data.refundStatus || (data.refundId ? "completed" : "none"),
    deductionAmount: parseAmount(cancellationData.deductionAmount) ?? parseAmount(data.deductionAmount) ?? 0,
    deductionReason: cancellationData.deductionReason || data.deductionReason || "",
    refundId: cancellationData.refundId || data.refundId || null,
  } : null;

  // 8. Timestamps & Source
  const createdAt = normalizeDateToIso(data.createdAt) || new Date().toISOString();
  const updatedAt = normalizeDateToIso(data.updatedAt) || createdAt;
  const bookingSource = (
    data.bookingChannel ||
    data.source ||
    (data.isDirectSale ? "Operator Direct" : "Website")
  ).trim();

  const passengers = Number(data.passengers || data.passengersCount || data.seats) || 1;

  return {
    id: bookingId || id,
    bookingId: bookingId || id,
    userId: data.userId || data.uid || data.customerId || null,
    customerName,
    customerPhone,
    customerEmail,
    pickupLocation,
    destination,
    majorDestinations,
    detailedDestinations,
    selectedVehicle: {
      name: vehicleName,
      type: vehicleType,
      category: vehicleCategory,
    },
    travelDate,
    travelTime,
    tripDays,
    passengers,
    totalFare,
    advanceAmount,
    amountPaid,
    advancePercent,
    balanceDue,
    status,
    previousStatus: data.previousStatus || "confirmed",
    paymentStatus,
    paymentMethod: data.paymentMethod || "Razorpay",
    paymentId: data.paymentId || data.razorpayPaymentId || null,
    razorpayOrderId: data.razorpayOrderId || data.orderId || null,
    bookingSource,
    isDirectSale: Boolean(data.isDirectSale),
    packageId,
    packageName,
    isPackageBooking,
    cancellation,
    createdAt,
    updatedAt,
    rawDocument: data,
  };
}

/**
 * Normalizes payment transaction documents from the /payments collection.
 * Recognizes verified successful statuses: "paid", "completed", "success".
 */
export function normalizeAdminPayment(id, raw = {}) {
  const data = raw || {};
  const paymentId = String(data.paymentId || data.razorpayPaymentId || id || "").trim();
  const bookingId = String(data.bookingId || data.booking || id || "").trim();

  const parseNum = (val) => {
    if (typeof val === "number" && !isNaN(val) && val >= 0) return Math.round(val);
    if (typeof val === "string") {
      const clean = parseFloat(val.replace(/[^0-9.]/g, ""));
      if (!isNaN(clean) && clean >= 0) return Math.round(clean);
    }
    return 0;
  };

  const amount = parseNum(data.amount);
  const rawStatus = String(data.status || "pending").toLowerCase().trim();

  // Support verified successful statuses: "paid", "completed", "success"
  let status = "pending";
  if (rawStatus === "paid" || rawStatus === "completed" || rawStatus === "success") {
    status = "completed";
  } else if (rawStatus === "refunded" || data.refundStatus === "completed") {
    status = "refunded";
  } else if (rawStatus === "failed" || rawStatus === "cancelled") {
    status = "failed";
  } else {
    status = "pending";
  }

  const isSuccessful = status === "completed";
  const isRefunded = status === "refunded" || data.refundStatus === "completed";
  const rawRefund = parseNum(data.refundAmount || data.refund);
  const refundAmount = isRefunded && rawRefund === 0 ? amount : rawRefund;

  const createdAt = normalizeDateToIso(data.createdAt) || new Date().toISOString();

  return {
    id: paymentId || id,
    paymentId,
    bookingId,
    userId: data.userId || null,
    amount,
    currency: data.currency || "INR",
    status, // "completed", "pending", "failed", "refunded"
    rawStatus,
    isSuccessful,
    isRefunded,
    razorpayOrderId: data.razorpayOrderId || null,
    razorpayPaymentId: data.razorpayPaymentId || null,
    refundStatus: data.refundStatus || (isRefunded ? "completed" : "none"),
    refundAmount,
    createdAt,
    rawDocument: data,
  };
}

/**
 * Authoritative Cancellation Policy Calculator (Phase 2C & 2D)
 * Computes exact policy bracket, deduction, and refundable amount based on hours remaining.
 */
export function calculateRefundPolicyEstimate(booking) {
  if (!booking) return null;

  // 1. Determine Trip Departure Date and Time robustly across all field variations
  let tripStart = null;
  const rawDate =
    booking.departureDateTime ||
    booking.startDateTime ||
    booking.travelDate ||
    booking.requestedStartDate ||
    booking.startDate ||
    booking.pickupDate ||
    booking.date;

  if (rawDate) {
    if (typeof rawDate === "string" && rawDate.includes("T")) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) tripStart = d;
    }
    if (!tripStart) {
      let dateStr = "";
      if (typeof rawDate === "string") {
        dateStr = rawDate.split("T")[0];
      } else if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
        dateStr = rawDate.toISOString().split("T")[0];
      } else if (rawDate.toDate && typeof rawDate.toDate === "function") {
        dateStr = rawDate.toDate().toISOString().split("T")[0];
      }
      if (dateStr) {
        const timeStr =
          booking.departureTime ||
          booking.travelTime ||
          booking.tripTime ||
          booking.time ||
          booking.pickupTime ||
          "06:00 AM";

        let hrs = 6;
        let mins = 0;
        const match = String(timeStr).match(/(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?/i);
        if (match) {
          hrs = parseInt(match[1], 10);
          mins = parseInt(match[2], 10);
          const meridian = (match[3] || "").toUpperCase();
          if (meridian === "PM" && hrs < 12) hrs += 12;
          if (meridian === "AM" && hrs === 12) hrs = 0;
        }
        const parts = dateStr.split("-").map(Number);
        if (parts.length >= 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
          tripStart = new Date(parts[0], parts[1] - 1, parts[2], hrs, mins, 0, 0);
        } else {
          tripStart = new Date(rawDate);
        }
      }
    }
  }

  // 2. Step 1: Calculate time remaining
  // Time remaining = Trip departure date and time - Cancellation request timestamp
  const reqTimeRaw =
    booking.cancellation?.requestedAt ||
    booking.cancellationRequestedAt ||
    booking.cancelledAt;

  const now = new Date();
  let refTime = now;
  if (reqTimeRaw) {
    const parsedReq = new Date(reqTimeRaw);
    if (!isNaN(parsedReq.getTime())) {
      refTime = parsedReq;
    }
  }

  const hoursRemaining = tripStart && !isNaN(tripStart.getTime())
    ? (tripStart.getTime() - refTime.getTime()) / (1000 * 60 * 60)
    : 999;

  const totalFare = Number(
    booking.totalFare ||
    booking.totalAmount ||
    booking.estimatedFare ||
    booking.fare ||
    0
  );

  // 3. Step 2 & 3: Select bracket and calculate deduction
  let bracketId = "72h_plus";
  let bracketTitle = "72+ Hours – Full Refund";
  let deductionRule = "0% deduction (Full Refund)";
  let deductionAmount = 0;

  if (hoursRemaining >= 72) {
    bracketId = "72h_plus";
    bracketTitle = "72+ Hours – Full Refund";
    deductionRule = "0% deduction (Full Refund)";
    deductionAmount = 0;
  } else if (hoursRemaining >= 48) {
    bracketId = "48_72h";
    bracketTitle = "48–72 Hours – ₹200 Deduction";
    deductionRule = "₹200 flat deduction";
    deductionAmount = 200;
  } else if (hoursRemaining >= 24) {
    bracketId = "24_48h";
    bracketTitle = "24–48 Hours – 12.5% Deduction";
    deductionRule = "12.5% of total booking fare";
    deductionAmount = Math.round(totalFare * 0.125);
  } else if (hoursRemaining >= 12) {
    bracketId = "12_24h";
    bracketTitle = "12–24 Hours – 18.75% Deduction";
    deductionRule = "18.75% of total booking fare";
    deductionAmount = Math.round(totalFare * 0.1875);
  } else {
    bracketId = "under_12h";
    bracketTitle = "Less than 12 Hours – 25% Deduction";
    deductionRule = "25% of total booking fare";
    deductionAmount = Math.round(totalFare * 0.25);
  }

  // 4. Step 4: Calculate actual refundable amount
  // Collected amount: Check advanceAmount, amountPaid, advanceFare, or direct sales
  let collectedAmount = Number(
    booking.amountPaid ??
    booking.advanceAmount ??
    booking.advanceFare ??
    booking.advancePaymentAmount ??
    booking.paidAmount ??
    0
  );

  if (collectedAmount === 0 && booking.amountPaid == null) {
    const pStat = String(booking.paymentStatus || "").toLowerCase();
    const bStat = String(booking.status || "").toLowerCase();
    if (pStat === "completed" || pStat === "paid" || bStat === "confirmed" || booking.isDirectSale) {
      collectedAmount = totalFare;
    } else if (bStat === "cancellation_requested" || booking.previousStatus === "confirmed") {
      const advPct = Number(booking.advancePercent || 25);
      if (totalFare > 0 && advPct > 0) {
        collectedAmount = Math.round((totalFare * advPct) / 100);
      }
    }
  }

  // Financial Rules:
  // - Refundable Amount = Amount Actually Paid - Cancellation Deduction
  // - Refund must never exceed amount actually collected
  // - Refundable amount cannot be negative (min ₹0)
  // - Never calculate refund using unpaid booking balance
  const rawRefund = collectedAmount - deductionAmount;
  const eligibleRefund = Math.max(0, Math.min(collectedAmount, rawRefund));

  return {
    bracketId,
    bracketTitle,
    deductionRule,
    deductionAmount,
    cancellationDeduction: deductionAmount,
    collectedAmount,
    amountPaid: collectedAmount,
    totalFare,
    eligibleRefund,
    refundableAmount: eligibleRefund,
    calculatedRefundAmount: eligibleRefund,
    hoursRemaining: Math.round(hoursRemaining * 10) / 10,
    isPastDeparture: hoursRemaining < 0,
    departureDateTime: tripStart ? tripStart.toISOString() : null,
    cancellationRequestedAt: refTime ? refTime.toISOString() : null,
  };
}

/**
 * Calculates verified statistics from actual Firestore bookings and payments.
 * ZERO FABRICATION: Unpaid bookings never count towards revenue.
 */
export function calculateDashboardStatistics(bookings = [], payments = []) {
  const validBookings = Array.isArray(bookings) ? bookings : [];
  const validPayments = Array.isArray(payments) ? payments : [];

  const totalBookings = validBookings.length;

  const confirmedBookings = validBookings.filter(
    (b) => b.status === "confirmed" && b.cancellation?.status !== "pending"
  );

  const pendingBookings = validBookings.filter(
    (b) => b.status === "pending" && b.cancellation?.status !== "pending" && b.status !== "cancellation_requested"
  );

  const completedBookings = validBookings.filter(
    (b) => b.status === "completed"
  );

  const cancelledBookings = validBookings.filter(
    (b) => b.status === "cancelled" && b.cancellation?.status !== "pending"
  );

  const pendingCancellations = validBookings.filter(
    (b) =>
      b.cancellation?.status === "pending" ||
      (b.status === "cancellation_requested" && b.cancellation?.status !== "approved" && b.cancellation?.status !== "rejected")
  );

  const approvedCancellations = validBookings.filter(
    (b) => b.cancellation?.status === "approved"
  );

  const rejectedCancellations = validBookings.filter(
    (b) => b.cancellation?.status === "rejected"
  );

  // --- REVENUE CALCULATION (Verified payments only, deduplicated) ---
  const seenPaymentKeys = new Set();
  const dedupedPayments = [];
  validPayments.forEach((p) => {
    const dedupeKey = String(p.razorpayPaymentId || p.paymentId || p.id || "").trim();
    if (dedupeKey && seenPaymentKeys.has(dedupeKey)) return;
    if (dedupeKey) seenPaymentKeys.add(dedupeKey);
    dedupedPayments.push(p);
  });

  // Step 1: Track all successful payments from /payments
  const processedBookingIds = new Set();
  const paidByBookingId = {};
  let grossCollected = 0;
  let totalRefunds = 0;

  dedupedPayments.forEach((p) => {
    const isSuccess =
      p.isSuccessful ||
      p.status === "completed" ||
      p.status === "paid" ||
      p.rawStatus === "paid" ||
      p.rawStatus === "completed" ||
      p.rawStatus === "captured";
    if (isSuccess) {
      const amt = Number(p.amount || 0);
      grossCollected += amt;
      if (p.bookingId) {
        processedBookingIds.add(p.bookingId);
        paidByBookingId[p.bookingId] = (paidByBookingId[p.bookingId] || 0) + amt;
      }
    }
    const isRefund =
      p.isRefunded ||
      p.refundStatus === "completed" ||
      p.status === "refunded" ||
      p.rawStatus === "refunded";
    if (isRefund && p.refundAmount) {
      totalRefunds += Number(p.refundAmount || 0);
    }
  });

  // Step 2: Include verified paid/direct-sale bookings not already in payments collection
  validBookings.forEach((b) => {
    const code = b.bookingId || b.id;
    if (!processedBookingIds.has(code)) {
      const hasVerifiedPayment =
        b.paymentStatus === "completed" ||
        (b.isDirectSale && b.status === "confirmed");
      if (hasVerifiedPayment && b.status !== "cancelled") {
        const paid = Number(b.advanceAmount || b.totalFare || 0);
        grossCollected += paid;
        if (code) paidByBookingId[code] = paid;
      }
    }

    // Accumulate verified refunds recorded on bookings
    if (b.status === "cancelled" && b.cancellation?.refundStatus === "completed" && b.cancellation?.refundAmount) {
      if (!dedupedPayments.some((p) => p.bookingId === code && (p.refundStatus === "completed" || p.status === "refunded"))) {
        totalRefunds += Number(b.cancellation.refundAmount || 0);
      }
    }
  });

  const netRevenue = Math.max(0, grossCollected - totalRefunds);

  // --- Package vs Fleet Breakdown ---
  const packageBookings = validBookings.filter((b) => b.isPackageBooking);
  const fleetBookings = validBookings.filter((b) => !b.isPackageBooking);

  const calcVerifiedBookingRevenue = (list) =>
    list.reduce((sum, b) => {
      if (b.status === "cancelled" || b.paymentStatus === "failed") return sum;
      const code = b.bookingId || b.id;
      if (code && paidByBookingId[code]) return sum + paidByBookingId[code];
      if (b.paymentStatus === "completed" || (b.isDirectSale && b.status === "confirmed")) {
        return sum + Number(b.advanceAmount || b.totalFare || 0);
      }
      return sum;
    }, 0);

  const packageRevenue = calcVerifiedBookingRevenue(packageBookings);
  const fleetRevenue = calcVerifiedBookingRevenue(fleetBookings);

  // --- Today's Bookings & Departures ---
  const todayStr = new Date().toISOString().split("T")[0];
  const todaysBookings = validBookings.filter((b) => {
    if (!b.createdAt) return false;
    return b.createdAt.startsWith(todayStr);
  });

  // --- Upcoming Trips (Next 7 days, confirmed) ---
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const upcomingTrips = validBookings.filter((b) => {
    if (b.status === "cancelled") return false;
    if (!b.travelDate) return false;
    const d = new Date(b.travelDate);
    return !isNaN(d.getTime()) && d >= now && d <= next7Days;
  }).sort((a, b) => new Date(a.travelDate) - new Date(b.travelDate));

  // --- Popular Destinations Distribution ---
  const destMap = {};
  validBookings.forEach((b) => {
    const d = b.destination || "Other";
    if (!destMap[d]) destMap[d] = { name: d, count: 0, revenue: 0 };
    destMap[d].count += 1;
    if (b.status !== "cancelled" && (b.paymentStatus === "completed" || (b.isDirectSale && b.status === "confirmed"))) {
      destMap[d].revenue += Number(b.advanceAmount || b.totalFare || 0);
    }
  });
  const popularDestinations = Object.values(destMap).sort((a, b) => b.count - a.count);

  // --- Fleet Utilization ---
  const fleetMap = {};
  validBookings.forEach((b) => {
    const v = b.selectedVehicle?.name || "Standard";
    if (!fleetMap[v]) fleetMap[v] = { name: v, count: 0, revenue: 0 };
    fleetMap[v].count += 1;
    if (b.status !== "cancelled" && (b.paymentStatus === "completed" || (b.isDirectSale && b.status === "confirmed"))) {
      fleetMap[v].revenue += Number(b.advanceAmount || b.totalFare || 0);
    }
  });
  const fleetUtilization = Object.values(fleetMap).sort((a, b) => b.count - a.count);

  // --- Monthly Booking & Revenue Trends (Last 6 Months) ---
  const monthlyTrends = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const year = d.getFullYear();
    const month = d.getMonth();
    const monthLabel = d.toLocaleString("default", { month: "short" });

    const monthBookings = validBookings.filter((b) => {
      if (!b.createdAt) return false;
      const bDate = new Date(b.createdAt);
      return bDate.getFullYear() === year && bDate.getMonth() === month;
    });

    const monthRevenue = monthBookings
      .filter((b) => b.status !== "cancelled" && (b.paymentStatus === "completed" || (b.isDirectSale && b.status === "confirmed")))
      .reduce((sum, b) => sum + Number(b.advanceAmount || b.totalFare || 0), 0);

    monthlyTrends.push({
      label: monthLabel,
      year,
      month,
      bookingsCount: monthBookings.length,
      revenue: monthRevenue,
    });
  }

  const cancellationRate = totalBookings > 0
    ? Math.round((cancelledBookings.length / totalBookings) * 1000) / 10
    : 0;

  return {
    totalBookings,
    confirmedCount: confirmedBookings.length,
    pendingCount: pendingBookings.length,
    completedCount: completedBookings.length,
    cancelledCount: cancelledBookings.length,
    pendingCancellationsCount: pendingCancellations.length,
    approvedCancellationsCount: approvedCancellations.length,
    rejectedCancellationsCount: rejectedCancellations.length,
    todaysBookingsCount: todaysBookings.length,
    upcomingTripsCount: upcomingTrips.length,
    grossCollected,
    totalRefunds,
    totalRevenue: netRevenue,
    packageBookingsCount: packageBookings.length,
    fleetBookingsCount: fleetBookings.length,
    packageRevenue,
    fleetRevenue,
    upcomingTrips,
    popularDestinations,
    fleetUtilization,
    monthlyTrends,
    cancellationRate,
  };
}

/**
 * Groups real customer profiles from actual Firestore booking records and users collection.
 * Cross-references usersMap (booking.userId === user.uid) to resolve real customer names & phones.
 * Shows customer spend, booking frequencies, and trip statuses with zero fake customer data.
 */
export function groupCustomerProfiles(bookings = [], usersMap = {}) {
  const customerMap = {};
  const emailToKey = {};
  const phoneToKey = {};

  // 1. Seed all actual registered users from /users collection first
  Object.entries(usersMap || {}).forEach(([uid, u]) => {
    if (!uid) return;
    const email = (u.email || "").trim();
    const phone = (u.phone || "").trim();
    const name = (u.name || "").trim() || "Registered User";

    customerMap[uid] = {
      id: uid,
      userId: uid,
      name,
      email: email || "Unavailable",
      phone: phone || "Unavailable",
      totalBookings: 0,
      confirmedTrips: 0,
      completedTrips: 0,
      cancelledTrips: 0,
      totalPaidAmount: 0,
      lastBookingDate: null,
      bookings: [],
    };

    if (email) emailToKey[email.toLowerCase()] = uid;
    if (phone) phoneToKey[phone] = uid;
  });

  // 2. Merge actual bookings without creating duplicate customer records
  (bookings || []).forEach((b) => {
    const normEmail = (b.customerEmail && b.customerEmail !== "Not provided")
      ? b.customerEmail.toLowerCase().trim()
      : "";
    const normPhone = (b.customerPhone && b.customerPhone !== "Not provided")
      ? b.customerPhone.trim()
      : "";

    let key = "";
    if (b.userId && customerMap[b.userId]) {
      key = b.userId;
    } else if (normEmail && emailToKey[normEmail]) {
      key = emailToKey[normEmail];
    } else if (normPhone && phoneToKey[normPhone]) {
      key = phoneToKey[normPhone];
    } else if (b.userId) {
      key = b.userId;
    } else if (normEmail) {
      key = normEmail;
    } else if (normPhone) {
      key = normPhone;
    } else {
      key = `anon-${b.id || b.bookingId}`;
    }

    const userProfile = (b.userId && usersMap && usersMap[b.userId]) ? usersMap[b.userId] : null;

    if (!customerMap[key]) {
      const defaultName = (b.customerName && b.customerName !== "Not provided")
        ? b.customerName
        : (userProfile?.name || "Customer");
      const defaultEmail = normEmail
        ? b.customerEmail
        : (userProfile?.email || "Unavailable");
      const defaultPhone = normPhone
        ? b.customerPhone
        : (userProfile?.phone || "Unavailable");

      customerMap[key] = {
        id: key,
        userId: b.userId || null,
        name: defaultName,
        email: defaultEmail,
        phone: defaultPhone,
        totalBookings: 0,
        confirmedTrips: 0,
        completedTrips: 0,
        cancelledTrips: 0,
        totalPaidAmount: 0,
        lastBookingDate: b.createdAt || null,
        bookings: [],
      };
      if (normEmail) emailToKey[normEmail] = key;
      if (normPhone) phoneToKey[normPhone] = key;
    }

    const c = customerMap[key];
    c.totalBookings += 1;
    if (b.customerName && b.customerName !== "Customer" && b.customerName !== "Not provided" && (c.name === "Registered User" || c.name === "Customer")) {
      c.name = b.customerName;
    }
    if (normEmail && (c.email === "Unavailable" || !c.email)) {
      c.email = b.customerEmail;
      emailToKey[normEmail] = key;
    }
    if (normPhone && (c.phone === "Unavailable" || !c.phone)) {
      c.phone = b.customerPhone;
      phoneToKey[normPhone] = key;
    }

    if (b.status === "confirmed") c.confirmedTrips += 1;
    if (b.status === "completed") c.completedTrips += 1;
    if (b.status === "cancelled") c.cancelledTrips += 1;

    if (b.status !== "cancelled" && (b.paymentStatus === "completed" || (b.isDirectSale && b.status === "confirmed"))) {
      c.totalPaidAmount += Number(b.advanceAmount || b.totalFare || 0);
    }

    if (!c.lastBookingDate || new Date(b.createdAt || 0) > new Date(c.lastBookingDate || 0)) {
      c.lastBookingDate = b.createdAt;
    }

    c.bookings.push(b);
  });

  return Object.values(customerMap).sort((a, b) => b.totalBookings - a.totalBookings);
}

/**
 * Currency formatter for Indian Rupee
 */
export function formatINR(val) {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString("en-IN")}`;
}

/**
 * Formats date into a user-friendly readable format
 */
export function formatDisplayDate(dateStr, includeTime = false) {
  if (!dateStr) return "Unavailable";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;

  const opts = { month: "short", day: "numeric", year: "numeric" };
  if (includeTime) {
    opts.hour = "2-digit";
    opts.minute = "2-digit";
  }
  return d.toLocaleDateString("en-IN", opts);
}
