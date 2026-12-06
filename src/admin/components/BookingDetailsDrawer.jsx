import {
  X,
  MapPin,
  Calendar,
  Clock,
  Users,
  Car,
  CreditCard,
  User,
  Phone,
  Mail,
  ShieldCheck,
  AlertCircle,
  CheckCircle,
  FileText,
  IndianRupee,
  Share2,
  Route,
} from "lucide-react";
import { formatINR, formatDisplayDate } from "../services/adminData.service";

export default function BookingDetailsDrawer({ booking, isOpen, onClose }) {
  if (!isOpen || !booking) return null;

  const isCancelled = booking.status === "cancelled" || booking.cancellation?.status === "approved";
  const isPendingCancellation = booking.cancellation?.status === "pending" || booking.status === "cancellation_requested";

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
      />

      {/* Slide-over panel */}
      <div className="relative w-full max-w-xl bg-white dark:bg-[#0F172A] shadow-2xl border-l border-slate-200 dark:border-slate-800 h-full flex flex-col z-10 animate-in slide-in-from-right duration-200 text-slate-800 dark:text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/60 dark:bg-slate-900/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                Reservation Dossier
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  booking.status === "confirmed"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400"
                    : isCancelled
                    ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400"
                    : isPendingCancellation
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {booking.status}
              </span>
            </div>
            <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white mt-0.5">
              #{booking.bookingId || booking.id}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Cancellation Notice Banner if applicable */}
          {isPendingCancellation && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-xs">
              <div className="flex items-center gap-2 font-bold mb-1">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Pending Cancellation Request</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">
                Reason: "{booking.cancellation?.reason || "Change of travel plans"}"
              </p>
              {booking.cancellation?.requestedAt && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
                  Requested: {formatDisplayDate(booking.cancellation.requestedAt, true)}
                </p>
              )}
            </div>
          )}

          {isCancelled && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-300 text-xs">
              <div className="flex items-center gap-2 font-bold mb-1">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Booking Cancelled</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">
                Reason: "{booking.cancellation?.reason || "Not specified"}"
              </p>
              {booking.cancellation?.adminRemarks && (
                <p className="mt-1 text-[11px] text-rose-800 dark:text-rose-300 font-medium">
                  Admin Remarks: {booking.cancellation.adminRemarks}
                </p>
              )}
              {booking.cancellation?.refundAmount > 0 && (
                <p className="mt-1 text-emerald-700 dark:text-emerald-400 font-bold">
                  Refund Processed: {formatINR(booking.cancellation.refundAmount)} (Status: {booking.cancellation.refundStatus})
                </p>
              )}
            </div>
          )}

          {/* Section 1: Customer Profile */}
          <div className="bg-slate-50 dark:bg-slate-900/40 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#E87B2C]" /> Primary Traveler Details
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-400 text-[10px]">Customer Name</p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {booking.customerName}
                </p>
              </div>

              <div>
                <p className="text-slate-400 text-[10px]">Channel / Source</p>
                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E87B2C]/10 text-[#E87B2C] mt-0.5">
                  {booking.bookingSource}
                </span>
              </div>

              <div>
                <p className="text-slate-400 text-[10px]">Phone Number</p>
                <p className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                  {booking.customerPhone}
                </p>
              </div>

              <div>
                <p className="text-slate-400 text-[10px]">Email Address</p>
                <p className="text-slate-800 dark:text-slate-200 truncate mt-0.5">
                  {booking.customerEmail}
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Journey & Itinerary */}
          <div className="bg-white dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#E87B2C]" /> Journey & Route Specification
            </span>

            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                <div>
                  <p className="text-[10px] text-slate-400">Pickup Origin</p>
                  <p className="font-bold text-xs text-slate-900 dark:text-white">
                    {booking.pickupLocation}
                  </p>
                </div>
              </div>

              <div className="ml-1 pl-3 border-l-2 border-dashed border-slate-300 dark:border-slate-700 py-1 space-y-1">
                {booking.detailedDestinations?.length > 0 ? (
                  booking.detailedDestinations.map((stop, idx) => (
                    <div key={idx} className="text-[11px] text-slate-600 dark:text-slate-300">
                      Via: {stop}
                    </div>
                  ))
                ) : (
                  <div className="text-[11px] text-slate-400">Direct Express Route</div>
                )}
              </div>

              <div className="flex items-start gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-[#E87B2C] mt-1 shrink-0" />
                <div>
                  <p className="text-[10px] text-slate-400">Final Destination</p>
                  <p className="font-bold text-xs text-slate-900 dark:text-white">
                    {booking.destination}
                  </p>
                </div>
              </div>
            </div>

            {/* Road Driving Distance */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-orange/5 dark:bg-orange/10 border border-orange/20 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium flex items-center gap-1.5">
                <Route className="w-3.5 h-3.5 text-[#E87B2C]" /> Calculated Road Distance:
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {booking.actualDistanceKm || booking.routeDistanceKm || booking.distanceKm
                  ? `${booking.actualDistanceKm || booking.routeDistanceKm || booking.distanceKm} km`
                  : "Verified Route Package"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <p className="text-slate-400 text-[10px]">Travel Date</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                  {formatDisplayDate(booking.travelDate)}
                </p>
              </div>

              <div>
                <p className="text-slate-400 text-[10px]">Departure Time</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                  {booking.travelTime}
                </p>
              </div>

              <div>
                <p className="text-slate-400 text-[10px]">Passengers</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                  {booking.passengers} {booking.passengers === 1 ? "seat" : "seats"}
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Fleet Specification */}
          <div className="bg-slate-50 dark:bg-slate-900/40 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
              <Car className="w-3.5 h-3.5 text-[#E87B2C]" /> Vehicle Assignment
            </span>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  {booking.selectedVehicle?.name || "Standard Vehicle"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Class: {booking.selectedVehicle?.type} • Category: {booking.selectedVehicle?.category}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                Outstation Fleet
              </span>
            </div>
          </div>

          {/* Section 4: Financial Ledger & Razorpay References */}
          <div className="bg-white dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#E87B2C]" /> Financial Ledger & Gateway Records
            </span>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Total Authorized Fare</span>
                <span className="font-bold font-mono text-slate-900 dark:text-white">
                  {formatINR(booking.totalFare)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Selected advance ({booking.advancePercent}%)</span>
                <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {formatINR(booking.advanceAmount)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Amount collected</span>
                <span className="font-bold font-mono">
                  {booking.amountPaid == null ? "Unverified" : formatINR(booking.amountPaid)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Outstanding fare</span>
                <span className="font-bold font-mono text-amber-600 dark:text-amber-400">
                  {formatINR(booking.balanceDue)}
                </span>
              </div>

              <div className="flex justify-between py-1">
                <span className="text-slate-500">Payment Status</span>
                <span className="font-semibold capitalize text-slate-800 dark:text-slate-200">
                  {booking.paymentStatus}
                </span>
              </div>
            </div>

            {/* Gateway References */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-1 text-[11px] font-mono">
              <p className="text-slate-400 uppercase text-[9px] font-bold">Audit Reference Keys</p>
              <p className="text-slate-600 dark:text-slate-300 truncate">
                Payment ID: {booking.paymentId || "Direct Settlement / N/A"}
              </p>
              {booking.razorpayOrderId && (
                <p className="text-slate-600 dark:text-slate-300 truncate">
                  Order ID: {booking.razorpayOrderId}
                </p>
              )}
              <p className="text-slate-400 text-[10px]">
                Created: {formatDisplayDate(booking.createdAt, true)}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-400 font-mono">
            Status: {booking.status}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-900 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  );
}

