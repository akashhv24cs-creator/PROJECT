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

export default function CancelBookingModal({
  isOpen,
  booking,
  onClose,
  onSuccess,
}) {
  const { currentUser } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);

  // Live calculation of refund policy, deduction, and bracket
  const estimate = useMemo(() => {
    return calculateCancellationEstimate(booking);
  }, [booking]);

  if (!booking) return null;

  const startCity = booking.startLocation || "Bangalore";
  const endCity =
    booking.destination ||
    (Array.isArray(booking.majorDestinations) && booking.majorDestinations[0]) ||
    "Outstation Trip";
  const bookingCode = booking.bookingId || booking.id;

  // Validation rules: Cancellation reason is mandatory (minimum 5 characters)
  const isReasonValid = reason.trim().length >= 5;
  const isFormValid = isReasonValid && !submitting && estimate.isCancellable;

  const handleSubmitRequest = async () => {
    if (!currentUser?.uid || !booking?.id || submitting) return;

    if (!reason.trim()) {
      setError("Please tell us why you want to cancel this booking.");
      return;
    }

    if (reason.trim().length < 5) {
      setError("Please enter a detailed cancellation reason (at least 5 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const targetId = booking.bookingId || booking.id;
      const res = await requestBookingCancellation(
        currentUser.uid,
        targetId,
        reason.trim(),
        ""
      );

      if (res.success) {
        if (onSuccess) {
          onSuccess({
            message:
              res.message ||
              "Your cancellation request has been submitted successfully. Our team will review your request.",
            bookingId: targetId,
            status: "cancellation_requested",
            cancellationReason: reason.trim(),
            cancellation: res.cancellation,
          });
        }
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
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-4 md:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/70 dark:bg-black/85 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="relative w-full max-w-2xl bg-white dark:bg-[#0E1A29] rounded-3xl border border-[#E2E8F0] dark:border-[#1E2E42] shadow-2xl p-5 sm:p-7 max-h-[90vh] overflow-y-auto z-10 text-charcoal dark:text-white space-y-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-[#E2E8F0] dark:border-[#1E2E42]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-extrabold text-xl sm:text-2xl tracking-tight">
                    Request Booking Cancellation
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Please tell us why you want to cancel this booking. Your request will be reviewed by our admin team.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="p-2 rounded-xl text-slate-400 hover:text-charcoal dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                title="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* 1. Trip Route & Details Card */}
            <div className="p-4 rounded-2xl bg-[#F5F7FA] dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42] space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold">
                <span className="text-sm font-extrabold text-charcoal dark:text-white truncate">
                  {startCity} → {endCity}
                </span>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42] text-slate-500 dark:text-slate-400">
                  #{bookingCode}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Scheduled Departure
                  </span>
                  <span className="font-medium">
                    {formatDate(booking.requestedStartDate)} at {formatTime(booking.requestedStartDate) || booking.tripTime || "06:00 AM"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Reserved Vehicle
                  </span>
                  <span className="font-medium">
                    {booking.vehicleName || booking.vehicleType || "Sedan (AC)"}
                  </span>
                </div>
              </div>
            </div>

            {/* Ineligible Notice if Departure Passed */}
            {!estimate.isCancellable && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold space-y-1">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span>Cancellation Not Eligible Online</span>
                </div>
                <p className="text-[11px] font-normal leading-relaxed">
                  The scheduled departure time for this trip has already passed, or the trip is already ongoing. Online cancellation is closed. Please contact 24/7 Dispatch Support for assistance.
                </p>
              </div>
            )}

            {/* 2. Cancellation Policy & Estimated Refund Notice */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/5 via-transparent to-orange/5 border border-amber-500/20 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-amber-500/15">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Applicable Refund Policy Upon Admin Approval
                </span>
                {estimate.activeBracket && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    {estimate.hoursRemaining}h before trip
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block truncate">
                    Total Booking Fare
                  </span>
                  <span className="font-mono font-bold text-sm text-charcoal dark:text-white">
                    ₹{estimate.totalFare.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block truncate">
                    Amount Paid
                  </span>
                  <span className="font-mono font-bold text-sm text-charcoal dark:text-white">
                    ₹{estimate.amountPaid.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 col-span-2 sm:col-span-1">
                  <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                    Est. Refundable
                  </span>
                  <span className="font-mono font-extrabold text-base text-emerald-600 dark:text-emerald-400">
                    ₹{estimate.refundableAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Once reviewed and approved by our admin team, your booking will be cancelled and refund will be processed according to policy.
              </p>
            </div>

            {/* 3. Mandatory Cancellation Reason Text Area */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <label className="text-slate-700 dark:text-slate-200">
                  Cancellation Reason <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-slate-400 font-mono">
                  {reason.length} / 500
                </span>
              </div>

              {/* Quick Suggestion Pills */}
              <div className="flex flex-wrap gap-1.5 pb-1">
                {CANCELLATION_REASONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setReason(suggestion)}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                      reason === suggestion
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 font-bold"
                        : "bg-[#F5F7FA] dark:bg-[#152436] border-[#E2E8F0] dark:border-[#1E2E42] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value.slice(0, 500))}
                placeholder="Please tell us why you want to cancel this booking (mandatory)..."
                rows={4}
                disabled={submitting}
                className="w-full p-3 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#F5F7FA] dark:bg-[#152436] text-charcoal dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 focus:outline-none transition-all resize-none"
              />
            </div>

            {/* Error Banner */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2"
              >
                <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </motion.div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl border border-[#CBD5E1] dark:border-[#334155] hover:bg-slate-100 dark:hover:bg-slate-800 text-charcoal dark:text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Go Back
              </button>

              <button
                type="button"
                disabled={!isFormValid || submitting}
                onClick={handleSubmitRequest}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition-all shadow-md shadow-amber-600/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <span>Submit Cancellation Request</span>
                )}
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
