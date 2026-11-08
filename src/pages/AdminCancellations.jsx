import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import {
  subscribeToPendingCancellations,
  approveBookingCancellation,
  rejectBookingCancellation,
} from "../services/booking.service";
import Navbar from "../../Navbar";
import Footer from "../../Footer";

export default function AdminCancellations() {
  const { currentUser } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState(null); // bookingId
  const [successMessage, setSuccessMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  // Modal states for Reject
  const [rejectModalBooking, setRejectModalBooking] = useState(null);
  const [adminRemarks, setAdminRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");

  // Modal state for Approve
  const [approveModalBooking, setApproveModalBooking] = useState(null);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToPendingCancellations(
      (data) => {
        setRequests(data);
        setLoading(false);
      },
      (err) => {
        console.error("Failed to subscribe to pending cancellations:", err);
        setErrorMessage("Unable to connect to live cancellation requests.");
        setLoading(false);
      }
    );

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  const handleApprove = async () => {
    if (!approveModalBooking) return;
    const bookingId = approveModalBooking.bookingId || approveModalBooking.id;
    setActionInProgress(bookingId);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await approveBookingCancellation(currentUser?.uid || "admin", bookingId);
      if (res.success) {
        setSuccessMessage(`Booking ${bookingId} cancellation approved successfully.`);
        // Remove locally from state for immediate UI feedback
        setRequests((prev) => prev.filter((b) => (b.bookingId || b.id) !== bookingId));
        setApproveModalBooking(null);
      } else {
        setErrorMessage(res.error || "Failed to approve cancellation request.");
      }
    } catch (err) {
      console.error("Approve cancellation error:", err);
      setErrorMessage("An unexpected error occurred while approving the cancellation.");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModalBooking) return;
    if (!adminRemarks.trim() || adminRemarks.trim().length < 5) {
      setRemarksError("Please provide an administrative reason (at least 5 characters).");
      return;
    }

    const bookingId = rejectModalBooking.bookingId || rejectModalBooking.id;
    setActionInProgress(bookingId);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await rejectBookingCancellation(
        currentUser?.uid || "admin",
        bookingId,
        adminRemarks.trim()
      );
      if (res.success) {
        setSuccessMessage(`Booking ${bookingId} cancellation rejected. Booking restored to confirmed.`);
        setRequests((prev) => prev.filter((b) => (b.bookingId || b.id) !== bookingId));
        setRejectModalBooking(null);
        setAdminRemarks("");
        setRemarksError("");
      } else {
        setErrorMessage(res.error || "Failed to reject cancellation request.");
      }
    } catch (err) {
      console.error("Reject cancellation error:", err);
      setErrorMessage("An unexpected error occurred while rejecting the cancellation.");
    } finally {
      setActionInProgress(null);
    }
  };

  const totalValue = requests.reduce(
    (sum, b) => sum + (Number(b.totalFare || b.fare || b.pricing?.finalTotal || 0) || 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#FFFBF7] dark:bg-[#07111F] text-charcoal dark:text-white flex flex-col justify-between selection:bg-orange selection:text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-24 pb-16">
        {/* Header Breadcrumbs & Title */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 mb-2 font-medium">
            <Link to="/" className="hover:text-orange transition-colors">Home</Link>
            <span>/</span>
            <span className="text-charcoal dark:text-white font-semibold">Admin Panel</span>
            <span>/</span>
            <span className="text-orange font-semibold">Cancellation Requests</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-heading font-bold text-charcoal dark:text-white tracking-tight">
                Booking Cancellation Requests
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Review, approve, or reject customer booking cancellation requests from Firestore in real-time.
              </p>
            </div>

            {/* Quick Stats Pill */}
            <div className="flex items-center gap-3">
              <div className="px-4 py-2.5 rounded-2xl bg-white dark:bg-[#0E1A29] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <strong className="text-charcoal dark:text-white text-base mr-1">{requests.length}</strong> Pending
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Value: <strong className="text-orange font-mono text-sm">₹{totalValue.toLocaleString("en-IN")}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Global Notifications */}
        <AnimatePresence>
          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>{successMessage}</span>
              </div>
              <button
                onClick={() => setSuccessMessage(null)}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Dismiss
              </button>
            </motion.div>
          )}

          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{errorMessage}</span>
              </div>
              <button
                onClick={() => setErrorMessage(null)}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-white dark:bg-[#0E1A29] border border-slate-200 dark:border-slate-800 animate-pulse p-6"
              />
            ))}
          </div>
        ) : requests.length === 0 ? (
          /* Empty State */
          <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#0E1A29] border border-slate-200 dark:border-slate-800 shadow-sm max-w-lg mx-auto my-12">
            <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center text-2xl font-bold mb-4">
              ✓
            </div>
            <h3 className="font-heading font-bold text-lg text-charcoal dark:text-white mb-1">
              All Caught Up!
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              There are currently no pending booking cancellation requests in Firestore.
            </p>
            <Link
              to="/bookings"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange text-white text-xs font-bold shadow-md hover:bg-orange/90 transition-all"
            >
              View All Bookings
            </Link>
          </div>
        ) : (
          /* Requests Grid */
          <div className="space-y-5">
            {requests.map((booking) => {
              const bookingCode = booking.bookingId || booking.id;
              const reason =
                booking.cancellation?.reason ||
                booking.cancellationReason ||
                booking.reason ||
                "No reason specified";
              const requestedAt =
                booking.cancellation?.requestedAt || booking.updatedAt;
              const fare = Number(booking.totalFare || booking.fare || booking.pricing?.finalTotal || 0);

              const isActing = actionInProgress === bookingCode;

              return (
                <div
                  key={bookingCode}
                  className="bg-white dark:bg-[#0E1A29] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm hover:border-orange/30 transition-all"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 pb-5 border-b border-slate-100 dark:border-slate-800">
                    {/* Primary Info */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                          #{bookingCode}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          Pending Review
                        </span>
                        <span className="text-xs text-slate-400 font-medium">
                          Requested: {requestedAt ? new Date(requestedAt).toLocaleString("en-IN") : "Recent"}
                        </span>
                      </div>

                      <h3 className="font-heading font-bold text-lg text-charcoal dark:text-white flex items-center gap-2">
                        <span>{booking.startLocation || "Bangalore"}</span>
                        <span className="text-orange">→</span>
                        <span>{booking.destination || booking.majorDestinations?.[0] || "Outstation Trip"}</span>
                      </h3>

                      <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                        <span>
                          Customer: <strong className="text-charcoal dark:text-white">{booking.customerName || booking.contactName || "Customer"}</strong>
                        </span>
                        {booking.customerPhone && (
                          <span>Phone: <strong className="text-charcoal dark:text-white">{booking.customerPhone}</strong></span>
                        )}
                        {booking.customerEmail && (
                          <span>Email: <strong className="text-charcoal dark:text-white">{booking.customerEmail}</strong></span>
                        )}
                      </div>
                    </div>

                    {/* Financial Summary */}
                    <div className="lg:text-right space-y-1 shrink-0">
                      <div className="text-xs text-slate-400 font-medium">Total Booking Amount</div>
                      <div className="font-heading font-bold text-2xl text-charcoal dark:text-white">
                        ₹{fare.toLocaleString("en-IN")}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Vehicle: {booking.selectedVehicle?.name || booking.fleetType || "Standard"}
                      </div>
                    </div>
                  </div>

                  {/* Cancellation Reason Section */}
                  <div className="pt-4 pb-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1 p-3.5 rounded-2xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/15">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1 flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                        </svg>
                        <span>Customer's Cancellation Reason</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                        "{reason}"
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => setRejectModalBooking(booking)}
                        className="px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                      >
                        Reject Request
                      </button>

                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => setApproveModalBooking(booking)}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                      >
                        {isActing ? (
                          <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        ) : (
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                        <span>Approve & Refund</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* APPROVE CONFIRMATION MODAL */}
      <AnimatePresence>
        {approveModalBooking && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setApproveModalBooking(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-[#0E1A29] rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-10"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xl mb-4">
                ✓
              </div>
              <h3 className="font-heading font-bold text-lg text-charcoal dark:text-white mb-1">
                Approve Booking Cancellation?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                Approving this request will cancel booking <strong>#{approveModalBooking.bookingId || approveModalBooking.id}</strong>, release the vehicle, and execute the automated refund policy via Razorpay.
              </p>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152436] text-xs text-slate-600 dark:text-slate-300 space-y-1 mb-6">
                <div>Route: <strong>{approveModalBooking.startLocation} → {approveModalBooking.destination}</strong></div>
                <div>Customer: <strong>{approveModalBooking.customerName || "Customer"}</strong></div>
                <div>Amount: <strong>₹{approveModalBooking.totalFare || approveModalBooking.fare}</strong></div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setApproveModalBooking(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-charcoal dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md"
                >
                  Confirm Approval
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* REJECT CONFIRMATION MODAL */}
      <AnimatePresence>
        {rejectModalBooking && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRejectModalBooking(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-[#0E1A29] rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-10"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-xl mb-4">
                ✕
              </div>
              <h3 className="font-heading font-bold text-lg text-charcoal dark:text-white mb-1">
                Reject Cancellation Request
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                Rejecting this request will restore the booking to its active confirmed state. Please explain to the customer why the cancellation cannot be approved.
              </p>

              <div className="space-y-1.5 mb-5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Admin Remarks (Mandatory)
                </label>
                <textarea
                  value={adminRemarks}
                  onChange={(e) => {
                    setAdminRemarks(e.target.value);
                    if (remarksError) setRemarksError("");
                  }}
                  rows={3}
                  placeholder="e.g., Cancellation rejected as trip departure is within 2 hours as per policy."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152436] text-xs text-charcoal dark:text-white focus:outline-none focus:border-orange"
                />
                {remarksError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {remarksError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setRejectModalBooking(null);
                    setAdminRemarks("");
                    setRemarksError("");
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-charcoal dark:hover:text-white"
                >
                  Go Back
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md"
                >
                  Confirm Rejection
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}

