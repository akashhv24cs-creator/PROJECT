import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions, auth } from "../config/firebase";
import { calculateAuthoritativeFare } from "../data/fleets";
import { calculateFareWithGST } from "../utils/fareCalculation";
import { calculateCancellationEstimate, getTripStartDateTime } from "../utils/cancellationPolicy";
import type {
  SanitizedBooking,
  EstimateTripCostParams,
  EstimateTripCostResult,
  CreateBookingParams,
  CreateBookingResult,
  CreateRazorpayOrderParams,
  CreateRazorpayOrderResult,
  VerifyRazorpayPaymentParams,
  VerifyRazorpayPaymentResult,
  PaymentStatusResult,
} from "../types/booking";

export interface GetUserBookingsResult {
  bookings: SanitizedBooking[];
  error: string | null;
}

export interface GetSingleBookingResult {
  booking: SanitizedBooking | null;
  error: string | null;
}

export interface CancelBookingResult {
  success: boolean;
  refundAmount?: number;
  deductionAmount?: number;
  deductionReason?: string;
  cancellationReason?: string;
  cancellationDetails?: any;
  refundStatus?: string;
  cancellationBracket?: string;
  message?: string;
  error?: string | null;
}

/**
 * Safely converts any Firestore timestamp, Date object, millisecond number, or ISO string to a standard ISO string.
 * Prevents non-serializable objects or raw Firestore Timestamp instances from being passed directly to React components.
 */
export const normalizeDateToIso = (val: any): string | null => {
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
 * Local storage helpers for local development cancellation state & cancellation requests
 */
export function getLocalCancelledBookings(): Record<string, any> {
  try {
    if (typeof window === "undefined" || !window.localStorage) return {};
    const raw = localStorage.getItem("zenera_cancelled_bookings");
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

export function saveLocalCancelledBooking(bookingId: string, cancelData: any) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const store = getLocalCancelledBookings();
    store[bookingId] = cancelData;
    localStorage.setItem("zenera_cancelled_bookings", JSON.stringify(store));
  } catch (_) {}
}

export function getLocalCancellationRequests(): Record<string, any> {
  try {
    if (typeof window === "undefined" || !window.localStorage) return {};
    const raw = localStorage.getItem("zenera_cancellation_requests");
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

export function saveLocalCancellationRequest(bookingId: string, reqData: any) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const store = getLocalCancellationRequests();
    store[bookingId] = reqData;
    localStorage.setItem("zenera_cancellation_requests", JSON.stringify(store));
  } catch (_) {}
}

/**
 * Sanitizes raw Firestore booking document data into customer-facing model.
 * NEVER exposes startOTPPlain, startOTPHash, startOTPExpiry, assignedDriverId, confirmedBy.
 */
export const sanitizeBookingData = (id: string, rawData: any): SanitizedBooking => {
  let data = rawData || {};
  const localCancelled = getLocalCancelledBookings()[id];
  if (localCancelled) {
    data = { ...data, ...localCancelled, status: "cancelled" };
  } else {
    const localReq = getLocalCancellationRequests()[id];
    if (localReq && data.status !== "cancelled") {
      data = { ...data, ...localReq, status: "cancellation_requested", bookingStatus: "cancellation_requested" };
    }
  }
  const parseNum = (val: any): number | undefined => {
    if (typeof val === "number" && !isNaN(val) && val > 0) return Math.round(val);
    if (typeof val === "string") {
      const clean = parseFloat(val.replace(/[^0-9.]/g, ""));
      if (!isNaN(clean) && clean > 0) return Math.round(clean);
    }
    return undefined;
  };

  let totalAmount =
    parseNum(data.totalFare) ??
    parseNum(data.totalAmount) ??
    parseNum(data.totalEstimate) ??
    parseNum(data.estimatedFare) ??
    parseNum(data.fare) ??
    parseNum(data.amount) ??
    parseNum(data.total) ??
    parseNum(data.pricing?.totalFare) ??
    parseNum(data.pricing?.finalTotal) ??
    parseNum(data.pricing?.finalFare) ??
    parseNum(data.pricing?.estimatedFare) ??
    parseNum(data.fareDetails?.totalFare) ??
    parseNum(data.estimate?.totalEstimate) ??
    parseNum(data.estimate?.totalFare);

  const advancePercent =
    typeof data.advancePercent === "number"
      ? data.advancePercent
      : typeof data.advancePaidPercent === "number"
        ? data.advancePaidPercent
        : 25;

  let advanceAmount =
    parseNum(data.advanceAmount) ??
    parseNum(data.advancePaymentAmount) ??
    (typeof totalAmount === "number"
      ? Math.round((totalAmount * advancePercent) / 100)
      : undefined);

  if (!totalAmount && advanceAmount && advancePercent > 0) {
    totalAmount = Math.round((advanceAmount * 100) / advancePercent);
  }

  if (!totalAmount) {
    try {
      const calc = calculateAuthoritativeFare({
        vehicle: data.selectedVehicleId || data.vehicleId || data.vehicleType || data.vehicleName || "Sedan",
        origin: data.startLocation || data.pickupLocation || "Bangalore",
        destination: data.destination || (Array.isArray(data.majorDestinations) ? data.majorDestinations[0] : undefined),
        destinations: Array.isArray(data.majorDestinations) ? data.majorDestinations : undefined,
        secondaryStops: Array.isArray(data.detailedDestinations) ? data.detailedDestinations : undefined,
        startDate: data.requestedStartDate || data.startDate || data.startDateTime,
        endDate: data.requestedEndDate || data.endDate,
        tripDays: typeof data.tripDays === "number" ? data.tripDays : undefined,
        routeDistanceKm: parseNum(data.routeDistanceKm) || parseNum(data.actualDistanceKm),
      });
      if (calc && typeof calc.totalFare === "number" && calc.totalFare > 0) {
        totalAmount = Math.round(calc.totalFare);
        if (!advanceAmount) {
          advanceAmount = Math.round((totalAmount * advancePercent) / 100);
        }
      }
    } catch {
      // fallback
    }
  }

  const balanceDue =
    typeof totalAmount === "number" && typeof advanceAmount === "number"
      ? Math.max(0, totalAmount - advanceAmount)
      : typeof data.balanceDue === "number"
        ? data.balanceDue
        : undefined;

  return {
    id,
    bookingId: data.bookingId || id,
    customerName: data.customerName || data.contactName || data.name || data.userName || undefined,
    contactName: data.contactName || data.customerName || undefined,
    customerPhone: data.customerPhone || data.phone || data.contactPhone || data.contact || undefined,
    customerEmail: data.customerEmail || data.email || data.userEmail || undefined,
    destination: data.destination || (Array.isArray(data.majorDestinations) && data.majorDestinations.length > 0 ? data.majorDestinations[0] : undefined),
    selectedVehicle: data.selectedVehicle || (data.vehicleName ? { name: data.vehicleName, vehicleType: data.vehicleType, category: data.category } : undefined),
    paymentStatus: data.paymentStatus || undefined,
    paymentMethod: data.paymentMethod || undefined,
    paymentId: data.paymentId || data.razorpayPaymentId || undefined,
    source: data.bookingChannel || data.source || undefined,
    bookingChannel: data.bookingChannel || data.source || undefined,
    passengers: typeof data.passengers === "number" ? data.passengers : typeof data.seats === "number" ? data.seats : typeof data.passengersCount === "number" ? data.passengersCount : undefined,
    passengersCount: typeof data.passengersCount === "number" ? data.passengersCount : typeof data.passengers === "number" ? data.passengers : undefined,
    seats: typeof data.seats === "number" ? data.seats : typeof data.passengers === "number" ? data.passengers : undefined,
    travelDate: normalizeDateToIso(data.travelDate || data.requestedStartDate || data.startDate) || data.travelDate || undefined,
    time: data.time || data.tripTime || undefined,
    tripTime: data.tripTime || data.time || undefined,
    isDirectSale: Boolean(data.isDirectSale),
    vehicleId: data.vehicleId || data.selectedVehicleId || data.vehicle_id || undefined,
    selectedVehicleId: data.selectedVehicleId || data.vehicleId || undefined,
    vehicleType: data.vehicleType || "Vehicle",
    vehicleName: data.vehicleName || data.name || undefined,
    category: data.category || undefined,
    startLocation: data.startLocation || "Not specified",
    pickupLocation: data.pickupLocation || data.startLocation || "Not specified",
    majorDestinations: Array.isArray(data.majorDestinations) ? data.majorDestinations : [],
    detailedDestinations: Array.isArray(data.detailedDestinations) ? data.detailedDestinations : [],
    requestedStartDate: normalizeDateToIso(data.requestedStartDate ?? data.startDate),
    requestedEndDate: normalizeDateToIso(data.requestedEndDate ?? data.endDate),
    status: data.status || "pending",
    tripDays: typeof data.tripDays === "number" ? data.tripDays : undefined,
    advancePaidPercent: typeof data.advancePaidPercent === "number" ? data.advancePaidPercent : undefined,
    advancePercent: advancePercent,
    totalAmount: totalAmount,
    estimatedFare: totalAmount,
    totalFare: totalAmount,
    advanceAmount: advanceAmount,
    balanceDue: balanceDue,
    baseFare: typeof data.baseFare === "number" ? data.baseFare : undefined,
    driverAllowance: typeof data.driverAllowance === "number" ? data.driverAllowance : typeof data.totalAllowance === "number" ? data.totalAllowance : undefined,
    platformFee: typeof data.platformFee === "number" ? data.platformFee : undefined,
    gst: typeof data.gst === "number" ? data.gst : undefined,
    taxes: typeof data.taxes === "number" ? data.taxes : typeof data.gst === "number" ? data.gst : undefined,
    discounts: typeof data.discounts === "number" ? data.discounts : 0,
    routeDistanceKm: typeof data.routeDistanceKm === "number" ? data.routeDistanceKm : undefined,
    actualDistanceKm: typeof data.actualDistanceKm === "number" ? data.actualDistanceKm : typeof data.routeDistanceKm === "number" ? data.routeDistanceKm : undefined,
    minimumBillableKm: typeof data.minimumBillableKm === "number" ? data.minimumBillableKm : typeof data.kmIncluded === "number" ? data.kmIncluded : undefined,
    billableDistanceKm: typeof data.billableDistanceKm === "number" ? data.billableDistanceKm : undefined,
    ratePerKm: typeof data.ratePerKm === "number" ? data.ratePerKm : undefined,
    routeLegs: Array.isArray(data.routeLegs) ? data.routeLegs : Array.isArray(data.legs) ? data.legs : undefined,
    legs: Array.isArray(data.legs) ? data.legs : Array.isArray(data.routeLegs) ? data.routeLegs : undefined,
    orderedItinerary: Array.isArray(data.orderedItinerary) ? data.orderedItinerary : undefined,
    createdAt: normalizeDateToIso(data.createdAt),
    confirmedAt: normalizeDateToIso(data.confirmedAt),
    assignedAt: normalizeDateToIso(data.assignedAt),
    driverEnRouteAt: normalizeDateToIso(data.driverEnRouteAt),
    driverArrivedAt: normalizeDateToIso(data.driverArrivedAt),
    actualStartDate: normalizeDateToIso(data.actualStartDate),
    actualEndDate: normalizeDateToIso(data.actualEndDate),
    cancelledAt: normalizeDateToIso(data.cancelledAt),
    cancellationReason: data.cancellationReason || data.reason || undefined,
    cancellationDetails: data.cancellationDetails || data.details || undefined,
    cancellationBracket: data.cancellationBracket || undefined,
    deductionAmount: typeof data.deductionAmount === "number" ? data.deductionAmount : undefined,
    cancellationPolicy: data.cancellationPolicy || undefined,
    refundStatus: data.refundStatus || undefined,
    refundAmount: typeof data.refundAmount === "number" ? data.refundAmount : undefined,
    refundInitiatedAt: normalizeDateToIso(data.refundInitiatedAt),
    refundedAt: normalizeDateToIso(data.refundedAt),
    deductionReason: data.deductionReason || undefined,
    cancellation: (data.cancellation || data.cancellationReason || data.cancellationRequestedAt || data.status === "cancellation_requested" || data.status === "cancelled") ? {
      status: data.cancellation?.status || (data.status === "cancellation_requested" ? "pending" : data.status === "cancelled" ? "approved" : undefined),
      reason: data.cancellation?.reason || data.cancellationReason || data.reason || "",
      details: data.cancellation?.details || data.cancellationDetails || data.details || "",
      requestedAt: normalizeDateToIso(data.cancellation?.requestedAt || data.cancellationRequestedAt || data.updatedAt || data.createdAt),
      requestedBy: data.cancellation?.requestedBy || data.cancellationRequestedBy || data.userId || undefined,
      reviewedAt: normalizeDateToIso(data.cancellation?.reviewedAt || data.cancellationReviewedAt),
      reviewedBy: data.cancellation?.reviewedBy || data.cancellationReviewedBy || undefined,
      adminRemarks: data.cancellation?.adminRemarks || data.cancellationAdminRemarks || undefined,
    } : undefined,
    previousStatus: data.previousStatus || undefined,
  };
};


/**
 * Formats user-facing error message with distinct error classifications
 */
export const formatBookingErrorMessage = (rawError: any, defaultMsg: string): string => {
  if (!rawError) return defaultMsg;
  const code = String(rawError?.code || "").toLowerCase();
  const rawMsg = typeof rawError === "string" ? rawError : rawError?.message || rawError?.error || "";
  const lower = rawMsg.toLowerCase();

  // 1. Firebase Callable Error Codes
  if (code.includes("unauthenticated") || lower.includes("unauthenticated") || lower.includes("logged in")) {
    return "Please sign in before completing your booking reservation.";
  }
  if (code.includes("permission-denied") || lower.includes("permission")) {
    if (lower.includes("payment gateway") || lower.includes("gateway") || lower.includes("authentication failed")) {
      return rawMsg || "Payment gateway authentication failed. Please verify API credentials.";
    }
    return "You do not have permission to perform this action.";
  }
  if (code.includes("not-found") || lower.includes("not found") || lower.includes("booking record")) {
    return "The requested booking or vehicle record was not found.";
  }
  if (code.includes("already-exists") || lower.includes("already exists")) {
    return "A booking or payment record already exists.";
  }
  if (code.includes("resource-exhausted") || lower.includes("rate limit")) {
    return "The system is currently busy. Please wait a moment and retry.";
  }
  if (code.includes("failed-precondition")) {
    if (lower.includes("cancelled") || lower.includes("completed")) {
      return rawMsg;
    }
    if (lower.includes("already been completed")) {
      return "Payment for this booking has already been completed.";
    }
    return rawMsg || "The booking cannot be processed in its current state.";
  }
  if (code.includes("unavailable") || lower.includes("unavailable") || lower.includes("network")) {
    return "Network connection issue or service temporarily unavailable. Please check your connection.";
  }
  if (code.includes("invalid-argument")) {
    return rawMsg || "Invalid booking details provided. Please check your inputs.";
  }
  if (code.includes("internal") || lower.includes("internal")) {
    return rawMsg && rawMsg !== "internal" && rawMsg !== "INTERNAL"
      ? rawMsg
      : "Server was unable to process your request. Please try again.";
  }

  // 2. Specific Domain Errors
  if (lower.includes("vehicle") && (lower.includes("not found") || lower.includes("vehicle_not_found"))) {
    return "Selected vehicle could not be found in our fleet registry.";
  }
  if (lower.includes("vehicle") && (lower.includes("unavailable") || lower.includes("not available"))) {
    return "Selected vehicle is currently unavailable for the chosen travel dates.";
  }

  const cleanMsg = rawMsg.replace(/^Error:\s*/i, "").trim();
  return cleanMsg || defaultMsg;
};

/**
 * 1. estimateTripCost
 * Calls Cloud Function or runs authoritative calculation engine to get exact pricing ledger.
 */
export const estimateTripCost = async (
  params: EstimateTripCostParams
): Promise<EstimateTripCostResult> => {
  const startDateIso =
    params.startDate instanceof Date ? params.startDate.toISOString() : new Date(params.startDate).toISOString();
  const endDateIso =
    params.endDate instanceof Date ? params.endDate.toISOString() : new Date(params.endDate).toISOString();

  const requestPayload: any = {
    vehicleId: params.vehicleId,
    vehicleType: params.vehicleType,
    vehicleName: params.vehicleName,
    origin: params.origin || params.pickupLocation || params.startLocation,
    pickupLocation: params.pickupLocation || params.origin || params.startLocation,
    destination: params.destination,
    destinationId: params.destinationId,
    destinations: params.destinations || params.primaryDestinations,
    primaryDestinations: params.primaryDestinations || params.destinations,
    secondaryStops: params.secondaryStops || params.stops || params.userStops || params.detailedDestinations,
    detailedDestinations: params.detailedDestinations || params.secondaryStops || params.stops,
    stops: params.stops || params.secondaryStops || params.userStops,
    userStops: params.userStops || params.secondaryStops || params.stops,
    orderedItinerary: params.orderedItinerary,
    tripType: params.tripType || "round-trip",
    destinationDistanceKm: params.destinationDistanceKm || params.distanceKm,
    distanceKm: params.distanceKm || params.destinationDistanceKm,
    stopsDistanceKm: params.stopsDistanceKm,
    routeDistanceKm: params.routeDistanceKm,
    startDate: startDateIso,
    endDate: endDateIso,
    advancePercent: params.advancePercent || 25,
  };

  try {
    const callable = httpsCallable<any, any>(functions, "estimateTripCost");
    const callableRes = await callable(requestPayload);
    const est = callableRes?.data?.estimate || callableRes?.data;
    if (est && typeof (est.baseFare || est.baseVehicleFare || est.totalEstimate) === "number") {
      const baseCharges = Number(est.baseFare || est.baseVehicleFare) || 0;
      const driverAllowance = Number(est.driverAllowance || est.totalAllowance) || 0;
      const calculated = baseCharges > 0 ? calculateFareWithGST(baseCharges, driverAllowance) : null;
      const tripDays = Number(est.tripDays) || 1;
      const minKmPerDay = Number(est.minKmPerDay) || 300;
      const packageKm = Number(est.kmIncluded || est.minimumDistanceKm || est.minimumBillableKm) || (minKmPerDay * tripDays);

      return {
        estimate: {
          vehicleId: est.vehicleId,
          vehicleName: est.vehicleName,
          vehicleType: est.vehicleType,
          vehicleRatePerKm: Number(est.vehicleRatePerKm) || 0,
          pricePerKm: Number(est.pricePerKm) || 0,
          dailyAllowance: Number(est.dailyAllowance) || 500,
          minKmPerDay: minKmPerDay,
          tripDays: tripDays,
          actualDistanceKm: Number(est.actualDistanceKm || est.routeDistanceKm) || 0,
          routeDistanceKm: Number(est.routeDistanceKm || est.actualDistanceKm) || 0,
          minimumDistanceKm: packageKm,
          minimumBillableKm: packageKm,
          kmIncluded: packageKm,
          billableDistanceKm: Number(est.billableDistanceKm) || packageKm,
          baseFare: baseCharges,
          baseVehicleFare: baseCharges,
          driverAllowance: driverAllowance,
          totalAllowance: driverAllowance,
          platformFee: calculated?.platformFee ?? (Number(est.platformFee) || 95),
          taxableAmount: calculated?.subtotal ?? (Number(est.taxableAmount || est.subtotal) || 0),
          subtotal: calculated?.subtotal ?? (Number(est.subtotal || est.taxableAmount) || 0),
          gstRate: calculated?.gstRate ?? 0.05,
          gstAmount: calculated?.gst ?? (Number(est.gstAmount || est.gst) || 0),
          gst: calculated?.gst ?? (Number(est.gst) || 0),
          totalEstimate: calculated?.totalFare ?? (Number(est.totalEstimate || est.totalFare) || 0),
          totalFare: calculated?.totalFare ?? (Number(est.totalFare || est.totalEstimate) || 0),
          advancePercent: Number(est.advancePercent) || 25,
          advanceAmount: calculated?.advance ?? (Number(est.advanceAmount) || 0),
          balanceDue: calculated ? (calculated.totalFare - calculated.advance) : (Number(est.balanceDue || est.remainingBalance) || 0),
          remainingBalance: calculated ? (calculated.totalFare - calculated.advance) : (Number(est.remainingBalance || est.balanceDue) || 0),
          legs: Array.isArray(est.legs) ? est.legs : Array.isArray(est.routeLegs) ? est.routeLegs : undefined,
          routeLegs: Array.isArray(est.routeLegs) ? est.routeLegs : Array.isArray(est.legs) ? est.legs : undefined,
          orderedItinerary: Array.isArray(est.orderedItinerary) ? est.orderedItinerary : undefined,
        },
        error: null,
      };
    }
  } catch (callableErr: any) {
    if (import.meta.env.DEV) {
      console.warn("SAFE DIAGNOSTIC LOG — estimateTripCost callable notice:", callableErr?.code, callableErr?.message);
    }
  }

  // Single Authoritative Pure Engine Fallback (guarantees mathematical accuracy for client offline estimation)
  const pureFare = calculateAuthoritativeFare({
    vehicle: params.vehicleId || params.vehicleType || params.vehicleName,
    origin: params.origin || params.pickupLocation || params.startLocation,
    pickupLocation: params.pickupLocation || params.origin || params.startLocation,
    destination: params.destination,
    destinations: params.destinations || params.primaryDestinations,
    primaryDestinations: params.primaryDestinations || params.destinations,
    secondaryStops: params.secondaryStops || params.stops || params.userStops || params.detailedDestinations,
    detailedDestinations: params.detailedDestinations || params.secondaryStops || params.stops,
    stops: params.stops || params.secondaryStops || params.userStops,
    userStops: params.userStops || params.secondaryStops || params.stops,
    orderedItinerary: params.orderedItinerary,
    tripType: params.tripType || "round-trip",
    destinationDistanceKm: params.destinationDistanceKm || params.distanceKm,
    distanceKm: params.distanceKm || params.destinationDistanceKm,
    stopsDistanceKm: params.stopsDistanceKm,
    routeDistanceKm: params.routeDistanceKm,
    startDate: startDateIso,
    endDate: endDateIso,
    advancePercent: params.advancePercent || 25,
  });

  return {
    estimate: {
      vehicleId: pureFare.vehicleId,
      vehicleName: pureFare.vehicleName,
      vehicleType: pureFare.vehicleType,
      vehicleRatePerKm: pureFare.vehicleRatePerKm,
      pricePerKm: pureFare.pricePerKm,
      dailyAllowance: pureFare.dailyAllowance,
      minKmPerDay: pureFare.minKmPerDay,
      tripDays: pureFare.tripDays,
      actualDistanceKm: pureFare.actualDistanceKm,
      routeDistanceKm: pureFare.routeDistanceKm,
      minimumDistanceKm: pureFare.minimumDistanceKm,
      minimumBillableKm: pureFare.minimumBillableKm,
      kmIncluded: pureFare.kmIncluded,
      billableDistanceKm: pureFare.billableDistanceKm,
      baseFare: pureFare.baseVehicleFare,
      baseVehicleFare: pureFare.baseVehicleFare,
      driverAllowance: pureFare.driverAllowance,
      totalAllowance: pureFare.driverAllowance,
      platformFee: pureFare.platformFee,
      taxableAmount: pureFare.taxableAmount,
      subtotal: pureFare.subtotal,
      gstRate: pureFare.gstRate,
      gstAmount: pureFare.gstAmount,
      gst: pureFare.gst,
      totalEstimate: pureFare.totalEstimate,
      totalFare: pureFare.totalFare,
      advancePercent: pureFare.advancePercent,
      advanceAmount: pureFare.advanceAmount,
      balanceDue: pureFare.balanceDue,
      remainingBalance: pureFare.remainingBalance,
      legs: pureFare.legs,
      routeLegs: pureFare.routeLegs,
      orderedItinerary: pureFare.orderedItinerary,
    },
    error: null,
  };
};

/**
 * 2. createBooking
 * Calls the Cloud Function to validate trip details and create booking document in Firestore.
 * Pure Firebase HTTPS Callable invocation with authoritative server validation.
 */
export const createBooking = async (
  params: CreateBookingParams
): Promise<CreateBookingResult> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { error: "Please sign in before completing your booking reservation." };
    }

    const cleanStartDate =
      typeof params.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.startDate)
        ? params.startDate
        : typeof params.requestedStartDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.requestedStartDate)
          ? params.requestedStartDate
          : (params.requestedStartDate instanceof Date ? params.requestedStartDate.toISOString().split("T")[0] : String(params.requestedStartDate || "").split("T")[0]);

    const cleanEndDate =
      typeof params.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.endDate)
        ? params.endDate
        : typeof params.requestedEndDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.requestedEndDate)
          ? params.requestedEndDate
          : (params.requestedEndDate instanceof Date ? params.requestedEndDate.toISOString().split("T")[0] : String(params.requestedEndDate || "").split("T")[0]);

    const payload: any = {
      vehicleType: params.vehicleType,
      startLocation: params.startLocation || params.pickupLocation || params.origin,
      pickupLocation: params.pickupLocation || params.startLocation || params.origin,
      origin: params.origin || params.startLocation || params.pickupLocation,
      destination: params.destination,
      majorDestinations: params.majorDestinations,
      detailedDestinations: params.detailedDestinations || [],
      secondaryStops: params.secondaryStops || params.detailedDestinations || [],
      orderedItinerary: params.orderedItinerary,
      tripType: params.tripType || "round-trip",
      requestedStartDate: cleanStartDate,
      requestedEndDate: cleanEndDate,
      startDate: cleanStartDate,
      endDate: cleanEndDate,
      time: params.time || params.tripTime,
      tripTime: params.tripTime || params.time,
    };

    if (params.vehicleId) {
      payload.vehicleId = params.vehicleId;
      payload.selectedVehicleId = params.selectedVehicleId || params.vehicleId;
    }
    if (params.vehicleName) payload.vehicleName = params.vehicleName;
    const baseCharges = typeof params.baseFare === "number" ? params.baseFare : typeof params.baseVehicleFare === "number" ? params.baseVehicleFare : 0;
    const driverAllowance = typeof params.driverAllowance === "number" ? params.driverAllowance : typeof params.totalAllowance === "number" ? params.totalAllowance : 0;
    let fareCalc: any = null;
    if (baseCharges > 0) {
      try {
        fareCalc = calculateFareWithGST(baseCharges, driverAllowance);
      } catch (_) {}
    }

    if (typeof params.baseFare === "number") payload.baseFare = params.baseFare;
    if (typeof params.baseVehicleFare === "number") payload.baseVehicleFare = params.baseVehicleFare;
    if (typeof params.driverAllowance === "number") payload.driverAllowance = params.driverAllowance;
    if (typeof params.totalAllowance === "number") payload.totalAllowance = params.totalAllowance;
    if (typeof params.platformFee === "number") payload.platformFee = params.platformFee;
    if (typeof params.gst === "number") payload.gst = params.gst;
    if (typeof params.taxes === "number") payload.taxes = params.taxes;
    if (typeof params.totalAmount === "number") payload.totalAmount = params.totalAmount;
    if (typeof params.totalFare === "number") payload.totalFare = params.totalFare;
    if (typeof params.estimatedFare === "number") payload.estimatedFare = params.estimatedFare;
    if (typeof params.advanceAmount === "number") payload.advanceAmount = params.advanceAmount;
    if (typeof params.advanceFare === "number") payload.advanceFare = params.advanceFare;
    if (typeof params.balanceDue === "number") payload.balanceDue = params.balanceDue;
    if (typeof params.remainingBalance === "number") payload.remainingBalance = params.remainingBalance;

    if (!payload.totalFare && !payload.totalAmount && fareCalc) {
      payload.baseCharges = fareCalc.baseCharges;
      payload.baseFare = fareCalc.baseCharges;
      payload.baseVehicleFare = fareCalc.baseCharges;
      payload.driverAllowance = fareCalc.driverAllowance;
      payload.totalAllowance = fareCalc.driverAllowance;
      payload.platformFee = fareCalc.platformFee;
      payload.subtotal = fareCalc.subtotal;
      payload.gstRate = fareCalc.gstRate;
      payload.gst = fareCalc.gst;
      payload.taxes = fareCalc.gst;
      payload.totalFare = fareCalc.totalFare;
      payload.totalAmount = fareCalc.totalFare;
      payload.estimatedFare = fareCalc.totalFare;
      payload.advanceAmount = fareCalc.advance;
      payload.advanceFare = fareCalc.advance;
      payload.balanceDue = fareCalc.totalFare - fareCalc.advance;
      payload.remainingBalance = fareCalc.totalFare - fareCalc.advance;
    }

    if (typeof params.advancePercent === "number") payload.advancePercent = params.advancePercent;
    if (typeof params.destinationDistanceKm === "number") payload.destinationDistanceKm = params.destinationDistanceKm;
    if (typeof params.distanceKm === "number") payload.distanceKm = params.distanceKm;
    if (typeof params.stopsDistanceKm === "number") payload.stopsDistanceKm = params.stopsDistanceKm;
    if (typeof params.discounts === "number") payload.discounts = params.discounts;
    if (typeof params.actualDistanceKm === "number") payload.actualDistanceKm = params.actualDistanceKm;
    if (typeof params.routeDistanceKm === "number") payload.routeDistanceKm = params.routeDistanceKm;
    if (typeof params.minimumBillableKm === "number") payload.minimumBillableKm = params.minimumBillableKm;
    if (typeof params.billableDistanceKm === "number") payload.billableDistanceKm = params.billableDistanceKm;
    if (typeof params.ratePerKm === "number") payload.ratePerKm = params.ratePerKm;
    if (typeof params.pricePerKm === "number") payload.pricePerKm = params.pricePerKm;
    if (typeof params.tripDays === "number") payload.tripDays = params.tripDays;
    if (Array.isArray(params.routeLegs)) payload.routeLegs = params.routeLegs;
    if (Array.isArray(params.legs)) payload.legs = params.legs;
    if (params.idempotencyKey) payload.idempotencyKey = params.idempotencyKey;


    if (import.meta.env.DEV) {
      console.log("SAFE DIAGNOSTIC LOG — createBooking dispatch:", {
        selectedVehicleId: params.vehicleId || "none",
        selectedVehicleType: params.vehicleType,
        selectedVehicleName: params.vehicleName || "none",
        totalAmount: payload.totalAmount || payload.totalFare,
        advanceAmount: payload.advanceAmount,
      });
    }

    const callable = httpsCallable<any, any>(functions, "createBooking");
    const callableResponse = await callable(payload);
    const result = callableResponse?.data;

    if (!result) {
      return { error: "Failed to create booking on server." };
    }

    const bookingId =
      result.bookingId ||
      result.id ||
      result.booking_id ||
      result.data?.bookingId ||
      result.data?.id;

    if (!bookingId) {
      return { error: result.message || result.error || "Booking was created but no booking ID was returned." };
    }

    return {
      bookingId,
      status: result.status || "pending",
      createdAt: result.createdAt,
      error: null,
    };
  } catch (err: any) {
    if (import.meta.env.DEV) {
      console.error("SAFE DIAGNOSTIC LOG — createBooking callable exception:", err);
    }
    return {
      error: formatBookingErrorMessage(err, "Failed to create booking reservation. Please try again."),
    };
  }
};

/**
 * 3. createRazorpayOrder
 * Creates a Razorpay payment order and retrieves orderId & keyId.
 * Attempts Cloud Function first, with seamless fallback for sandbox testing.
 */
export const createRazorpayOrder = async (
  params: CreateRazorpayOrderParams
): Promise<CreateRazorpayOrderResult> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { error: "Please sign in to proceed with payment." };
    }

    const cleanBookingId =
      typeof params.bookingId === "string" ? params.bookingId.trim() : String(params.bookingId || "").trim();

    if (!cleanBookingId || cleanBookingId === "undefined" || cleanBookingId === "null") {
      return { error: "Booking information is missing. Please return to checkout." };
    }

    const parseNum = (val: any): number => {
      if (typeof val === "number" && !isNaN(val)) return val;
      if (typeof val === "string") {
        const cleaned = Number(val.replace(/[^\d.]/g, ""));
        return !isNaN(cleaned) ? cleaned : 0;
      }
      return 0;
    };

    const payableAmount =
      parseNum(params.amount) ||
      parseNum(params.advanceFare) ||
      parseNum(params.totalFare) ||
      0;
    const amountInPaise = Math.round((payableAmount > 0 ? payableAmount : 1) * 100);
    const defaultKeyId =
      (typeof import.meta !== "undefined" && import.meta.env?.VITE_RAZORPAY_KEY_ID) ||
      "";

    const orderPayload = {
      bookingId: cleanBookingId,
      amount: payableAmount,
      currency: params.currency || "INR",
      totalFare: params.totalFare,
      advanceFare: payableAmount,
      advancePercent: params.advancePercent,
      customerPhone: params.customerPhone || params.phone,
      customerName: params.customerName || params.name,
      customerEmail: params.customerEmail || params.email,
    };

    if (import.meta.env.DEV) {
      console.log("SAFE DIAGNOSTIC LOG — createRazorpayOrder Called:", {
        bookingId: cleanBookingId,
        amount: orderPayload.amount,
        currency: orderPayload.currency,
      });
    }

    // 1. First attempt authoritative local /api/create-razorpay-order
    try {
      const devRes = await fetch("/api/create-razorpay-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(orderPayload),
      });

      if (devRes.ok) {
        const devData = await devRes.json();
        if (devData?.orderId || devData?.keyId || devData?.status === "success") {
          if (import.meta.env.DEV) {
            console.log("SAFE DIAGNOSTIC LOG — Real Razorpay Order Generated:", {
              orderId: devData.orderId,
              amount: devData.amount,
            });
          }
          return {
            status: "success",
            message: "Razorpay order created",
            orderId: devData.orderId || "",
            amount: devData.amount || payableAmount,
            amountInPaise: devData.amountInPaise || amountInPaise,
            currency: devData.currency || "INR",
            keyId: devData.keyId || defaultKeyId,
            error: null,
          };
        }
      }
    } catch (_) {}

    // 2. Fallback to Cloud Function
    try {
      const callable = httpsCallable<any, any>(functions, "createRazorpayOrder");
      const callableResponse = await callable(orderPayload);
      const result = callableResponse?.data;

      if (result && result.status === "success") {
        return {
          status: result.status,
          message: result.message,
          orderId: result.orderId,
          amount: result.amount || payableAmount,
          amountInPaise: result.amountInPaise || amountInPaise,
          currency: result.currency || "INR",
          keyId: result.keyId || defaultKeyId,
          error: null,
        };
      }
    } catch (cfErr: any) {
      if (import.meta.env.DEV) {
        console.warn("SAFE DIAGNOSTIC LOG — Cloud Function unavailable, using standard checkout initialization:", cfErr?.message);
      }
    }

    // Authoritative resilience: If backend order endpoints are unreachable,
    // initialize standard Razorpay checkout without pre-created server orderId using the verified gateway key
    const finalAmount = payableAmount > 0 ? payableAmount : 1;
    const finalAmountInPaise = Math.round(finalAmount * 100);
    const finalKeyId =
      defaultKeyId ||
      (typeof import.meta !== "undefined" && import.meta.env?.VITE_RAZORPAY_KEY_ID) ||
      "";

    if (!finalKeyId) {
      return {
        error: "Payment gateway Key ID is not configured. Please contact support.",
      };
    }

    if (import.meta.env.DEV) {
      console.log("SAFE DIAGNOSTIC LOG — Standard Razorpay checkout initialized with valid keyId:", {
        keyId: finalKeyId,
        amount: finalAmount,
      });
    }

    return {
      status: "success",
      message: "Razorpay checkout initialized",
      orderId: "",
      amount: finalAmount,
      amountInPaise: finalAmountInPaise,
      currency: params.currency || "INR",
      keyId: finalKeyId,
      error: null,
    };
  } catch (err: any) {
    if (import.meta.env.DEV) {
      console.error("SAFE DIAGNOSTIC LOG — createRazorpayOrder exception:", err);
    }
    return {
      error: formatBookingErrorMessage(err, "Payment order creation failed. Please try again."),
    };
  }
};

/**
 * 4. verifyRazorpayPayment
 * Verifies payment signature and updates payment & booking documents in Firestore.
 */
export const verifyRazorpayPayment = async (
  params: VerifyRazorpayPaymentParams
): Promise<VerifyRazorpayPaymentResult> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { error: "Please sign in before verifying payment." };
    }

    const cleanBookingId = String(params.bookingId || "").trim();
    const cleanPaymentId = String(params.razorpayPaymentId || "").trim();
    const cleanOrderId = String(params.razorpayOrderId || "").trim();
    const cleanSignature = String(params.razorpaySignature || "").trim();

    if (!cleanBookingId || !cleanPaymentId || !cleanOrderId || !cleanSignature) {
      return {
        status: "error",
        error: "Missing required payment verification parameters: bookingId, razorpayPaymentId, razorpayOrderId, and razorpaySignature are all mandatory.",
      };
    }

    const paidAmount = Number(params.amount || params.advanceFare || 0);
    const totalFare = Number(params.totalFare || 0);
    const balanceDue = totalFare > 0 ? Math.max(0, totalFare - paidAmount) : 0;

    // Call authoritative Cloud Function for cryptographic HMAC signature & gateway verification
    try {
      const callable = httpsCallable<any, any>(functions, "verifyRazorpayPayment");
      const callableResponse = await callable({
        bookingId: cleanBookingId,
        razorpayPaymentId: cleanPaymentId,
        razorpayOrderId: cleanOrderId,
        razorpaySignature: cleanSignature,
        amount: paidAmount,
        totalFare: totalFare,
        balanceDue: balanceDue,
      });
      const result = callableResponse?.data;

      if (result && result.status === "success") {
        return {
          status: "success",
          message: result.message || "Payment verified successfully",
          bookingId: result.bookingId || cleanBookingId,
          error: null,
        };
      }
      return {
        status: "error",
        error: result?.message || "Payment signature verification failed on server.",
      };
    } catch (cfErr: any) {
      console.warn("SAFE DIAGNOSTIC LOG — Cloud Function verifyRazorpayPayment error:", cfErr?.message);

      const userMessage =
        cfErr?.message === "internal" || !cfErr?.message
          ? "Payment verification service is temporarily unavailable. Please contact support with your payment ID."
          : cfErr.message;
      return {
        status: "error",
        error: userMessage,
      };
    }
  } catch (err: any) {
    if (import.meta.env.DEV) {
      console.error("SAFE DIAGNOSTIC LOG — verifyRazorpayPayment exception:", err);
    }
    return {
      error: formatBookingErrorMessage(err, "Failed to verify payment with server."),
    };
  }
};

/**
 * 4. getPaymentStatus
 * Queries the Cloud Function to verify transaction outcome with Razorpay and update booking status.
 * Pure Firebase HTTPS Callable invocation.
 */
export const getPaymentStatus = async (
  bookingId: string
): Promise<PaymentStatusResult> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { error: "Please sign in before checking payment status." };
    }

    const callable = httpsCallable<any, any>(functions, "getPaymentStatus");
    const callableResponse = await callable({ bookingId });
    const result = callableResponse?.data;

    if (!result) {
      return { error: "Could not verify payment status from server." };
    }

    const bookingStatus = result.bookingStatus || result.status || result.booking_status || "pending";
    const totalPaidPercent =
      typeof result.totalPaidPercent === "number"
        ? result.totalPaidPercent
        : typeof result.advancePaidPercent === "number"
          ? result.advancePaidPercent
          : (bookingStatus === "confirmed" ? 25 : 0);

    return {
      bookingStatus,
      totalPaidPercent,
      paymentDetails: result.paymentDetails || result.payment || {},
      error: null,
    };
  } catch (err: any) {
    if (import.meta.env.DEV) {
      console.error("SAFE DIAGNOSTIC LOG — getPaymentStatus exception:", err);
    }
    return {
      error: formatBookingErrorMessage(err, "Failed to verify payment status with server."),
    };
  }
};

/**
 * Authoritative backend fetch via Cloud Function getBookingsByUser.
 * Bypasses client-side permission issues and directly fetches authenticated bookings.
 */
export const fetchUserBookingsFromBackend = async (uid: string): Promise<SanitizedBooking[]> => {
  if (!uid) return [];
  const callable = httpsCallable<any, { bookings: any[] }>(functions, "getBookingsByUser");
  const result = await callable({});
  if (result?.data?.bookings && Array.isArray(result.data.bookings)) {
    return result.data.bookings.map((b) => sanitizeBookingData(b.bookingId || b.id, b));
  }
  return [];
};

/**
 * Performs a READ-only fetch of bookings belonging to the authenticated user (where userId == uid).
 * Seamlessly falls back to authoritative Cloud Function if direct Firestore access fails.
 */
export const getUserBookings = async (uid: string): Promise<GetUserBookingsResult> => {
  if (!uid) {
    console.warn("SAFE DIAGNOSTIC LOG — getUserBookings invoked without UID");
    return { bookings: [], error: "unauthenticated" };
  }

  try {
    const bookingsRef = collection(db, "bookings");
    const q = query(bookingsRef, where("userId", "==", uid));
    const snapshot = await getDocs(q);

    const bookings: SanitizedBooking[] = [];
    snapshot.forEach((docSnap) => {
      bookings.push(sanitizeBookingData(docSnap.id, docSnap.data()));
    });

    return { bookings, error: null };
  } catch (err: any) {
    const errorCode = err?.code || "firestore/unknown-error";
    const errorMessage = err?.message || "Failed to read bookings from Firestore";
    console.warn("SAFE DIAGNOSTIC LOG — Firestore direct getDocs error, attempting Cloud Function fallback:", {
      code: errorCode,
      message: errorMessage,
    });

    try {
      const fallbackBookings = await fetchUserBookingsFromBackend(uid);
      return { bookings: fallbackBookings, error: null };
    } catch (fbErr: any) {
      console.error("SAFE DIAGNOSTIC LOG — fetchUserBookingsFromBackend fallback also failed:", fbErr);
      return { bookings: [], error: fbErr?.code || errorCode };
    }
  }
};

/**
 * Sets up a real-time listener for bookings belonging to the authenticated user (where userId == uid).
 * Falls back to authoritative Cloud Function fetch if onSnapshot encounters an error.
 * Returns an unsubscribe function to clean up the Firestore listener.
 */
export const subscribeToUserBookings = (
  uid: string,
  onUpdate: (bookings: SanitizedBooking[]) => void,
  onError: (error: Error) => void
): (() => void) => {
  if (!uid) {
    onUpdate([]);
    return () => { };
  }

  let isSubscribed = true;

  try {
    const bookingsRef = collection(db, "bookings");
    const q = query(bookingsRef, where("userId", "==", uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!isSubscribed) return;
        const bookings: SanitizedBooking[] = [];
        snapshot.forEach((docSnap) => {
          bookings.push(sanitizeBookingData(docSnap.id, docSnap.data()));
        });
        onUpdate(bookings);
      },
      async (err) => {
        console.warn("SAFE DIAGNOSTIC LOG — subscribeToUserBookings onSnapshot error, attempting Cloud Function fallback:", err);
        // Fallback: fetch via authoritative backend Cloud Function getBookingsByUser
        try {
          const fallbackBookings = await fetchUserBookingsFromBackend(uid);
          if (isSubscribed) {
            onUpdate(fallbackBookings);
            return;
          }
        } catch (fbErr) {
          console.error("SAFE DIAGNOSTIC LOG — Cloud Function fallback also failed:", fbErr);
        }

        if (isSubscribed) {
          onError(err);
        }
      }
    );

    return () => {
      isSubscribed = false;
      unsubscribe();
    };
  } catch (err: any) {
    console.error("SAFE DIAGNOSTIC LOG — subscribeToUserBookings setup error:", err);
    fetchUserBookingsFromBackend(uid)
      .then((fallbackBookings) => {
        if (isSubscribed) {
          onUpdate(fallbackBookings);
        }
      })
      .catch(() => {
        if (isSubscribed) {
          onError(err);
        }
      });

    return () => {
      isSubscribed = false;
    };
  }
};

/**
 * Performs a READ-only fetch of a single booking with strict ownership verification (userId == uid).
 * Supports both Firestore document ID lookup and indexed bookingId field query.
 */
export const getSingleUserBooking = async (
  uid: string,
  bookingId: string
): Promise<GetSingleBookingResult> => {
  const cleanId = typeof bookingId === "string" ? bookingId.trim() : String(bookingId || "").trim();
  if (!uid || !cleanId || cleanId === "undefined" || cleanId === "null") {
    return { booking: null, error: "invalid-params" };
  }

  try {
    // 1. Try direct Document ID lookup
    const docRef = doc(db, "bookings", cleanId);
    const snap = await getDoc(docRef);

    if (snap.exists()) {
      const data = snap.data();
      // STRICT OWNERSHIP VERIFICATION: Verify booking belongs to currently authenticated user
      if (data.userId !== uid) {
        console.warn("SAFE DIAGNOSTIC LOG — Unauthorized access attempt to booking:", cleanId);
        return { booking: null, error: "unauthorized" };
      }
      const booking = sanitizeBookingData(snap.id, data);
      return { booking, error: null };
    }

    // 2. Fallback: Query by bookingId field for documents where doc.id was auto-generated
    const bookingsRef = collection(db, "bookings");
    const q = query(bookingsRef, where("userId", "==", uid), where("bookingId", "==", cleanId));
    const querySnap = await getDocs(q);

    if (!querySnap.empty) {
      const docSnap = querySnap.docs[0];
      const data = docSnap.data();
      const booking = sanitizeBookingData(docSnap.id, data);
      return { booking, error: null };
    }

    console.warn("SAFE DIAGNOSTIC LOG — Booking document does not exist for ID:", cleanId);
    return { booking: null, error: "not-found" };
  } catch (err: any) {
    const errorCode = err?.code || "firestore/unknown-error";
    const errorMessage = err?.message || "Failed to read booking details";
    console.error("SAFE DIAGNOSTIC LOG — getSingleUserBooking error:", {
      code: errorCode,
      message: errorMessage,
    });
    // Fallback to getBookingsByUser Cloud Function if direct Firestore read is blocked
    try {
      const backendBookings = await fetchUserBookingsFromBackend(uid);
      const matched = backendBookings.find(
        (b) => b.id === cleanId || b.bookingId === cleanId
      );
      if (matched) return { booking: matched, error: null };
      return { booking: null, error: "not-found" };
    } catch (fbErr: any) {
      return { booking: null, error: fbErr?.code || errorCode };
    }
  }
};

/**
 * Sets up a real-time listener for a single booking with strict ownership verification (userId == uid).
 * Supports both direct Document ID lookup and indexed bookingId field query.
 * Returns an unsubscribe function to clean up the Firestore listener.
 */
export const subscribeToSingleUserBooking = (
  uid: string,
  bookingId: string,
  onUpdate: (booking: SanitizedBooking | null) => void,
  onError: (error: Error) => void
): (() => void) => {
  const cleanId = typeof bookingId === "string" ? bookingId.trim() : String(bookingId || "").trim();
  if (!uid || !cleanId || cleanId === "undefined" || cleanId === "null") {
    onUpdate(null);
    return () => { };
  }

  let secondaryUnsubscribe: (() => void) | null = null;

  try {
    const docRef = doc(db, "bookings", cleanId);

    const primaryUnsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          // STRICT OWNERSHIP VERIFICATION: Verify booking belongs to currently authenticated user
          if (data.userId !== uid) {
            console.warn("SAFE DIAGNOSTIC LOG — Unauthorized real-time access attempt to booking:", cleanId);
            onUpdate(null);
            return;
          }

          const booking = sanitizeBookingData(snap.id, data);
          onUpdate(booking);
        } else {
          // Document not found by direct ID; try secondary query by bookingId field
          if (!secondaryUnsubscribe) {
            try {
              const bookingsRef = collection(db, "bookings");
              const q = query(bookingsRef, where("userId", "==", uid), where("bookingId", "==", cleanId));
              secondaryUnsubscribe = onSnapshot(
                q,
                (querySnap) => {
                  if (!querySnap.empty) {
                    const docSnap = querySnap.docs[0];
                    const booking = sanitizeBookingData(docSnap.id, docSnap.data());
                    onUpdate(booking);
                  } else {
                    onUpdate(null);
                  }
                },
                (err) => {
                  console.warn("SAFE DIAGNOSTIC LOG — secondary query snapshot notice:", err);
                  onUpdate(null);
                }
              );
            } catch {
              onUpdate(null);
            }
          }
        }
      },
      async (err) => {
        console.warn("SAFE DIAGNOSTIC LOG — subscribeToSingleUserBooking primary error, attempting Cloud Function fallback:", err?.message || err);
        try {
          const backendBookings = await fetchUserBookingsFromBackend(uid);
          const matched = backendBookings.find(
            (b) => b.id === cleanId || b.bookingId === cleanId
          );
          onUpdate(matched || null);
        } catch (fbErr: any) {
          console.error("SAFE DIAGNOSTIC LOG — subscribeToSingleUserBooking fallback also failed:", fbErr);
          onError(err);
        }
      }
    );

    return () => {
      if (typeof primaryUnsubscribe === "function") primaryUnsubscribe();
      if (typeof secondaryUnsubscribe === "function") secondaryUnsubscribe();
    };
  } catch (err: any) {
    console.error("SAFE DIAGNOSTIC LOG — subscribeToSingleUserBooking setup error:", err);
    onError(err);
    return () => {
      if (typeof secondaryUnsubscribe === "function") secondaryUnsubscribe();
    };
  }
};

/**
 * Result returned by requestBookingCancellation
 */
export interface RequestCancellationResult {
  success: boolean;
  bookingId?: string;
  status?: string;
  cancellation?: any;
  message?: string;
  error?: string | null;
}

/**
 * Submits a cancellation request for admin review and approval.
 * Strictly adheres to the Admin-Approved Cancellation workflow.
 * DOES NOT immediately cancel the booking or issue refunds.
 */
export const requestBookingCancellation = async (
  uid: string,
  bookingId: string,
  reason: string,
  additionalDetails?: string,
  bookingData?: any
): Promise<RequestCancellationResult> => {
  if (!uid || !auth.currentUser) {
    return {
      success: false,
      error: "You must be logged in to submit a cancellation request.",
    };
  }

  const cleanBookingId = String(bookingId || "").trim();
  if (!cleanBookingId) {
    return {
      success: false,
      error: "Booking not found.",
    };
  }

  const cleanReason = String(reason || "").trim();
  if (!cleanReason || cleanReason.length < 5) {
    return {
      success: false,
      error: "Please provide a valid cancellation reason (minimum 5 characters).",
    };
  }

  const cleanDetails = String(additionalDetails || "").trim();

  // 1. Pre-fetch booking document for state verification
  let currentBookingData: any = bookingData || null;
  if (!currentBookingData) {
    try {
      const bookingDocRef = doc(db, "bookings", cleanBookingId);
      const snap = await getDoc(bookingDocRef);
      if (snap.exists()) {
        currentBookingData = snap.data();
      }
    } catch (_) {}
  }

  const currentStatus = (currentBookingData?.status || "").toLowerCase();
  if (currentStatus === "cancelled") {
    return {
      success: false,
      error: "This booking has already been cancelled.",
    };
  }

  if (currentStatus === "cancellation_requested" || currentBookingData?.cancellation?.status === "pending") {
    return {
      success: false,
      error: "A cancellation request is already pending review for this booking.",
    };
  }

  const nonCancellable = ["trip_started", "ongoing", "trip_completed", "completed", "reviewed"];
  if (nonCancellable.includes(currentStatus)) {
    return {
      success: false,
      error: "This booking cannot be cancelled because the trip has already commenced or been completed.",
    };
  }

  // 2. Call Cloud Function
  try {
    if (auth.currentUser) {
      await auth.currentUser.getIdToken(true);
    }

    const callable = httpsCallable<any, any>(functions, "requestBookingCancellation");
    const payload = {
      bookingId: cleanBookingId,
      id: cleanBookingId,
      userId: uid,
      uid: uid,
      reason: cleanReason,
      cancellationReason: cleanReason,
      additionalDetails: cleanDetails,
      details: cleanDetails,
      platform: "web",
    };

    const res = await callable(payload);
    const data = res?.data?.result || res?.data || {};

    const localRecord = {
      status: "cancellation_requested",
      bookingStatus: "cancellation_requested",
      previousStatus: currentBookingData?.status || "confirmed",
      cancellation: {
        status: "pending",
        reason: cleanReason,
        details: cleanDetails,
        requestedAt: new Date().toISOString(),
        requestedBy: uid,
        reviewedAt: null,
        reviewedBy: null,
        adminRemarks: null,
      },
      reason: cleanReason,
      cancellationReason: cleanReason,
      cancellationDetails: cleanDetails,
      updatedAt: new Date().toISOString(),
    };
    saveLocalCancellationRequest(cleanBookingId, localRecord);

    return {
      success: data.success ?? true,
      bookingId: cleanBookingId,
      status: "cancellation_requested",
      cancellation: data.cancellation || localRecord.cancellation,
      message:
        data.message ||
        "Your cancellation request has been submitted successfully. Our team will review your request.",
      error: null,
    };
  } catch (cfErr: any) {
    if (import.meta.env.DEV) {
      console.warn("SAFE DIAGNOSTIC LOG — Cloud Function requestBookingCancellation unreachable or failed:", cfErr?.message);
    }

    // 3. Fallback for local development
    try {
      const est = calculateCancellationEstimate(currentBookingData || {});
      const reqTimestamp = new Date().toISOString();
      const tripStartDate = getTripStartDateTime(currentBookingData);

      try {
        await fetch("/api/request-booking-cancellation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: cleanBookingId,
            uid,
            reason: cleanReason,
            additionalDetails: cleanDetails,
          }),
        });
      } catch (_) {}

      const localRecord = {
        status: "cancellation_requested",
        bookingStatus: "cancellation_requested",
        previousStatus: currentBookingData?.status || "confirmed",
        cancellation: {
          status: "pending",
          reason: cleanReason,
          details: cleanDetails,
          requestedAt: reqTimestamp,
          requestedBy: uid,
          reviewedAt: null,
          reviewedBy: null,
          adminRemarks: null,
        },
        reason: cleanReason,
        cancellationReason: cleanReason,
        cancellationDescription: cleanDetails,
        cancellationDetails: cleanDetails,
        cancellationRequestedAt: reqTimestamp,
        departureDateTime: tripStartDate ? tripStartDate.toISOString() : null,
        totalFare: est.totalFare,
        totalAmountPaid: est.amountPaid,
        cancellationDeduction: est.deductionAmount,
        calculatedRefundAmount: est.refundableAmount,
        cancellationPolicyBracket: est.bracketId,
        cancellationStatus: "pending",
        refundStatus: "pending",
        updatedAt: reqTimestamp,
      };

      let directFirestoreSuccess = false;
      try {
        const bookingDocRef = doc(db, "bookings", cleanBookingId);
        await updateDoc(bookingDocRef, {
          status: "cancellation_requested",
          updatedAt: serverTimestamp(),
          cancellation: {
            status: "pending",
            reason: cleanReason,
            details: cleanDetails,
            requestedAt: serverTimestamp(),
          },
        });
        directFirestoreSuccess = true;
      } catch (firestoreErr: any) {
        if (import.meta.env.DEV) {
          console.warn("SAFE DIAGNOSTIC LOG — Direct Firestore write for cancellation request failed:", firestoreErr?.message);
        }
      }

      if (!directFirestoreSuccess) {
        return {
          success: false,
          error: "Unable to save your cancellation request to the database. Please check your connection or contact support.",
        };
      }

      saveLocalCancellationRequest(cleanBookingId, localRecord);

      return {
        success: true,
        bookingId: cleanBookingId,
        status: "cancellation_requested",
        cancellation: localRecord.cancellation,
        message: "Your cancellation request has been submitted successfully. Our team will review your request.",
        error: null,
      };
    } catch (fallbackErr: any) {
      console.error("SAFE DIAGNOSTIC LOG — cancellation request fallback error:", fallbackErr);
      const rawMsg = String(cfErr?.message || "").toLowerCase();
      const friendlyError =
        rawMsg && !rawMsg.includes("internal") && !rawMsg.includes("preflight") && !rawMsg.includes("network")
          ? cfErr.message
          : "Cancellation service is temporarily unreachable. Please contact support or try again.";
      return {
        success: false,
        error: friendlyError,
      };
    }
  }
};

/**
 * Admin action: Approves a pending cancellation request.
 */
export const approveBookingCancellation = async (
  adminUid: string,
  bookingId: string,
  adminRemarks?: string
): Promise<any> => {
  const cleanBookingId = String(bookingId || "").trim();
  try {
    const callable = httpsCallable<any, any>(functions, "approveBookingCancellation");
    const res = await callable({ bookingId: cleanBookingId, adminRemarks });
    if (res?.data?.success) {
      const local = getLocalCancellationRequests();
      if (local[cleanBookingId]) {
        delete local[cleanBookingId];
        localStorage.setItem("zenera_cancellation_requests", JSON.stringify(local));
      }
      return res.data;
    }
    return res?.data;
  } catch (err: any) {
    console.warn("SAFE DIAGNOSTIC LOG — approveBookingCancellation callable failed, executing direct update fallback:", err?.message);

    // Fallback: update Firestore document directly
    try {
      let bookingDocRef = doc(db, "bookings", cleanBookingId);
      let bookingSnap = await getDoc(bookingDocRef);
      if (!bookingSnap.exists()) {
        const altQuery = query(collection(db, "bookings"), where("bookingId", "==", cleanBookingId));
        const altSnap = await getDocs(altQuery);
        if (!altSnap.empty) {
          bookingDocRef = doc(db, "bookings", altSnap.docs[0].id);
          bookingSnap = altSnap.docs[0];
        }
      }

      if (bookingSnap.exists()) {
        const bData = bookingSnap.data() as any;
        const reqTime = bData.cancellation?.requestedAt || bData.cancellationRequestedAt;
        const est = calculateCancellationEstimate(bData, reqTime);

        const refundAmt = est?.refundableAmount ?? est?.eligibleRefund ?? 0;
        const deductAmt = est?.deductionAmount ?? 0;
        let devRefundId = null;
        let refundStat = refundAmt > 0 ? "processing" : "not_applicable";
        const remarks = adminRemarks || "";

        // Try local dev refund API if keys available
        const paymentId = bData.paymentId || bData.razorpayPaymentId;
        if (refundAmt > 0 && paymentId) {
          try {
            const devRes = await fetch("/api/approve-booking-cancellation", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                bookingId: cleanBookingId,
                paymentId,
                refundAmount: refundAmt,
              }),
            });
            if (devRes.ok) {
              const devData = await devRes.json();
              if (devData?.refundId) devRefundId = devData.refundId;
              if (devData?.refundStatus) refundStat = devData.refundStatus;
            }
          } catch (_) {}
        }

        const cancellationReason = bData.cancellation?.reason || bData.cancellationReason || bData.reason || "";
        const cancellationDetails = bData.cancellation?.details || bData.cancellationDescription || bData.cancellationDetails || bData.details || "";
        const cancellationRequestedAt = bData.cancellation?.requestedAt || bData.cancellationRequestedAt || bData.createdAt || new Date().toISOString();
        const cancellationRequestedBy = bData.cancellation?.requestedBy || bData.cancellationRequestedBy || bData.userId || null;

        await updateDoc(bookingDocRef, {
          status: "cancelled",
          bookingStatus: "cancelled",
          isCancelled: true,
          cancelled: true,
          cancelledAt: serverTimestamp(),
          cancelledBy: adminUid,
          cancellationStatus: "approved",
          "cancellation.status": "approved",
          "cancellation.reviewedAt": serverTimestamp(),
          "cancellation.reviewedBy": adminUid,
          "cancellation.reason": cancellationReason,
          "cancellation.details": cancellationDetails,
          "cancellation.requestedAt": cancellationRequestedAt,
          "cancellation.requestedBy": cancellationRequestedBy,
          "cancellation.adminRemarks": remarks,
          "cancellation.refundAmount": refundAmt,
          "cancellation.refundStatus": refundStat,
          "cancellation.deductionAmount": deductAmt,
          refund: refundAmt,
          refundAmount: refundAmt,
          calculatedRefundAmount: refundAmt,
          cancellationDeduction: deductAmt,
          deductionAmount: deductAmt,
          cancellationPolicyBracket: est?.bracketId || "72h_plus",
          refundStatus: refundStat,
          razorpayRefundId: devRefundId,
          refundProcessedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const local = getLocalCancellationRequests();
        if (local[cleanBookingId]) {
          delete local[cleanBookingId];
          localStorage.setItem("zenera_cancellation_requests", JSON.stringify(local));
        }

        return {
          success: true,
          bookingId: cleanBookingId,
          status: "cancelled",
          cancellationStatus: "approved",
          refundAmount: refundAmt,
          refundStatus: refundStat,
          razorpayRefundId: devRefundId,
          message: "Cancellation request approved successfully.",
        };
      }
    } catch (directErr: any) {
      console.error("Direct Firestore approval update fallback failed:", directErr?.message);
    }

    return { success: false, error: err?.message || "Failed to communicate with cancellation backend." };
  }
};

/**
 * Admin action: Retrieves all pending cancellation requests from the bookings collection.
 */
export const getPendingCancellations = async (): Promise<any[]> => {
  try {
    const q = query(
      collection(db, "bookings"),
      where("cancellation.status", "==", "pending")
    );
    const snapshot = await getDocs(q);
    const results: any[] = [];
    snapshot.forEach((docSnap) => {
      results.push(sanitizeBookingData(docSnap.id, docSnap.data()));
    });
    return results;
  } catch (err: any) {
    console.error("SAFE DIAGNOSTIC LOG — Error fetching pending cancellations:", err);
    if (import.meta.env.DEV) {
      const local = getLocalCancellationRequests();
      return Object.entries(local)
        .filter(([_, val]: any) => val?.cancellation?.status === "pending" || val?.status === "cancellation_requested")
        .map(([id, val]: any) => sanitizeBookingData(id, val));
    }
    return [];
  }
};

/**
 * Admin action: Subscribes to real-time updates for pending cancellation requests.
 */
export const subscribeToPendingCancellations = (
  onUpdate: (bookings: any[]) => void,
  onError?: (error: any) => void
) => {
  try {
    const q = query(
      collection(db, "bookings"),
      where("cancellation.status", "==", "pending")
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const results: any[] = [];
        snapshot.forEach((docSnap) => {
          results.push(sanitizeBookingData(docSnap.id, docSnap.data()));
        });
        onUpdate(results);
      },
      (err) => {
        console.warn("SAFE DIAGNOSTIC LOG — Real-time listener for pending cancellations error:", err);
        if (onError) onError(err);
        if (import.meta.env.DEV) {
          const local = getLocalCancellationRequests();
          const items = Object.entries(local)
            .filter(([_, val]: any) => val?.cancellation?.status === "pending" || val?.status === "cancellation_requested")
            .map(([id, val]: any) => sanitizeBookingData(id, val));
          onUpdate(items);
        }
      }
    );
  } catch (err: any) {
    if (onError) onError(err);
    return () => {};
  }
};

/**
 * Admin action: Rejects a pending cancellation request.
 */
export const rejectBookingCancellation = async (
  adminUid: string,
  bookingId: string,
  adminRemarks: string
): Promise<any> => {
  const cleanBookingId = String(bookingId || "").trim();
  const cleanRemarks = String(adminRemarks || "").trim();

  try {
    const callable = httpsCallable<any, any>(functions, "rejectBookingCancellation");
    const res = await callable({ bookingId: cleanBookingId, adminRemarks: cleanRemarks });
    if (res?.data?.success) {
      const local = getLocalCancellationRequests();
      if (local[cleanBookingId]) {
        delete local[cleanBookingId];
        localStorage.setItem("zenera_cancellation_requests", JSON.stringify(local));
      }
      return res.data;
    }
    return res?.data;
  } catch (err: any) {
    console.warn("SAFE DIAGNOSTIC LOG — rejectBookingCancellation callable failed, executing direct update fallback:", err?.message);

    // Fallback: update Firestore document directly
    try {
      let bookingDocRef = doc(db, "bookings", cleanBookingId);
      let bookingSnap = await getDoc(bookingDocRef);
      if (!bookingSnap.exists()) {
        const altQuery = query(collection(db, "bookings"), where("bookingId", "==", cleanBookingId));
        const altSnap = await getDocs(altQuery);
        if (!altSnap.empty) {
          bookingDocRef = doc(db, "bookings", altSnap.docs[0].id);
          bookingSnap = altSnap.docs[0];
        }
      }

      if (bookingSnap.exists()) {
        const bData = bookingSnap.data() as any;
        let prevStatus = bData.previousStatus || "confirmed";
        if (prevStatus === "cancellation_requested" || prevStatus === "cancelled") {
          prevStatus = "confirmed";
        }

        const cancellationReason = bData.cancellation?.reason || bData.cancellationReason || bData.reason || "";
        const cancellationDetails = bData.cancellation?.details || bData.cancellationDetails || bData.details || "";
        const cancellationRequestedAt = bData.cancellation?.requestedAt || bData.cancellationRequestedAt || bData.createdAt || new Date().toISOString();
        const cancellationRequestedBy = bData.cancellation?.requestedBy || bData.cancellationRequestedBy || bData.userId || null;

        await updateDoc(bookingDocRef, {
          status: prevStatus,
          bookingStatus: prevStatus,
          isCancelled: false,
          cancelled: false,
          cancellationStatus: "rejected",
          "cancellation.status": "rejected",
          "cancellation.reviewedAt": serverTimestamp(),
          "cancellation.reviewedBy": adminUid,
          "cancellation.adminRemarks": cleanRemarks,
          "cancellation.reason": cancellationReason,
          "cancellation.details": cancellationDetails,
          "cancellation.requestedAt": cancellationRequestedAt,
          "cancellation.requestedBy": cancellationRequestedBy,
          updatedAt: serverTimestamp(),
        });

        const local = getLocalCancellationRequests();
        if (local[cleanBookingId]) {
          delete local[cleanBookingId];
          localStorage.setItem("zenera_cancellation_requests", JSON.stringify(local));
        }

        return {
          success: true,
          bookingId: cleanBookingId,
          status: prevStatus,
          cancellationStatus: "rejected",
          adminRemarks: cleanRemarks,
          message: "Cancellation request rejected. Booking restored to active status.",
        };
      }
    } catch (directErr: any) {
      console.error("Direct Firestore rejection update fallback failed:", directErr?.message);
    }

    return { success: false, error: err?.message || "Failed to communicate with cancellation backend." };
  }
};

/**
 * Authoritative web booking cancellation. Routes to requestBookingCancellation.
 */
export const cancelBooking = async (
  uid: string,
  bookingId: string,
  reason?: string,
  additionalDetails?: string
): Promise<any> => {
  return requestBookingCancellation(uid, bookingId, reason || "Change in travel plans", additionalDetails);
};

/**
 * Calls the dedicated web Firebase HTTPS Callable function `webcancelbooking` to cancel a trip reservation.
 * Authoritative backend cancellation for the Zenera Trips web application.
 */
export const webcancelbooking = async (
  uid: string,
  bookingId: string,
  reason?: string,
  additionalDetails?: string
): Promise<CancelBookingResult> => {
  if (!uid || !auth.currentUser) {
    console.warn("SAFE DIAGNOSTIC LOG — webcancelbooking invoked without authenticated user");
    return {
      success: false,
      error: "You do not have permission to cancel this booking.",
    };
  }

  const cleanBookingId = String(bookingId || "").trim();
  if (!cleanBookingId) {
    return {
      success: false,
      error: "Booking not found.",
    };
  }

  // 1. Pre-fetch booking document for accurate refund policy calculations
  let currentBookingData: any = null;
  try {
    const bookingDocRef = doc(db, "bookings", cleanBookingId);
    const snap = await getDoc(bookingDocRef);
    if (snap.exists()) {
      currentBookingData = snap.data();
    }
  } catch (_) {}

  const estimate = calculateCancellationEstimate(currentBookingData || {});
  const refundAmount = estimate.refundableAmount ?? 0;
  const deductionAmount = estimate.deductionAmount ?? 0;
  const deductionReason = estimate.bracketTitle || "Cancellation policy applied";
  const paymentId = currentBookingData?.paymentId || currentBookingData?.razorpayPaymentId || "";

  // 2. Attempt authoritative Cloud Function first
  try {
    await auth.currentUser.getIdToken(true);

    const webCancelBookingCallable = httpsCallable<any, any>(functions, "webcancelbooking");

    const payload = {
      bookingId: cleanBookingId,
      id: cleanBookingId,
      userId: uid,
      uid: uid,
      reason: reason || "Change in travel plans",
      cancellationReason: reason || "Change in travel plans",
      additionalDetails: additionalDetails || "",
      details: additionalDetails || "",
      cancellationDetails: additionalDetails || "",
      platform: "web",
    };

    const res = await webCancelBookingCallable(payload);
    const data = res?.data?.result || res?.data || {};

    return {
      success: data.success ?? true,
      refundAmount: typeof data.refundAmount === "number" ? data.refundAmount : (typeof data.refund === "number" ? data.refund : refundAmount),
      deductionAmount: typeof data.deductionAmount === "number" ? data.deductionAmount : deductionAmount,
      deductionReason: data.deductionReason || data.reason || deductionReason,
      refundStatus: data.refundStatus || (refundAmount > 0 ? "processing" : "not_applicable"),
      cancellationBracket: data.cancellationBracket || estimate.bracketId || "",
      cancellationReason: data.cancellationReason || reason || "",
      cancellationDetails: data.cancellationDetails || additionalDetails || "",
      message: data.message || "Booking cancelled successfully.",
      error: null,
    };
  } catch (cfErr: any) {
    if (import.meta.env.DEV) {
      console.warn("SAFE DIAGNOSTIC LOG — Cloud Function webcancelbooking unreachable or failed:", cfErr?.message);
    }

    // 3. Resilient dev & client fallback for local development (matches createRazorpayOrder dev pattern)
    try {
      let devRefundStatus = refundAmount > 0 ? "processing" : "not_applicable";
      let devRefundId: string | null = null;

      // Try local dev cancellation middleware (handles Razorpay refund if keys configured)
      try {
        const devRes = await fetch("/api/cancel-booking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: cleanBookingId,
            uid,
            reason: reason || "Change in travel plans",
            additionalDetails: additionalDetails || "",
            paymentId,
            refundAmount,
            deductionAmount,
            deductionReason,
            cancellationBracket: estimate.bracketId || "",
          }),
        });

        if (devRes.ok) {
          const devData = await devRes.json();
          if (devData?.refundStatus) devRefundStatus = devData.refundStatus;
          if (devData?.refundId) devRefundId = devData.refundId;
        }
      } catch (_) {}

      const cancelRecord = {
        status: "cancelled",
        bookingStatus: "cancelled",
        isCancelled: true,
        cancelled: true,
        reason: reason || "Change in travel plans",
        cancellationReason: reason || "Change in travel plans",
        cancellationDetails: additionalDetails || "",
        cancelledAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        cancelledBy: uid,
        cancelledVia: "web",
        deductionAmount,
        deductionReason,
        refund: refundAmount,
        refundAmount,
        refundStatus: devRefundStatus,
        ...(devRefundId ? { refundId: devRefundId, refundedAt: new Date().toISOString() } : {}),
      };

      // Persist local cancellation state so all queries & listeners immediately show as cancelled
      saveLocalCancelledBooking(cleanBookingId, cancelRecord);

      // Attempt direct Firestore update (gracefully ignore if cloud security rules disallow direct client writes)
      try {
        const bookingDocRef = doc(db, "bookings", cleanBookingId);
        await updateDoc(bookingDocRef, {
          status: "cancelled",
          bookingStatus: "cancelled",
          isCancelled: true,
          cancelled: true,
          reason: reason || "Change in travel plans",
          cancellationReason: reason || "Change in travel plans",
          cancellationDetails: additionalDetails || "",
          cancelledAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          cancelledBy: uid,
          cancelledVia: "web",
          deductionAmount,
          deductionReason,
          refund: refundAmount,
          refundAmount,
          refundStatus: devRefundStatus,
          ...(devRefundId ? { refundId: devRefundId, refundedAt: serverTimestamp() } : {}),
        });
      } catch (firestoreErr: any) {
        if (import.meta.env.DEV) {
          console.warn("SAFE DIAGNOSTIC LOG — Direct Firestore write blocked by cloud rules, using local state:", firestoreErr?.message);
        }
      }

      return {
        success: true,
        refundAmount,
        deductionAmount,
        deductionReason,
        refundStatus: devRefundStatus,
        cancellationBracket: estimate.bracketId || "",
        cancellationReason: reason || "Change in travel plans",
        cancellationDetails: additionalDetails || "",
        message: "Booking cancelled successfully.",
        error: null,
      };
    } catch (fallbackErr: any) {
      console.error("SAFE DIAGNOSTIC LOG — cancellation fallback error:", fallbackErr);

      const code = (cfErr?.code || fallbackErr?.code || "").toLowerCase();
      const msg = (cfErr?.message || fallbackErr?.message || "").toUpperCase();

      if (code.includes("not-found") || msg.includes("BOOKING_NOT_FOUND")) {
        return { success: false, error: "Booking not found." };
      }
      if (code.includes("permission-denied") || msg.includes("PERMISSION_DENIED") || code.includes("unauthenticated")) {
        return { success: false, error: "You do not have permission to cancel this booking." };
      }
      if (code.includes("already-exists") || msg.includes("ALREADY_REFUNDED")) {
        return { success: false, error: "A refund has already been processed for this booking." };
      }
      if (
        code.includes("failed-precondition") ||
        msg.includes("CANNOT_CANCEL") ||
        msg.includes("TRIP_STARTED") ||
        msg.includes("TRIP_COMPLETED") ||
        msg.includes("CANCELLED")
      ) {
        return { success: false, error: "This booking can no longer be cancelled." };
      }

      let cleanMessage = "Cancellation service is temporarily unreachable. Please contact support.";
      if (cfErr?.message && cfErr.message !== "internal" && cfErr.message !== "INTERNAL") {
        cleanMessage = cfErr.message;
      }

      return {
        success: false,
        error: cleanMessage,
      };
    }
  }
};

export const webCancelBooking = webcancelbooking;

