import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { requestBookingCancellation } from "../../services/booking.service";
import { useAuth } from "../../hooks/useAuth";
import { formatDate, formatTime } from "./bookingUtils";
import {
  REFUND_POLICY_TABLE,
  CANCELLATION_REASONS,
  calculateCancellationEstimate,
} from "../../utils/cancellationPolicy";
import { clearSelectedFleet } from "../../services/selectedFleet";
import { LINKS } from "../../../index.js";

const REASON_ICONS = {
  "Change in travel plans": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
    </svg>
  ),
  "Personal reasons": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  ),
  "Found an alternative vehicle": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h8m-8 5h8m-4 5h4M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" />
    </svg>
  ),
  "Trip postponed": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
  "Booking made by mistake": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  ),
  "Pricing or payment issues": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  "Vehicle-related concerns": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
    </svg>
  ),
  Other: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
    </svg>
  ),
};

export default function CancelBookingModal({
  isOpen,
  booking,
  onClose,
  onSuccess,
}) {
  const { currentUser } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [selectedReason, setSelectedReason] = useState("");
  const [otherReasonText, setOtherReasonText] = useState("");
  const [additionalExplanation, setAdditionalExplanation] = useState("");
  const [error, setError] = useState(null);

  // Live calculation of refund policy, deduction, and bracket
  const estimate = useMemo(() => {
    return calculateCancellationEstimate(booking);
  }, [booking]);

  if (!booking) return null;

  const startCity =
    booking.pickupLocation || booking.startLocation || booking.origin || "Pickup Point";
  const endCity =
    booking.destination ||
    (Array.isArray(booking.majorDestinations) && booking.majorDestinations[0]) ||
    "Destination";
  const bookingCode = booking.bookingId || booking.id;

  const departureDateStr =
    formatDate(booking.travelDate || booking.departureDateTime || booking.requestedStartDate || booking.startDate) ||
    "Scheduled Date";
  const departureTimeStr =
    booking.departureTime ||
    booking.travelTime ||
    booking.tripTime ||
    booking.time ||
    formatTime(booking.travelDate || booking.requestedStartDate) ||
    "06:00 AM";

  const vehicleName =
    booking.vehicleName ||
    booking.vehicleType ||
    booking.selectedVehicle?.name ||
    booking.selectedVehicle?.type ||
    "Fleet Vehicle";

  // Validate reasons
  const effectiveReason =
    selectedReason === "Other" ? otherReasonText.trim() : selectedReason.trim();
  const isReasonValid = effectiveReason.length >= 3;
  const isFormValid = isReasonValid && !submitting && estimate.isCancellable;

  const handleSubmitRequest = async () => {
    if (!currentUser?.uid || !booking?.id || submitting) return;

    if (!selectedReason) {
      setError("Please select a cancellation reason to proceed.");
      return;
    }

    if (selectedReason === "Other" && !otherReasonText.trim()) {
      setError("Please specify your reason for cancelling.");
      return;
    }

    if (effectiveReason.length < 3) {
      setError("Please provide a valid cancellation reason.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const targetId = booking.bookingId || booking.id;
      const res = await requestBookingCancellation(
        currentUser.uid,
        targetId,
        effectiveReason,
        additionalExplanation.trim(),
        booking
      );

      if (res.success) {
        if (onSuccess) {
          onSuccess({
            message:
              res.message ||
              "Your cancellation request has been submitted successfully. Our team will review and process your refund.",
            bookingId: targetId,
            status: "cancellation_requested",
            cancellationReason: effectiveReason,
            cancellation: res.cancellation,
            refundableAmount: estimate.refundableAmount,
            deductionAmount: estimate.deductionAmount,
          });
        }
        clearSelectedFleet();
        onClose();
      } else {
        setError(res.error || "Unable to submit cancellation request. Please try again.");
      }
    } catch (err) {
      console.error("Submit cancellation request error:", err);
      setError("An unexpected error occurred while communicating with the server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-5 md:p-6">
          {/* Backdrop with modern high-blur scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/75 dark:bg-black/85 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative w-full max-w-2xl bg-white dark:bg-[#0B1522] rounded-[28px] border border-slate-200/90 dark:border-slate-800 shadow-2xl p-5 sm:p-7 max-h-[92vh] overflow-y-auto z-10 text-charcoal dark:text-white space-y-6 scrollbar-none"
          >
            
            {/* 1. ELEVATED HEADER */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800/80 gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-heading font-extrabold text-xl sm:text-2xl tracking-tight text-charcoal dark:text-white">
                    Cancel Trip & Review Refund
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Official cancellation terms, transparent live refund calculation, and reason specification.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-charcoal dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                title="Close"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* 2. ITINERARY & RESERVATION SNAPSHOT CARD */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#101D2D] border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-orange animate-pulse" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Booking Reservation
                  </span>
                </div>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-white dark:bg-[#07111F] border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300">
                  #{String(bookingCode).slice(-10)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Travel Route
                  </span>
                  <div className="font-bold text-charcoal dark:text-white text-sm flex items-center gap-1.5 mt-0.5">
                    <span>{startCity}</span>
                    <span className="text-orange">→</span>
                    <span>{endCity}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Scheduled Departure
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200 text-sm mt-0.5 block">
                    {departureDateStr} · {departureTimeStr}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Assigned Vehicle
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200 mt-0.5 block">
                    {vehicleName}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Deposit & Total Fare
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">
                    Paid: <strong className="text-emerald-600 dark:text-emerald-400">₹{estimate.amountPaid.toLocaleString("en-IN")}</strong> of ₹{estimate.totalFare.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>

            {/* Ineligible Departure Notice if Departure Passed */}
            {!estimate.isCancellable && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold space-y-1">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Online Cancellation Closed</span>
                </div>
                <p className="text-[11px] font-normal leading-relaxed">
                  The scheduled departure time for this trip has already passed, or the trip is already ongoing. Online cancellation is closed. Please contact 24/7 Dispatch Support at {LINKS.supportNumber} for assistance.
                </p>
              </div>
            )}

            {/* 3. LIVE REFUND SUMMARY (HERO FINANCIAL LEDGER) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-slate-50 to-orange/5 dark:from-emerald-500/15 dark:via-[#101D2D] dark:to-orange/10 border border-emerald-500/30 space-y-3.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Authoritative Refund Ledger
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                    Automated Calculation
                  </span>
                </div>
                {estimate.hoursRemaining > 0 && (
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    ⏱️ {estimate.hoursRemaining}h to departure
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {/* Total Fare */}
                <div className="p-3 rounded-xl bg-white dark:bg-[#07111F] border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block truncate">
                    Total Fare
                  </span>
                  <span className="font-mono font-bold text-sm text-charcoal dark:text-white mt-0.5 block">
                    ₹{estimate.totalFare.toLocaleString("en-IN")}
                  </span>
                </div>

                {/* Amount Paid */}
                <div className="p-3 rounded-xl bg-white dark:bg-[#07111F] border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block truncate">
                    Amount Paid
                  </span>
                  <span className="font-mono font-bold text-sm text-charcoal dark:text-white mt-0.5 block">
                    ₹{estimate.amountPaid.toLocaleString("en-IN")}
                  </span>
                </div>

                {/* Cancellation Deduction */}
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25">
                  <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block truncate">
                    Deduction ({estimate.activeBracket?.rateText || "0%"})
                  </span>
                  <span className="font-mono font-bold text-sm text-rose-600 dark:text-rose-400 mt-0.5 block">
                    {estimate.deductionAmount > 0 ? `- ₹${estimate.deductionAmount.toLocaleString("en-IN")}` : "₹0 (Zero)"}
                  </span>
                </div>

                {/* Final Refund */}
                <div className="p-3 rounded-xl bg-emerald-500/20 border-2 border-emerald-500/50 shadow-xs">
                  <span className="text-[10px] uppercase font-black text-emerald-800 dark:text-emerald-300 block truncate">
                    Net Refund Amount
                  </span>
                  <span className="font-mono font-black text-lg text-emerald-600 dark:text-emerald-400 mt-0.5 block leading-none">
                    ₹{estimate.refundableAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>
                  Approved refunds are credited directly back to the original source account (UPI/Card/NetBanking) within 5–7 banking days via Razorpay.
                </span>
              </div>
            </div>

            {/* 4. VISUAL CANCELLATION POLICY TIMELINE (REPLACES THE DRAB TABLE) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Official Cancellation Policy Brackets
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  Zenera Trips Standard Terms
                </span>
              </div>

              {/* Tiered Policy Brackets List */}
              <div className="space-y-2">
                {REFUND_POLICY_TABLE.map((bracket) => {
                  const isCurrent = estimate.activeBracket?.id === bracket.id;

                  return (
                    <div
                      key={bracket.id}
                      className={`p-3 rounded-xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border ${
                        isCurrent
                          ? "bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/70 ring-2 ring-emerald-500/20 shadow-xs"
                          : "bg-slate-50/80 dark:bg-[#101D2D]/60 border-slate-200/80 dark:border-slate-800/80 opacity-80 hover:opacity-100"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? "bg-emerald-500 text-white shadow-xs"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {isCurrent ? (
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-slate-400" />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold ${isCurrent ? "text-emerald-700 dark:text-emerald-300 text-sm" : "text-slate-700 dark:text-slate-200"}`}>
                              {bracket.timeWindow}
                            </span>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white shadow-xs animate-pulse">
                                Active Window
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {bracket.description}
                          </p>
                        </div>
                      </div>

                      <div className="sm:text-right shrink-0 pl-9 sm:pl-0">
                        <span
                          className={`font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg inline-block ${
                            isCurrent
                              ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/40"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          {bracket.deductionLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5. HELPFUL RESCHEDULING RETENTION NOTICE */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <span>💡 Need to change your travel dates instead?</span>
                </div>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-relaxed">
                  Date rescheduling is <strong>100% free</strong> up to 12 hours before scheduled departure with zero deductions!
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`tel:${LINKS.supportNumber}`}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition-colors shadow-xs"
                >
                  Call {LINKS.supportNumber}
                </a>
                <a
                  href={LINKS.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#07111F] text-amber-900 dark:text-amber-200 border border-amber-500/40 hover:border-amber-500 font-bold text-xs transition-colors"
                >
                  WhatsApp
                </a>
              </div>
            </div>

            {/* 6. CANCELLATION REASON SELECTOR (MANDATORY) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <label className="text-slate-700 dark:text-slate-200 flex items-center gap-1">
                  <span>Reason for Cancellation</span>
                  <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-slate-400 font-normal">
                  Required to complete request
                </span>
              </div>

              {/* Modern Reason Pills Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CANCELLATION_REASONS.map((item) => {
                  const isSelected = selectedReason === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setSelectedReason(item);
                        setError(null);
                      }}
                      className={`text-left text-xs p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 font-bold shadow-xs ring-1 ring-rose-500/30"
                          : "bg-slate-50 dark:bg-[#101D2D] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100/60 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span className={`shrink-0 ${isSelected ? "text-rose-500" : "text-slate-400"}`}>
                          {REASON_ICONS[item] || REASON_ICONS.Other}
                        </span>
                        <span className="truncate">{item}</span>
                      </div>

                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-rose-500 bg-rose-500 text-white"
                            : "border-slate-300 dark:border-slate-600"
                        }`}
                      >
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Conditional "Other" Input Field */}
              {selectedReason === "Other" && (
                <div className="space-y-1 pt-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Please specify your reason <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={otherReasonText}
                    onChange={(e) => {
                      setOtherReasonText(e.target.value.slice(0, 150));
                      setError(null);
                    }}
                    placeholder="Enter your cancellation reason..."
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#101D2D] text-charcoal dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 focus:outline-none transition-all"
                  />
                </div>
              )}

              {/* Optional Additional Explanation */}
              <div className="space-y-1 pt-1">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center justify-between">
                  <span>Additional details or notes (optional)</span>
                  <span className="font-mono text-[10px]">{additionalExplanation.length}/300</span>
                </label>
                <textarea
                  value={additionalExplanation}
                  onChange={(e) => setAdditionalExplanation(e.target.value.slice(0, 300))}
                  placeholder="Provide any additional notes or instructions for the dispatch and accounts desk..."
                  rows={2}
                  disabled={submitting}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#101D2D] text-charcoal dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 focus:outline-none transition-all resize-none"
                />
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2"
              >
                <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{error}</span>
              </motion.div>
            )}

            {/* 7. ACTION FOOTER */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-charcoal dark:text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50 text-center"
              >
                Keep My Booking
              </button>

              <button
                type="button"
                disabled={!isFormValid || submitting}
                onClick={handleSubmitRequest}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm transition-all shadow-md shadow-rose-600/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <span>
                    Confirm Cancellation {estimate.refundableAmount > 0 ? `(Refund: ₹${estimate.refundableAmount.toLocaleString("en-IN")})` : ""}
                  </span>
                )}
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
