import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { webcancelbooking } from "../../services/booking.service";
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
  const [cancelling, setCancelling] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [confirmedCheckbox, setConfirmedCheckbox] = useState(false);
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

  // Validation rules
  const isOther = selectedReason === "Other";
  const isOtherValid = !isOther || additionalDetails.trim().length >= 8;
  const isFormValid =
    Boolean(selectedReason) &&
    isOtherValid &&
    confirmedCheckbox &&
    !cancelling &&
    estimate.isCancellable;

  const handleConfirmCancel = async () => {
    if (!currentUser?.uid || !booking?.id || cancelling) return;

    if (!selectedReason) {
      setError("Please select a reason for cancelling this booking.");
      return;
    }

    if (isOther && additionalDetails.trim().length < 8) {
      setError("Please provide a brief explanation for selecting 'Other' (at least 8 characters).");
      return;
    }

    if (!confirmedCheckbox) {
      setError("Please confirm that you understand this cancellation is permanent.");
      return;
    }

    setCancelling(true);
    setError(null);

    try {
      const targetId = booking.bookingId || booking.id;
      const res = await webcancelbooking(
        currentUser.uid,
        targetId,
        selectedReason,
        additionalDetails.trim()
      );

      if (res.success) {
        if (onSuccess) {
          onSuccess({
            message: res.message || "Booking cancelled successfully.",
            refundAmount: res.refundAmount,
            deductionAmount: res.deductionAmount,
            deductionReason: res.deductionReason,
            refundStatus: res.refundStatus,
            cancellationBracket: res.cancellationBracket,
            cancellationReason: res.cancellationReason || selectedReason,
            cancellationDetails: res.cancellationDetails || additionalDetails.trim(),
          });
        }
        onClose();
      } else {
        setError(res.error || "Unable to cancel booking. Please try again.");
      }
    } catch (err) {
      console.error("Cancel booking error:", err);
      setError("An unexpected error occurred while communicating with the server.");
    } finally {
      setCancelling(false);
    }
  };

  const handleClose = () => {
    if (cancelling) return;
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
                <div className="w-11 h-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-extrabold text-xl sm:text-2xl tracking-tight">
                    Cancel Booking
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review your itinerary, refund estimate, and confirm cancellation.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={cancelling}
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

            {/* 2. Live Financial Breakdown & Applicable Policy Bracket */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-orange/5 via-transparent to-amber-500/5 border border-orange/20 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-orange/15">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-orange">
                    Refund & Deduction Estimate
                  </span>
                </div>
                {estimate.activeBracket && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-orange/10 text-orange border border-orange/30">
                    {estimate.hoursRemaining}h before trip
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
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
                    Amount Paid Online
                  </span>
                  <span className="font-mono font-bold text-sm text-charcoal dark:text-white">
                    ₹{estimate.amountPaid.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-rose-500/5 dark:bg-rose-500/10 border border-rose-500/20">
                  <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block truncate">
                    Est. Cancellation Fee
                  </span>
                  <span className="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">
                    {estimate.deductionAmount > 0
                      ? `- ₹${estimate.deductionAmount.toLocaleString("en-IN")}`
                      : "₹0 (Zero Fee)"}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                    Est. Refundable Amount
                  </span>
                  <span className="font-mono font-extrabold text-base text-emerald-600 dark:text-emerald-400">
                    ₹{estimate.refundableAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {estimate.activeBracket && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1.5 pt-1">
                  <span className="font-bold text-charcoal dark:text-white">Applied Bracket:</span>
                  <span>{estimate.activeBracket.hoursLabel} ({estimate.activeBracket.deductionRule})</span>
                </div>
              )}

              <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-snug italic">
                * Note: Displayed refund is calculated from server time and collected advance records. The backend validates authoritative timestamps upon final submission.
              </p>
            </div>

            {/* 3. Refund Policy Display Table (Phase 8) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Zenera Trips Cancellation Policy
                </span>
                <span className="text-[10px] font-bold text-slate-400">Standard Outstation Rates</span>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E2E42] overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F5F7FA] dark:bg-[#152436] border-b border-[#E2E8F0] dark:border-[#1E2E42] text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-3 sm:px-4">Time Before Trip</th>
                      <th className="py-2.5 px-3 sm:px-4">Deduction Rule</th>
                      <th className="py-2.5 px-3 sm:px-4 text-right">Applicability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2E42]">
                    {REFUND_POLICY_TABLE.map((tier) => {
                      const isCurrent = estimate.activeBracket?.id === tier.id;
                      return (
                        <tr
                          key={tier.id}
                          className={`transition-colors ${
                            isCurrent
                              ? "bg-orange/10 dark:bg-orange/15 font-semibold text-orange dark:text-orangeLight"
                              : "hover:bg-slate-50 dark:hover:bg-white/[0.02] text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <td className="py-2.5 px-3 sm:px-4">
                            <span className="font-bold">{tier.hoursLabel}</span>
                          </td>
                          <td className="py-2.5 px-3 sm:px-4">
                            <span>{tier.deductionRule}</span>
                          </td>
                          <td className="py-2.5 px-3 sm:px-4 text-right">
                            {isCurrent ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange text-white text-[9px] font-extrabold uppercase tracking-wider shadow-xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                                Current
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. Cancellation Reason Selector (Phase 3) */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                Why are you cancelling this booking? <span className="text-rose-500">*</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {CANCELLATION_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedReason === r
                        ? "border-orange bg-orange/5 dark:bg-orange/10 text-charcoal dark:text-white font-bold shadow-xs"
                        : "border-[#E2E8F0] dark:border-[#1E2E42] bg-[#F5F7FA] dark:bg-[#152436] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancellationReason"
                      value={r}
                      checked={selectedReason === r}
                      onChange={(e) => setSelectedReason(e.target.value)}
                      disabled={cancelling}
                      className="text-orange focus:ring-orange focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="truncate">{r}</span>
                  </label>
                ))}
              </div>

              {/* Multiline Text Field for Additional Details */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <label className="text-slate-700 dark:text-slate-200">
                    {isOther ? (
                      <span>
                        Please explain why you are cancelling <span className="text-rose-500">*</span>
                      </span>
                    ) : (
                      <span>Additional Details (Optional)</span>
                    )}
                  </label>
                  <span className="text-[10px] text-slate-400">
                    {additionalDetails.length} / 500
                  </span>
                </div>

                <textarea
                  value={additionalDetails}
                  onChange={(e) => setAdditionalDetails(e.target.value.slice(0, 500))}
                  placeholder={
                    isOther
                      ? "Please tell us more about why you need to cancel this trip (minimum 8 characters)..."
                      : "Any feedback or specific details about your cancellation (optional)..."
                  }
                  rows={3}
                  disabled={cancelling}
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#F5F7FA] dark:bg-[#152436] text-charcoal dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-orange focus:border-orange focus:outline-none transition-all resize-none"
                />
              </div>
            </div>

            {/* 5. Accidental Cancellation Prevention Checkbox */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#152436]/60 border border-[#E2E8F0] dark:border-[#1E2E42]">
              <label className="flex items-start gap-3 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={confirmedCheckbox}
                  onChange={(e) => setConfirmedCheckbox(e.target.checked)}
                  disabled={cancelling || !estimate.isCancellable}
                  className="mt-0.5 w-4 h-4 rounded text-orange focus:ring-orange focus:ring-offset-0 cursor-pointer"
                />
                <span className="text-slate-600 dark:text-slate-300 leading-snug">
                  I understand that confirming cancellation is irreversible. The assigned chauffeur will be released and any eligible refund will be credited according to policy.
                </span>
              </label>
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
                disabled={cancelling}
                onClick={handleClose}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl border border-[#CBD5E1] dark:border-[#334155] hover:bg-slate-100 dark:hover:bg-slate-800 text-charcoal dark:text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Keep Booking
              </button>

              <button
                type="button"
                disabled={!isFormValid || cancelling}
                onClick={handleConfirmCancel}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-all shadow-md shadow-rose-600/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {cancelling ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing Cancellation...</span>
                  </>
                ) : (
                  <span>Confirm Cancellation</span>
                )}
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
