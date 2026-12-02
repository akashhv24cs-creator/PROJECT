import { useState, useMemo } from "react";
import {
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
  ShieldCheck,
  MapPin,
  Calendar,
  AlertTriangle,
  User,
  Phone,
  Mail,
  X,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  approveBookingCancellation,
  rejectBookingCancellation,
} from "../../services/booking.service";
import {
  formatINR,
  formatDisplayDate,
  calculateRefundPolicyEstimate,
} from "../services/adminData.service";

export default function CancellationsTab({
  bookings = [],
  currentUser,
  onRefresh,
  onSelectBooking,
}) {
  const [activeSubTab, setActiveSubTab] = useState("pending"); // "pending", "approved", "rejected", "processing"
  const [search, setSearch] = useState("");
  const [actionInProgress, setActionInProgress] = useState(null);
  const [notification, setNotification] = useState(null);

  // Modal States
  const [approvingBooking, setApprovingBooking] = useState(null);
  const [rejectingBooking, setRejectingBooking] = useState(null);
  const [adminRemarks, setAdminRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");

  // Categorize bookings cleanly into 3 distinct logical sections
  const pendingRequests = useMemo(() => {
    return bookings.filter(
      (b) =>
        b.cancellation?.status === "pending" ||
        (b.status === "cancellation_requested" && b.cancellation?.status !== "approved" && b.cancellation?.status !== "rejected")
    );
  }, [bookings]);

  const approvedCancellations = useMemo(() => {
    return bookings.filter(
      (b) => b.cancellation?.status === "approved"
    );
  }, [bookings]);

  const rejectedCancellations = useMemo(() => {
    return bookings.filter(
      (b) => b.cancellation?.status === "rejected"
    );
  }, [bookings]);

  const processingCancellations = useMemo(() => {
    return bookings.filter(
      (b) =>
        b.status === "cancellation_processing" ||
        b.bookingStatus === "cancellation_processing" ||
        b.cancellation?.status === "processing"
    );
  }, [bookings]);

  // Current list based on active sub-tab
  const currentList = useMemo(() => {
    let list = [];
    if (activeSubTab === "pending") list = pendingRequests;
    else if (activeSubTab === "approved") list = approvedCancellations;
    else if (activeSubTab === "rejected") list = rejectedCancellations;
    else if (activeSubTab === "processing") list = processingCancellations;

    if (!search.trim()) return list;
    const q = search.toLowerCase().trim();
    return list.filter((b) => {
      const code = (b.bookingId || b.id || "").toLowerCase();
      const name = (b.customerName || "").toLowerCase();
      const phone = (b.customerPhone || "").toLowerCase();
      const dest = (b.destination || "").toLowerCase();
      const reason = (b.cancellation?.reason || "").toLowerCase();
      const remarks = (b.cancellation?.adminRemarks || "").toLowerCase();
      const vehicle = (b.selectedVehicle?.name || "").toLowerCase();
      return (
        code.includes(q) ||
        name.includes(q) ||
        phone.includes(q) ||
        dest.includes(q) ||
        reason.includes(q) ||
        remarks.includes(q) ||
        vehicle.includes(q)
      );
    });
  }, [activeSubTab, pendingRequests, approvedCancellations, rejectedCancellations, search]);

  // Handle Approve
  const handleConfirmApprove = async () => {
    if (!approvingBooking || actionInProgress) return;
    const bookingCode = approvingBooking.id || approvingBooking.bookingId;
    setActionInProgress(bookingCode);
    setNotification(null);

    try {
      const res = await approveBookingCancellation(
        currentUser?.uid || "admin",
        bookingCode
      );

      if (res && res.success) {
        setNotification({
          type: "success",
          message: `Booking #${bookingCode} cancellation approved. Refund of ₹${res.refundAmount || 0} recorded (Status: ${res.refundStatus || "Processing"}).`,
        });
        setApprovingBooking(null);
        if (onRefresh) onRefresh();
      } else {
        setNotification({
          type: "error",
          message: res?.error || "Failed to approve cancellation request.",
        });
      }
    } catch (err) {
      console.error("Approve cancellation error:", err);
      setNotification({
        type: "error",
        message: err.message || "An unexpected error occurred while processing approval.",
      });
    } finally {
      setActionInProgress(null);
    }
  };

  // Handle Reject
  const handleConfirmReject = async () => {
    if (!rejectingBooking || actionInProgress) return;
    if (!adminRemarks.trim() || adminRemarks.trim().length < 5) {
      setRemarksError("Please provide an administrative reason (minimum 5 characters).");
      return;
    }

    const bookingCode = rejectingBooking.id || rejectingBooking.bookingId;
    setActionInProgress(bookingCode);
    setNotification(null);

    try {
      const res = await rejectBookingCancellation(
        currentUser?.uid || "admin",
        bookingCode,
        adminRemarks.trim()
      );

      if (res && res.success) {
        setNotification({
          type: "success",
          message: `Booking #${bookingCode} cancellation rejected. Booking restored to ${res.status || "confirmed"} status.`,
        });
        setRejectingBooking(null);
        setAdminRemarks("");
        setRemarksError("");
        if (onRefresh) onRefresh();
      } else {
        setNotification({
          type: "error",
          message: res?.error || "Failed to reject cancellation request.",
        });
      }
    } catch (err) {
      console.error("Reject cancellation error:", err);
      setNotification({
        type: "error",
        message: err.message || "An unexpected error occurred while rejecting cancellation.",
      });
    } finally {
      setActionInProgress(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Cancellation & Refund Governance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Admin review queue with automated Razorpay refund bracket policy
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync Live Queue</span>
          </button>
        </div>
      </div>

      {/* Alert Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-xs ${
            notification.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-bold hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Tab Navigation Bar & Search */}
      <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto text-xs font-semibold">
          <button
            onClick={() => setActiveSubTab("pending")}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === "pending"
                ? "bg-[#E87B2C] text-white shadow-xs font-bold"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <span>Pending Review</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeSubTab === "pending"
                  ? "bg-white text-[#E87B2C]"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {pendingRequests.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab("approved")}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === "approved"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <span>Approved ({approvedCancellations.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab("rejected")}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === "rejected"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <span>Rejected ({rejectedCancellations.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab("processing")}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === "processing"
                ? "bg-amber-600 text-white shadow-xs font-bold"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <span>Processing / Stuck</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeSubTab === "processing"
                  ? "bg-white text-amber-700"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {processingCancellations.length}
            </span>
          </button>
        </div>

        {/* Search filter */}
        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cancellations..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
          />
        </div>
      </div>

      {/* Main Content Area */}
      {currentList.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="font-bold text-sm text-slate-800 dark:text-white">
            Queue Clear
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {activeSubTab === "pending"
              ? "All customer booking cancellation requests have been reviewed."
              : `No ${activeSubTab} cancellations found.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {currentList.map((booking) => {
            const bookingCode = booking.bookingId || booking.id;
            const isActing = actionInProgress === bookingCode;
            const refundEstimate = calculateRefundPolicyEstimate(booking);

            return (
              <div
                key={bookingCode}
                className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs hover:border-[#E87B2C]/50 transition-all space-y-4"
              >
                {/* Header row: ID, Customer & Fare */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        #{bookingCode}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          activeSubTab === "pending"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            : activeSubTab === "approved"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                        }`}
                      >
                        {activeSubTab === "pending" ? "Awaiting Review" : activeSubTab === "approved" ? "Approved" : "Rejected"}
                      </span>
                      {activeSubTab === "rejected" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Restored Status: <strong className="capitalize">{booking.status}</strong>
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                      {booking.pickupLocation} → {booking.destination}
                    </h4>

                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 flex-wrap">
                      <span>Customer: <strong className="text-slate-800 dark:text-slate-200">{booking.customerName}</strong></span>
                      {booking.customerPhone !== "Not provided" && (
                        <span>Phone: <strong className="text-slate-800 dark:text-slate-200">{booking.customerPhone}</strong></span>
                      )}
                      <span>Vehicle: <strong className="text-slate-800 dark:text-slate-200">{booking.selectedVehicle?.name || "Standard Fleet"} ({booking.selectedVehicle?.type || "Sedan"})</strong></span>
                      <span>Departure: {formatDisplayDate(booking.travelDate)} ({booking.travelTime})</span>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">
                      Total Fare
                    </span>
                    <span className="text-base font-bold font-mono text-[#E87B2C]">
                      {formatINR(booking.totalFare)}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium block">
                      Advance Paid: {formatINR(refundEstimate ? refundEstimate.collectedAmount : booking.advanceAmount)}
                    </span>
                  </div>
                </div>

                {/* Reason Box */}
                <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400 block mb-1">
                    Customer's Stated Cancellation Reason
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 font-medium italic">
                    "{booking.cancellation?.reason || booking.cancellationReason || "Change in travel schedule"}"
                  </p>
                  {(booking.cancellation?.details || booking.cancellationDescription) && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Additional Explanation: {booking.cancellation?.details || booking.cancellationDescription}
                    </p>
                  )}
                  <div className="flex items-center gap-3 text-[10px] text-amber-700 dark:text-amber-400 mt-2 font-medium flex-wrap">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Request Date: {formatDisplayDate(booking.cancellation?.requestedAt || booking.cancellationRequestedAt, true)}</span>
                    </div>
                    {(booking.cancellation?.requestedBy || booking.userId) && (
                      <span>Requested by UID: {booking.cancellation?.requestedBy || booking.userId}</span>
                    )}
                  </div>
                </div>

                {/* Policy Calculation Grid for Pending */}
                {activeSubTab === "pending" && refundEstimate && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">
                        Policy Bracket
                      </span>
                      <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {refundEstimate.bracketTitle}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        ({refundEstimate.hoursRemaining > 0 ? `${refundEstimate.hoursRemaining}h before departure` : "Past departure"})
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">
                        Amount Paid
                      </span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 font-mono mt-0.5">
                        {formatINR(refundEstimate.collectedAmount)}
                      </p>
                      <p className="text-[10px] text-slate-400">Method: {booking.paymentMethod || "Razorpay"}</p>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">
                        Policy Deduction
                      </span>
                      <p className="font-bold text-rose-600 font-mono mt-0.5">
                        - {formatINR(refundEstimate.deductionAmount)}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate" title={refundEstimate.deductionRule}>
                        {refundEstimate.deductionRule}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">
                        Calculated Refund
                      </span>
                      <p className="font-extrabold text-emerald-600 dark:text-emerald-400 font-mono text-base mt-0.5">
                        {formatINR(refundEstimate.eligibleRefund)}
                      </p>
                      <p className="text-[10px] text-slate-400">Via original payment method</p>
                    </div>
                  </div>
                )}

                {/* Approved Cancellation Audit View */}
                {activeSubTab === "approved" && booking.cancellation && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60 text-xs space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100 dark:border-emerald-900/60 pb-2">
                      <div className="space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-emerald-800 dark:text-emerald-400 block">
                          Approval Record
                        </span>
                        <p className="text-slate-700 dark:text-slate-300">
                          Approval Date: <strong>{formatDisplayDate(booking.cancellation.reviewedAt, true)}</strong>
                        </p>
                        <p className="text-slate-500">
                          Approved by Admin: <strong>{booking.cancellation.reviewedBy || "Authorized Administrator"}</strong>
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase font-bold text-emerald-800 dark:text-emerald-400 block">
                          Refund Settlement
                        </span>
                        <p className="font-bold font-mono text-base text-emerald-600 dark:text-emerald-400">
                          {formatINR(booking.cancellation.refundAmount ?? booking.refundAmount ?? 0)}
                        </p>
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 inline-block mt-0.5">
                          Status: {booking.cancellation.refundStatus || booking.refundStatus || "completed"}
                        </span>
                      </div>
                    </div>

                    {booking.cancellation.adminRemarks && (
                      <p className="text-slate-700 dark:text-slate-300 text-xs italic">
                        Admin Remarks: "{booking.cancellation.adminRemarks}"
                      </p>
                    )}
                  </div>
                )}

                {/* Rejected Cancellation Audit View */}
                {activeSubTab === "rejected" && booking.cancellation && (
                  <div className="p-3.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/60 text-xs space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-100 dark:border-rose-900/60 pb-2">
                      <div className="space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-rose-800 dark:text-rose-400 block">
                          Rejection Record
                        </span>
                        <p className="text-slate-700 dark:text-slate-300">
                          Rejection Date: <strong>{formatDisplayDate(booking.cancellation.reviewedAt, true)}</strong>
                        </p>
                        <p className="text-slate-500">
                          Rejected by Admin: <strong>{booking.cancellation.reviewedBy || "Authorized Administrator"}</strong>
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">
                          Restored Status
                        </span>
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-200 capitalize">
                          {booking.status}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1">
                      <span className="text-[10px] uppercase font-bold text-rose-800 dark:text-rose-400 block mb-0.5">
                        Administrative Explanation *
                      </span>
                      <p className="text-slate-800 dark:text-slate-200 font-medium">
                        "{booking.cancellation.adminRemarks || "Request rejected per operational cancellation policy."}"
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Buttons for Pending Requests */}
                {activeSubTab === "pending" && (
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => setRejectingBooking(booking)}
                      className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Reject Request
                    </button>

                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => setApprovingBooking(booking)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs hover:shadow-sm transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      {isActing ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>Approve & Refund {refundEstimate ? `(${formatINR(refundEstimate.eligibleRefund)})` : ""}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* APPROVE CONFIRMATION MODAL */}
      {approvingBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white dark:bg-[#0F172A] rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-5 h-5" />
            </div>

            <h3 className="font-bold text-base text-slate-900 dark:text-white font-display">
              Confirm Cancellation Approval
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-relaxed">
              This will authoritatively cancel booking <strong>#{approvingBooking.bookingId || approvingBooking.id}</strong> in Firestore, execute the Razorpay refund, and record an immutable audit log.
            </p>

            {/* Calculations preview in modal */}
            {(() => {
              const est = calculateRefundPolicyEstimate(approvingBooking);
              return est ? (
                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl text-xs space-y-2 mb-5 border border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Booking Fare:</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{formatINR(est.totalFare)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount Paid (Advance):</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{formatINR(est.collectedAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Applicable Policy Bracket:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{est.bracketTitle}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>Cancellation Deduction ({est.deductionRule}):</span>
                    <span className="font-mono font-bold">- {formatINR(est.deductionAmount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-bold pt-2 border-t border-slate-200 dark:border-slate-700 text-sm">
                    <span>Calculated Refund to Customer:</span>
                    <span className="font-mono text-base font-extrabold">{formatINR(est.eligibleRefund)}</span>
                  </div>
                </div>
              ) : null;
            })()}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setApprovingBooking(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApprove}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                {(() => {
                  const est = calculateRefundPolicyEstimate(approvingBooking);
                  return est ? `Confirm Approval & Execute Refund (${formatINR(est.eligibleRefund)})` : "Confirm Approval & Execute Refund";
                })()}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL WITH MANDATORY REMARKS */}
      {rejectingBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white dark:bg-[#0F172A] rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mb-3">
              <XCircle className="w-5 h-5" />
            </div>

            <h3 className="font-bold text-base text-slate-900 dark:text-white font-display">
              Reject Cancellation Request
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-relaxed">
              Booking <strong>#{rejectingBooking.bookingId || rejectingBooking.id}</strong> will be restored to confirmed status. Administrative remarks are mandatory for audit logging.
            </p>

            {remarksError && (
              <p className="text-xs text-rose-600 font-semibold mb-2">{remarksError}</p>
            )}

            <div className="mb-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Administrative Remarks * (min 5 chars)
              </label>
              <textarea
                rows={3}
                required
                value={adminRemarks}
                onChange={(e) => {
                  setAdminRemarks(e.target.value);
                  setRemarksError("");
                }}
                placeholder="e.g. Trip is scheduled to depart within 1 hour; driver is already dispatched to pickup location."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRejectingBooking(null);
                  setAdminRemarks("");
                  setRemarksError("");
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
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
