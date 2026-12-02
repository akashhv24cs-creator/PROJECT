import { useState } from "react";
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Users,
  Car,
  MapPin,
  ArrowRight,
  Plus,
  ShieldCheck,
  CreditCard,
  IndianRupee,
  RefreshCw,
} from "lucide-react";
import { formatINR, formatDisplayDate } from "../services/adminData.service";

export default function HomeTab({
  bookings = [],
  payments = [],
  statistics = {},
  onNavigateTab,
  onOpenLogSale,
  onSelectBooking,
}) {
  const {
    totalBookings = 0,
    confirmedCount = 0,
    pendingCount = 0,
    completedCount = 0,
    cancelledCount = 0,
    pendingCancellationsCount = 0,
    totalRevenue = 0,
    grossCollected = 0,
    totalRefunds = 0,
    packageBookingsCount = 0,
    fleetBookingsCount = 0,
    packageRevenue = 0,
    fleetRevenue = 0,
    upcomingTrips = [],
    popularDestinations = [],
    fleetUtilization = [],
    monthlyTrends = [],
    cancellationRate = 0,
  } = statistics;

  const pendingCancellations = bookings.filter(
    (b) => b.cancellation?.status === "pending" || b.status === "cancellation_requested"
  );

  const recentBookings = [...bookings]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);

  const currentDateFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner: Welcome & Operational Status */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-[#1E293B] rounded-2xl p-6 text-white shadow-lg border border-slate-700/60 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#E87B2C]/20 border border-[#E87B2C]/40 text-[#E87B2C]">
                Bangalore Hub Operations
              </span>
              <span className="text-xs text-slate-400">• {currentDateFormatted}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-white">
              Operations Control Center
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              Real-time synchronization with Firestore fleet reservations, driver dispatches, and Razorpay ledger.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenLogSale}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E87B2C] hover:bg-[#d96f21] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Log Direct Sale</span>
            </button>
            <button
              onClick={() => onNavigateTab("bookings")}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-xs border border-white/10 transition-colors cursor-pointer"
            >
              Manage Fleet
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid (Zero fabrication - computed from actual Firestore records) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Card 1: Total Bookings */}
        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Bookings</span>
            <Users className="w-4 h-4 text-[#E87B2C]" />
          </div>
          <div className="text-2xl font-bold font-display text-slate-900 dark:text-white">
            {totalBookings}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{confirmedCount} confirmed</span>
          </div>
        </div>

        {/* Card 2: Net Verified Revenue */}
        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider">Net Revenue</span>
            <CreditCard className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {formatINR(totalRevenue)}
          </div>
          <div className="text-[10px] text-slate-400 mt-2 truncate">
            {totalRefunds > 0 ? `₹${totalRefunds} refunded` : "Zero payment disputes"}
          </div>
        </div>

        {/* Card 3: Confirmed Trips */}
        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider">Confirmed Trips</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-display text-slate-900 dark:text-white">
            {confirmedCount}
          </div>
          <div className="text-[10px] text-slate-400 mt-2">
            {upcomingTrips.length} upcoming this week
          </div>
        </div>

        {/* Card 4: Pending Bookings */}
        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider">Pending Bookings</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-display text-slate-900 dark:text-white">
            {pendingCount}
          </div>
          <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-2 font-medium">
            Awaiting customer payment
          </div>
        </div>

        {/* Card 5: Cancellation Requests */}
        <div
          onClick={() => onNavigateTab("cancellations")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            pendingCancellationsCount > 0
              ? "bg-amber-50/80 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 hover:border-amber-400"
              : "bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Cancellation Req
            </span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-display text-amber-600 dark:text-amber-400">
            {pendingCancellationsCount}
          </div>
          <div className="text-[10px] text-amber-700 dark:text-amber-400 mt-2 font-semibold flex items-center justify-between">
            <span>Needs Review</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </div>
      </div>

      {/* Secondary Breakdown Row: Package vs Fleet Bookings & Cancelled */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div
          onClick={() => onNavigateTab("packages")}
          className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-[#E87B2C]/50 transition-colors cursor-pointer flex items-center justify-between"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Package Bookings
            </span>
            <div className="text-xl font-bold font-display text-slate-900 dark:text-white mt-0.5">
              {packageBookingsCount}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
              {formatINR(packageRevenue)} verified revenue
            </div>
          </div>
          <MapPin className="w-5 h-5 text-[#E87B2C]" />
        </div>

        <div
          onClick={() => onNavigateTab("fleet")}
          className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-[#E87B2C]/50 transition-colors cursor-pointer flex items-center justify-between"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Fleet Bookings
            </span>
            <div className="text-xl font-bold font-display text-slate-900 dark:text-white mt-0.5">
              {fleetBookingsCount}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
              {formatINR(fleetRevenue)} verified revenue
            </div>
          </div>
          <Car className="w-5 h-5 text-[#E87B2C]" />
        </div>

        <div
          onClick={() => onNavigateTab("cancellations")}
          className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-rose-300 transition-colors cursor-pointer flex items-center justify-between"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Cancelled Bookings
            </span>
            <div className="text-xl font-bold font-display text-rose-600 dark:text-rose-400 mt-0.5">
              {cancelledCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cancellationRate}% cancellation rate
            </div>
          </div>
          <AlertCircle className="w-5 h-5 text-rose-500" />
        </div>
      </div>

      {/* Needs Attention Alert Banner (if pending cancellations exist) */}
      {pendingCancellations.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 dark:border-amber-800/80 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
              <h3 className="text-sm font-bold text-amber-950 dark:text-amber-300 font-display">
                Needs Attention: {pendingCancellations.length} Pending Cancellation Requests
              </h3>
            </div>
            <button
              onClick={() => onNavigateTab("cancellations")}
              className="text-xs font-bold text-[#E87B2C] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Review All Requests <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingCancellations.slice(0, 3).map((item) => (
              <div
                key={item.id || item.bookingId}
                onClick={() => onNavigateTab("cancellations")}
                className="p-3.5 bg-white dark:bg-[#0F172A] rounded-xl border border-amber-200 dark:border-amber-800/60 shadow-2xs hover:border-[#E87B2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                  <span>#{item.bookingId || item.id}</span>
                  <span className="text-[#E87B2C] font-mono">{formatINR(item.totalFare)}</span>
                </div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1 truncate">
                  {item.customerName} • {item.destination}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate italic">
                  "{item.cancellation?.reason || "Change in plans"}"
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grid: Charts & Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: 6-Month Booking & Revenue Trends Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
                6-Month Booking & Revenue Trajectory
              </h3>
              <p className="text-[11px] text-slate-400">
                Aggregated from verified Firestore booking dates & payment receipts
              </p>
            </div>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Verified Data
            </span>
          </div>

          {/* SVG Bar Chart Visualization */}
          <div className="pt-4">
            <div className="h-48 flex items-end justify-between gap-2 sm:gap-4 px-2">
              {monthlyTrends.map((trend, i) => {
                const maxCount = Math.max(...monthlyTrends.map((t) => t.bookingsCount), 1);
                const heightPercent = Math.max(12, Math.round((trend.bookingsCount / maxCount) * 100));

                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                    <div className="text-[10px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                      {trend.bookingsCount} trips
                    </div>
                    <div className="w-full max-w-[48px] bg-slate-100 dark:bg-slate-800/80 rounded-xl relative flex items-end overflow-hidden h-36">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full bg-gradient-to-t from-[#E87B2C] to-[#F59E0B] rounded-xl transition-all duration-500 group-hover:brightness-110"
                      />
                    </div>
                    <div className="text-center">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                        {trend.label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 hidden sm:block">
                        {trend.revenue > 0 ? `₹${(trend.revenue / 1000).toFixed(0)}k` : "₹0"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Col: Booking Status Breakdown */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
              Booking Status Distribution
            </h3>
            <p className="text-[11px] text-slate-400">Total operational fleet status breakdown</p>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Confirmed
                </span>
                <span className="font-mono">{confirmedCount} ({totalBookings > 0 ? Math.round((confirmedCount / totalBookings) * 100) : 0}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${totalBookings > 0 ? (confirmedCount / totalBookings) * 100 : 0}%` }}
                  className="h-full bg-emerald-500 rounded-full"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> Pending Payment
                </span>
                <span className="font-mono">{pendingCount} ({totalBookings > 0 ? Math.round((pendingCount / totalBookings) * 100) : 0}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${totalBookings > 0 ? (pendingCount / totalBookings) * 100 : 0}%` }}
                  className="h-full bg-amber-500 rounded-full"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500" /> Completed
                </span>
                <span className="font-mono">{completedCount} ({totalBookings > 0 ? Math.round((completedCount / totalBookings) * 100) : 0}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${totalBookings > 0 ? (completedCount / totalBookings) * 100 : 0}%` }}
                  className="h-full bg-blue-500 rounded-full"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400" /> Cancelled
                </span>
                <span className="font-mono">{cancelledCount} ({cancellationRate}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${totalBookings > 0 ? (cancelledCount / totalBookings) * 100 : 0}%` }}
                  className="h-full bg-slate-400 rounded-full"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex justify-between">
            <span>Historical Cancellation Rate:</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">{cancellationRate}%</span>
          </div>
        </div>
      </div>

      {/* Two Column Grid: Upcoming Departures & Recent Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Departures This Week */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
                Upcoming Departures (Next 7 Days)
              </h3>
              <p className="text-[11px] text-slate-400">Scheduled outstation trips with verified drivers</p>
            </div>
            <button
              onClick={() => onNavigateTab("calendar")}
              className="text-xs font-semibold text-[#E87B2C] hover:underline cursor-pointer"
            >
              View Calendar
            </button>
          </div>

          {upcomingTrips.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No outstation trips departing in the next 7 days.
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingTrips.slice(0, 4).map((trip) => (
                <div
                  key={trip.id || trip.bookingId}
                  onClick={() => onSelectBooking && onSelectBooking(trip)}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#E87B2C] dark:hover:border-[#E87B2C] transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {trip.pickupLocation} → {trip.destination}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        #{trip.bookingId || trip.id}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                      <Calendar className="w-3 h-3 text-[#E87B2C]" />
                      <span>{formatDisplayDate(trip.travelDate)}</span>
                      <span>•</span>
                      <span>{trip.customerName}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-bold font-mono text-xs text-slate-900 dark:text-white block">
                      {formatINR(trip.totalFare)}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {trip.selectedVehicle?.name}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Bookings Activity */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
                Recent Bookings Activity
              </h3>
              <p className="text-[11px] text-slate-400">Latest reservation logs from Firestore</p>
            </div>
            <button
              onClick={() => onNavigateTab("bookings")}
              className="text-xs font-semibold text-[#E87B2C] hover:underline cursor-pointer"
            >
              All Bookings ({totalBookings})
            </button>
          </div>

          <div className="space-y-3">
            {recentBookings.map((b) => (
              <div
                key={b.id || b.bookingId}
                onClick={() => onSelectBooking && onSelectBooking(b)}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#E87B2C] transition-all cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                      {b.customerName}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                      {b.bookingSource}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {b.pickupLocation} → {b.destination}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-bold font-mono text-xs text-[#E87B2C] block">
                    {formatINR(b.totalFare)}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full inline-block mt-0.5 ${
                      b.status === "confirmed"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                        : b.status === "cancelled"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Popular Destinations & Fleet Utilization */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Popular Destinations */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
            Top Outstation Destinations
          </h3>
          <p className="text-[11px] text-slate-400">Demand distribution across south India routes</p>

          <div className="space-y-2.5 pt-1">
            {popularDestinations.slice(0, 5).map((dest, i) => (
              <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800/80 last:border-0">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#E87B2C]" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{dest.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-400 font-mono text-[11px]">{dest.count} trips</span>
                  <span className="font-bold font-mono text-slate-900 dark:text-white">{formatINR(dest.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Fleet Utilization */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
            Fleet Vehicle Utilization
          </h3>
          <p className="text-[11px] text-slate-400">Vehicle type booking distribution and revenue</p>

          <div className="space-y-2.5 pt-1">
            {fleetUtilization.slice(0, 5).map((fleet, i) => (
              <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800/80 last:border-0">
                <div className="flex items-center gap-2">
                  <Car className="w-3.5 h-3.5 text-blue-500" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{fleet.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-400 font-mono text-[11px]">{fleet.count} bookings</span>
                  <span className="font-bold font-mono text-[#E87B2C]">{formatINR(fleet.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
