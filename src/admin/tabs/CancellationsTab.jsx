import { useState } from "react";
import { AlertCircle, CheckCircle, XCircle, Clock, MapPin, Phone, Mail, User, IndianRupee } from "lucide-react";
import { approveBookingCancellation, rejectBookingCancellation } from "../../services/booking.service";
import { useAuth } from "../../hooks/useAuth";

export default function CancellationsTab({ pendingCancellations = [], onRefresh }) {
  const { currentUser } = useAuth();
  const [actingBookingId, setActingBookingId] = useState(null);
  const [notification, setNotification] = useState(null);

  // Reject Modal state
  const [rejectingBooking, setRejectingBooking] = useState(null);
  const [adminRemarks, setAdminRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");

  // Approve Modal state
  const [approvingBooking, setApprovingBooking] = useState(null);

  const handleConfirmApprove = async () => {
    if (!approvingBooking) return;
    const bookingId = approvingBooking.bookingId || approvingBooking.id;
    setActingBookingId(bookingId);
    setNotification(null);

    try {
      const res = await approveBookingCancellation(currentUser?.uid || "admin", bookingId);
      if (res.success) {
        setNotification({
          type: "success",
          message: `Booking #${bookingId} cancellation approved and refund processed successfully.`,
        });
        setApprovingBooking(null);
        if (onRefresh) onRefresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to approve cancellation request.",
        });
      }
    } catch (err) {
      console.error("Approve cancellation failed:", err);
      setNotification({
        type: "error",
        message: "An unexpected error occurred while communicating with backend.",
      });
    } finally {
      setActingBookingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingBooking) return;
    if (!adminRemarks.trim() || adminRemarks.trim().length < 5) {
      setRemarksError("Please provide administrative remarks (minimum 5 characters).");
      return;
    }

    const bookingId = rejectingBooking.bookingId || rejectingBooking.id;
    setActingBookingId(bookingId);
    setNotification(null);

    try {
      const res = await rejectBookingCancellation(
        currentUser?.uid || "admin",
        bookingId,
        adminRemarks.trim()
      );
      if (res.success) {
        setNotification({
          type: "success",
          message: `Booking #${bookingId} cancellation rejected. Booking restored to confirmed state.`,
        });
        setRejectingBooking(null);
        setAdminRemarks("");
        setRemarksError("");
        if (onRefresh) onRefresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to reject cancellation request.",
        });
      }
    } catch (err) {
      console.error("Reject cancellation failed:", err);
      setNotification({
        type: "error",
        message: "An unexpected error occurred while communicating with backend.",
      });
    } finally {
      setActingBookingId(null);
    }
  };

  return (
    <div className="pb-24">
      {/* Header */}
      <section className="bg-white border-b border-[#E0E0E0] px-4 py-4 md:px-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-display text-[#2C2C2C]">
              Cancellation Requests
            </h2>
            <p className="text-xs text-[#808080]">
              Review and approve customer cancellation requests stored in Firestore
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
            {pendingCancellations.length} Pending
          </span>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 py-4 md:px-6 space-y-4">
        {/* Alerts */}
        {notification && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
              notification.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            <span>{notification.message}</span>
            <button
              onClick={() => setNotification(null)}
              className="text-xs font-bold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Requests List */}
        {pendingCancellations.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#E0E0E0] p-6">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-3">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm text-[#2C2C2C]">No Pending Requests</h3>
            <p className="text-xs text-[#808080] mt-1">
              All customer cancellation requests have been processed.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingCancellations.map((booking) => {
              const bookingCode = booking.bookingId || booking.id;
              const reason =
                booking.cancellation?.reason ||
                booking.cancellationReason ||
                booking.reason ||
                "Change in travel plans";
              const requestedAt =
                booking.cancellation?.requestedAt || booking.updatedAt;
              const fare = Number(booking.totalFare || booking.fare || 0);
              const dest =
                booking.destination ||
                (Array.isArray(booking.majorDestinations)
                  ? booking.majorDestinations[0]
                  : "Outstation Trip");
              const isActing = actingBookingId === bookingCode;

              return (
                <div
                  key={bookingCode}
                  className="bg-white border border-[#E0E0E0] rounded-2xl p-4 sm:p-5 shadow-2xs hover:border-[#E87B2C]/40 transition-all space-y-3.5"
                >
                  {/* Top Bar */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#F0F0F0]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#808080]">#{bookingCode}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Awaiting Review
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-[#2C2C2C] mt-1">
                        {booking.startLocation || "Bangalore"} → {dest}
                      </h4>
                      <div className="flex items-center gap-3 text-xs text-[#808080] mt-1 flex-wrap">
                        <span>Customer: <strong>{booking.customerName || "Customer"}</strong></span>
                        {booking.customerPhone && <span>Phone: {booking.customerPhone}</span>}
                        {booking.customerEmail && <span>Email: {booking.customerEmail}</span>}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-bold text-[#808080] uppercase block">Booking Amount</span>
                      <span className="text-base font-bold font-mono text-[#E87B2C]">
                        ₹{fare.toLocaleString("en-IN")}
                      </span>
                      <span className="text-[10px] text-[#808080] block">
                        {booking.selectedVehicle?.name || booking.fleetType || "Standard"}
                      </span>
                    </div>
                  </div>

                  {/* Reason Box */}
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block mb-1">
                      Customer's Cancellation Reason
                    </span>
                    <p className="text-xs text-[#2C2C2C] font-medium leading-relaxed">
                      "{reason}"
                    </p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-amber-700">
                      <Clock className="w-3 h-3" />
                      <span>Submitted: {requestedAt ? new Date(requestedAt).toLocaleString("en-IN") : "Recent"}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => setRejectingBooking(booking)}
                      className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Reject Request
                    </button>

                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => setApprovingBooking(booking)}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs hover:shadow-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                    >
                      {isActing ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                      ) : (
                        <CheckCircle className="w-3.5 h-3.5" />
                      )}
                      <span>Approve & Refund</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* APPROVE CONFIRMATION MODAL */}
      {approvingBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl p-6 shadow-xl border border-[#E0E0E0]">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <CheckCircle className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-[#2C2C2C] font-display">
              Approve Cancellation for #{approvingBooking.bookingId || approvingBooking.id}?
            </h3>
            <p className="text-xs text-[#808080] mt-1 mb-4 leading-relaxed">
              This will update the Firestore document status to <strong>cancelled</strong>, execute the automated refund logic via Razorpay (if eligible), and notify the customer.
            </p>

            <div className="p-3 bg-[#F7F4F0] rounded-xl text-xs space-y-1 mb-5">
              <div>Route: <strong>{approvingBooking.startLocation} → {approvingBooking.destination}</strong></div>
              <div>Customer: <strong>{approvingBooking.customerName || "Customer"}</strong></div>
              <div>Fare: <strong>₹{approvingBooking.totalFare || approvingBooking.fare}</strong></div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setApprovingBooking(null)}
                className="px-3.5 py-2 text-xs font-semibold text-[#808080] hover:text-[#2C2C2C]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApprove}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs"
              >
                Confirm Approval
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectingBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl p-6 shadow-xl border border-[#E0E0E0]">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
              <XCircle className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-[#2C2C2C] font-display">
              Reject Cancellation for #{rejectingBooking.bookingId || rejectingBooking.id}
            </h3>
            <p className="text-xs text-[#808080] mt-1 mb-4 leading-relaxed">
              Rejecting restores this booking to <strong>confirmed</strong> status. Please provide administrative remarks explaining why cancellation cannot be honored.
            </p>

            <div className="space-y-1.5 mb-5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#808080] block">
                Admin Remarks (Mandatory)
              </label>
              <textarea
                value={adminRemarks}
                onChange={(e) => {
                  setAdminRemarks(e.target.value);
                  if (remarksError) setRemarksError("");
                }}
                rows={3}
                placeholder="e.g. Trip starts in 2 hours; non-refundable as per policy."
                className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-xs text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
              />
              {remarksError && (
                <p className="text-[11px] font-semibold text-rose-600">{remarksError}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRejectingBooking(null);
                  setAdminRemarks("");
                  setRemarksError("");
                }}
                className="px-3.5 py-2 text-xs font-semibold text-[#808080] hover:text-[#2C2C2C]"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

