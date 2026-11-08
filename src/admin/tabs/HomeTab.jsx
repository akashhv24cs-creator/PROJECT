import { useState } from "react";
import { Plus, Clock, CheckCircle, AlertCircle, TrendingUp, Users, Calendar, ArrowRight } from "lucide-react";
import LogSaleModal from "../modals/LogSaleModal";

export default function HomeTab({ bookings = [], pendingCancellations = [], onNavigateTab }) {
  const [showLogSaleModal, setShowLogSaleModal] = useState(false);

  // 1. Calculate live statistics from actual Firestore bookings
  const totalBookingsCount = bookings.length;
  const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;
  const pendingCount = bookings.filter((b) => b.status === "pending" || b.status === "cancellation_requested").length;
  const cancelledCount = bookings.filter((b) => b.status === "cancelled" || b.isCancelled === true).length;
  
  const totalRevenue = bookings
    .filter((b) => b.status !== "cancelled")
    .reduce((sum, b) => sum + (Number(b.totalFare || b.fare || b.pricing?.finalTotal || 0) || 0), 0);

  // 2. Compute Departures This Week from real bookings
  const now = new Date();
  const nextWeek = new Date();
  nextWeek.setDate(now.getDate() + 7);

  const upcomingDepartures = bookings
    .filter((b) => {
      if (!b.requestedStartDate && !b.travelDate && !b.startDate) return false;
      const tripDate = new Date(b.requestedStartDate || b.travelDate || b.startDate);
      return tripDate >= now && tripDate <= nextWeek && b.status !== "cancelled";
    })
    .slice(0, 5);

  // Fallback to recent confirmed trips if no departures in next 7 days
  const displayDepartures = upcomingDepartures.length > 0 
    ? upcomingDepartures 
    : bookings.filter((b) => b.status === "confirmed").slice(0, 4);

  return (
    <div className="pb-24">
      {/* Operator Header */}
      <section className="bg-white border-b border-[#E0E0E0] px-4 py-4 md:px-6 md:py-5">
        <div className="flex items-center gap-2 max-w-4xl mx-auto">
          <div>
            <h2 className="text-lg font-bold text-[#2C2C2C] font-display">Zenera Trips Operations</h2>
            <p className="text-xs text-[#808080]">Bangalore Hub • Outstation Fleet & Package Operator</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5 px-2.5 py-1 bg-[#E87B2C]/10 rounded-full">
            <CheckCircle className="w-3.5 h-3.5 text-[#E87B2C]" />
            <span className="text-xs font-medium text-[#E87B2C]">Verified Operator</span>
          </div>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Real-time Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-white border border-[#E0E0E0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#808080] block">
              Total Bookings
            </span>
            <span className="text-xl font-bold font-display text-[#2C2C2C] mt-1 block">
              {totalBookingsCount}
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold">
              {confirmedCount} Confirmed
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#E0E0E0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#808080] block">
              Gross Revenue
            </span>
            <span className="text-xl font-bold font-display text-[#E87B2C] mt-1 block">
              ₹{totalRevenue.toLocaleString("en-IN")}
            </span>
            <span className="text-[10px] text-[#808080]">From live bookings</span>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#E0E0E0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#808080] block">
              Pending Action
            </span>
            <span className="text-xl font-bold font-display text-amber-600 mt-1 block">
              {pendingCancellations.length}
            </span>
            <span className="text-[10px] text-amber-600 font-semibold">
              Cancellation requests
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#E0E0E0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#808080] block">
              Cancelled
            </span>
            <span className="text-xl font-bold font-display text-slate-500 mt-1 block">
              {cancelledCount}
            </span>
            <span className="text-[10px] text-slate-400">Total historical</span>
          </div>
        </div>

        {/* Log a Sale CTA - Primary Action */}
        <section className="bg-gradient-to-br from-[#E87B2C] to-[#E87B2C]/85 rounded-2xl p-5 md:p-6 text-white shadow-sm">
          <button
            onClick={() => setShowLogSaleModal(true)}
            className="w-full flex items-center justify-center gap-2 bg-white text-[#E87B2C] py-4 px-6 rounded-xl font-bold text-base sm:text-lg hover:bg-gray-50 transition-colors shadow-md hover:shadow-lg cursor-pointer"
          >
            <Plus className="w-6 h-6" />
            Log a Sale
          </button>
          <p className="text-white/80 text-center text-xs mt-3">
            Record direct bookings received via WhatsApp, phone call, or corporate partners.
          </p>
        </section>

        {/* Needs Attention: Pending Cancellation Requests */}
        {pendingCancellations.length > 0 && (
          <section className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold font-display text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                Needs Attention: {pendingCancellations.length} Pending Cancellation Requests
              </h3>
              <button
                onClick={() => onNavigateTab("cancellations")}
                className="text-xs font-bold text-[#E87B2C] hover:underline flex items-center gap-1 cursor-pointer"
              >
                Review All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {pendingCancellations.slice(0, 3).map((item) => (
                <div
                  key={item.id || item.bookingId}
                  onClick={() => onNavigateTab("cancellations")}
                  className="p-3 bg-white rounded-xl border border-amber-200 shadow-2xs flex items-center justify-between gap-3 cursor-pointer hover:border-[#E87B2C] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#2C2C2C] truncate">
                      #{item.bookingId || item.id} • {item.customerName || "Customer"}
                    </p>
                    <p className="text-[11px] text-[#808080] truncate mt-0.5">
                      Reason: "{item.cancellation?.reason || item.reason || "Change in plans"}"
                    </p>
                  </div>
                  <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                    Review
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* This Week's Departures */}
        <section className="bg-white border border-[#E0E0E0] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold font-display text-[#2C2C2C]">
              Upcoming Outstation Departures
            </h3>
            <button
              onClick={() => onNavigateTab("bookings")}
              className="text-xs font-semibold text-[#808080] hover:text-[#E87B2C] transition-colors cursor-pointer"
            >
              View All ({bookings.length})
            </button>
          </div>

          {displayDepartures.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#808080]">
              No upcoming departures scheduled. Log a sale or view all bookings.
            </div>
          ) : (
            <div className="space-y-3">
              {displayDepartures.map((departure) => {
                const bookingCode = departure.bookingId || departure.id;
                const dest = departure.destination || departure.majorDestinations?.[0] || "Outstation Trip";
                const dateStr = departure.requestedStartDate || departure.travelDate || departure.createdAt;
                const vehicle = departure.selectedVehicle?.name || departure.fleetType || "Standard Vehicle";
                const fare = Number(departure.totalFare || departure.fare || 0);

                return (
                  <div
                    key={bookingCode}
                    className="p-3.5 rounded-xl border border-[#E0E0E0] hover:border-[#E87B2C]/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0">
                        <h4 className="font-semibold text-sm text-[#2C2C2C] truncate">
                          {departure.startLocation || "Bangalore"} → {dest}
                        </h4>
                        <div className="flex items-center gap-2 mt-1 text-xs text-[#808080]">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{dateStr ? new Date(dateStr).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) : "Upcoming"}</span>
                          <span>•</span>
                          <span>{departure.customerName || "Customer"}</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#E87B2C] shrink-0 font-mono">
                        ₹{fare.toLocaleString("en-IN")}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F0F0F0] text-xs">
                      <span className="text-[#808080]">{vehicle}</span>
                      <span
                        className={`font-semibold px-2 py-0.5 rounded-full text-[10px] ${
                          departure.status === "confirmed"
                            ? "bg-emerald-50 text-emerald-700"
                            : departure.status === "cancellation_requested"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {departure.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Log Sale Modal */}
      <LogSaleModal isOpen={showLogSaleModal} onClose={() => setShowLogSaleModal(false)} />
    </div>
  );
}

