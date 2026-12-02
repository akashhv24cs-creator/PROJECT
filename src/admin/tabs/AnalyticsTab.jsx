import { useState, useMemo } from "react";
import {
  BarChart3,
  TrendingUp,
  MapPin,
  Car,
  Calendar,
  AlertTriangle,
  CreditCard,
  Download,
  IndianRupee,
  Filter,
} from "lucide-react";
import { formatINR } from "../services/adminData.service";

export default function AnalyticsTab({ bookings = [], payments = [] }) {
  const [dateRange, setDateRange] = useState("all"); // "7d", "30d", "90d", "all"

  // Filter bookings based on dateRange
  const filteredBookings = useMemo(() => {
    if (dateRange === "all") return bookings;
    const now = new Date();
    let days = 30;
    if (dateRange === "7d") days = 7;
    else if (dateRange === "90d") days = 90;

    const threshold = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return bookings.filter((b) => {
      const d = new Date(b.createdAt || 0);
      return !isNaN(d.getTime()) && d >= threshold;
    });
  }, [bookings, dateRange]);

  // Aggregate Metrics
  const totalTrips = filteredBookings.length;
  const confirmedTrips = filteredBookings.filter((b) => b.status === "confirmed").length;
  const cancelledTrips = filteredBookings.filter((b) => b.status === "cancelled").length;
  const cancellationRate = totalTrips > 0 ? ((cancelledTrips / totalTrips) * 100).toFixed(1) : 0;

  const totalRevenue = filteredBookings
    .filter((b) => b.status === "confirmed" || b.paymentStatus === "completed")
    .reduce((sum, b) => sum + Number(b.advanceAmount || b.totalFare || 0), 0);

  const averageBookingValue = confirmedTrips > 0
    ? Math.round(totalRevenue / confirmedTrips)
    : 0;

  // Destination Distribution
  const destinationStats = useMemo(() => {
    const map = {};
    filteredBookings.forEach((b) => {
      const dest = b.destination || "Other";
      if (!map[dest]) map[dest] = { name: dest, trips: 0, revenue: 0 };
      map[dest].trips += 1;
      if (b.status === "confirmed" || b.paymentStatus === "completed") {
        map[dest].revenue += Number(b.advanceAmount || b.totalFare || 0);
      }
    });
    return Object.values(map).sort((a, b) => b.trips - a.trips);
  }, [filteredBookings]);

  // Fleet Utilization
  const vehicleStats = useMemo(() => {
    const map = {};
    filteredBookings.forEach((b) => {
      const v = b.selectedVehicle?.name || "Standard";
      if (!map[v]) map[v] = { name: v, trips: 0, revenue: 0 };
      map[v].trips += 1;
      if (b.status === "confirmed" || b.paymentStatus === "completed") {
        map[v].revenue += Number(b.advanceAmount || b.totalFare || 0);
      }
    });
    return Object.values(map).sort((a, b) => b.trips - a.trips);
  }, [filteredBookings]);

  // Source Distribution
  const sourceStats = useMemo(() => {
    const map = {};
    filteredBookings.forEach((b) => {
      const s = b.bookingSource || "Website";
      if (!map[s]) map[s] = 0;
      map[s] += 1;
    });
    return Object.entries(map).map(([channel, count]) => ({ channel, count }));
  }, [filteredBookings]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Operational Business Intelligence
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real performance telemetry derived from verified Firestore customer journeys
          </p>
        </div>

        {/* Date Range Selector */}
        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
          {[
            { id: "7d", label: "7 Days" },
            { id: "30d", label: "30 Days" },
            { id: "90d", label: "90 Days" },
            { id: "all", label: "All Time" },
          ].map((r) => (
            <button
              key={r.id}
              onClick={() => setDateRange(r.id)}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                dateRange === r.id
                  ? "bg-[#E87B2C] text-white shadow-xs font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Period Revenue
          </span>
          <span className="text-2xl font-bold font-mono text-[#E87B2C]">
            {formatINR(totalRevenue)}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            Confirmed collections
          </span>
        </div>

        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Booking Volume
          </span>
          <span className="text-2xl font-bold font-display text-slate-900 dark:text-white">
            {totalTrips}
          </span>
          <span className="text-[10px] text-emerald-600 font-semibold block mt-1">
            {confirmedTrips} confirmed trips
          </span>
        </div>

        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Avg Booking Value
          </span>
          <span className="text-2xl font-bold font-mono text-emerald-600">
            {formatINR(averageBookingValue)}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            Per confirmed outstation journey
          </span>
        </div>

        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Cancellation Rate
          </span>
          <span className="text-2xl font-bold font-display text-slate-700 dark:text-slate-300">
            {cancellationRate}%
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            {cancelledTrips} cancellations
          </span>
        </div>
      </div>

      {/* Grid: Popular Destinations & Fleet Demand */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Popular Destinations */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
              Destination Route Popularity & Revenue
            </h3>
            <p className="text-[11px] text-slate-400">Total outstation trips and collected fares per destination</p>
          </div>

          <div className="space-y-3 pt-2">
            {destinationStats.slice(0, 6).map((dest, i) => {
              const maxTrips = Math.max(...destinationStats.map((d) => d.trips), 1);
              const pct = Math.round((dest.trips / maxTrips) * 100);

              return (
                <div key={i} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#E87B2C]" />
                      {dest.name}
                    </span>
                    <span className="font-mono text-slate-500">
                      {dest.trips} trips ({formatINR(dest.revenue)})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-gradient-to-r from-[#E87B2C] to-amber-500 rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fleet Model Demand */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
              Vehicle Model Utilization & Demand
            </h3>
            <p className="text-[11px] text-slate-400">Volume share by vehicle class across outstation trips</p>
          </div>

          <div className="space-y-3 pt-2">
            {vehicleStats.slice(0, 6).map((v, i) => {
              const maxTrips = Math.max(...vehicleStats.map((item) => item.trips), 1);
              const pct = Math.round((v.trips / maxTrips) * 100);

              return (
                <div key={i} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5 text-blue-500" />
                      {v.name}
                    </span>
                    <span className="font-mono text-slate-500">
                      {v.trips} bookings ({formatINR(v.revenue)})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-blue-500 rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Channel Source Breakdown */}
      <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
            Acquisition Channels
          </h3>
          <p className="text-[11px] text-slate-400">Where outstation travelers and partner bookings originate</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          {sourceStats.map((s, i) => (
            <div key={i} className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                {s.channel}
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {s.count}
              </span>
              <span className="text-[10px] text-slate-400">
                {totalTrips > 0 ? `${Math.round((s.count / totalTrips) * 100)}% of total` : "0%"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

