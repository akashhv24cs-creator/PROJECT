import { useState, useMemo } from "react";
import {
  Car,
  Users,
  ShieldCheck,
  IndianRupee,
  Compass,
  CheckCircle2,
  Tag,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useFleetPricing } from "../../services/fleet.service";
import { formatINR } from "../services/adminData.service";

export default function FleetTab({ bookings = [] }) {
  const { fleets: liveFleets, loading: fleetsLoading } = useFleetPricing();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Aggregate stats per vehicle from actual bookings
  const vehicleStats = useMemo(() => {
    const stats = {};
    bookings.forEach((b) => {
      const vName = b.selectedVehicle?.name || b.vehicleName || b.vehicleType || "Sedan";
      if (!stats[vName]) {
        stats[vName] = { bookingsCount: 0, revenue: 0, activeTrips: 0 };
      }
      stats[vName].bookingsCount += 1;
      if (b.status === "confirmed") {
        stats[vName].activeTrips += 1;
        stats[vName].revenue += Number(b.advanceAmount || b.totalFare || 0);
      }
    });
    return stats;
  }, [bookings]);

  const filteredVehicles = useMemo(() => {
    return (liveFleets || []).filter((v) => {
      const cat = String(v.category || "").toLowerCase();
      if (categoryFilter !== "all" && cat !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          (v.name || "").toLowerCase().includes(q) ||
          (v.vehicleType || "").toLowerCase().includes(q) ||
          cat.includes(q)
        );
      }
      return true;
    });
  }, [liveFleets, categoryFilter, search]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Fleet Operations & Specifications
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Operational vehicle catalog, commercial rate-cards & dispatch volume
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {fleetsLoading ? "Loading..." : `${(liveFleets || []).length} Certified Vehicles (Live)`}
          </span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-semibold">
          {[
            { id: "all", label: "All Fleet" },
            { id: "sedan", label: "Sedan" },
            { id: "suv", label: "SUV" },
            { id: "tempo", label: "Tempo Traveller" },
            { id: "bus", label: "Bus" },
            { id: "hatchback", label: "Hatchback" },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                categoryFilter === cat.id
                  ? "bg-[#E87B2C] text-white shadow-xs font-bold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vehicle model..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
          />
        </div>
      </div>

      {/* Vehicles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredVehicles.map((vehicle) => {
          const stats = vehicleStats[vehicle.name] || vehicleStats[vehicle.id] || {
            bookingsCount: 0,
            revenue: 0,
            activeTrips: 0,
          };

          return (
            <div
              key={vehicle.id}
              className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs hover:border-[#E87B2C]/60 transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                {/* Top Badge & Category */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">
                    Class: {vehicle.category}
                  </span>
                  {vehicle.tag && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E87B2C]/10 text-[#E87B2C] border border-[#E87B2C]/30">
                      {vehicle.tag}
                    </span>
                  )}
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white font-display">
                      {vehicle.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{vehicle.seats}</span>
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#E87B2C] shrink-0">
                    <Car className="w-5 h-5" />
                  </div>
                </div>

                {/* Pricing Specs */}
                <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800/80 grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Rate / Km</span>
                    <span className="font-bold font-mono text-slate-900 dark:text-white">
                      ₹{vehicle.pricePerKm}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Driver/Day</span>
                    <span className="font-bold font-mono text-slate-900 dark:text-white">
                      ₹{vehicle.dailyAllowance}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Min Km/Day</span>
                    <span className="font-bold font-mono text-slate-900 dark:text-white">
                      {vehicle.minKmPerDay} km
                    </span>
                  </div>
                </div>
              </div>

              {/* Performance / Actual Bookings Footprint */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Trips Serviced</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                    {stats.bookingsCount} bookings
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Revenue Footprint</span>
                  <span className="font-bold font-mono text-[#E87B2C]">
                    {formatINR(stats.revenue)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

