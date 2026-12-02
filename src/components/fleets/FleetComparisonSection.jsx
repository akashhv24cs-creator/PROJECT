import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Luggage,
  Wind,
  Check,
  Sparkles,
} from "lucide-react";
import VehicleCardImage from "./VehicleCardImage.jsx";
import { FLEET_SPECIFICATIONS, getVehicleFullSpecs } from "../../data/fleetSpecs.js";

/**
 * Scenario A: Full Fleet Discovery & Specifications Comparison Section
 * 
 * Displayed on Our Fleet page (/fleets) when the user has NOT selected any vehicle.
 * - Displays all available fleet options with full specs
 * - Displays interactive vehicle cards with live pricing
 * - Displays side-by-side Compare Specifications section
 * - Allows users to compare seating, luggage, AC, category, features, pricing
 * - Allows selecting preferred vehicle directly
 */
export default function FleetComparisonSection({
  fleets = [],
  selectedVehicleId = "Innova Crysta",
  onSelectVehicle,
}) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [viewMode, setViewMode] = useState("both"); // "both", "cards", "table"

  // Merge dynamic fleets with specifications dictionary for the 7 canonical distinct fleets
  const fullFleetList = useMemo(() => {
    const rawKeys = [
      "Hatchback",
      "Sedan",
      "Ertiga",
      "Innova Crysta",
      "TT",
      "Mini Bus",
      "Bus",
    ];

    return rawKeys.map((key) => {
      return getVehicleFullSpecs(key, fleets);
    });
  }, [fleets]);

  // Filter by category
  const filteredFleets = useMemo(() => {
    if (activeCategory === "all") return fullFleetList;
    return fullFleetList.filter((f) => {
      const cat = (f.category || "").toLowerCase();
      if (activeCategory === "sedan") return cat === "sedan";
      if (activeCategory === "suv") return cat === "suv" || cat === "muv";
      if (activeCategory === "tempo") return cat === "tempo" || cat === "bus";
      if (activeCategory === "hatchback") return cat === "hatchback";
      return true;
    });
  }, [fullFleetList, activeCategory]);

  const categories = [
    { id: "all", label: "All Fleets (7)" },
    { id: "hatchback", label: "Hatchback" },
    { id: "sedan", label: "Sedan" },
    { id: "suv", label: "MUV & SUV" },
    { id: "tempo", label: "Tempo & Bus" },
  ];

  return (
    <section className="w-full space-y-8">
      {/* SECTION HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2E42] pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/50 text-[#FF6A00] text-xs font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Verified Fleet Selection</span>
          </div>
          <h2 className="font-heading font-black text-2xl sm:text-3xl lg:text-4xl text-slate-950 dark:text-white tracking-tight">
            Our Verified <span className="text-[#FF6A00]">Fleet Options</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Choose the perfect vehicle for your journey. Review seating, luggage boot space, chilled air conditioning, and transparent per-km pricing. Click any vehicle to select it.
          </p>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === cat.id
                  ? "bg-[#FF6A00] text-white shadow-md shadow-orange-500/20"
                  : "bg-white dark:bg-[#152436] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange/40"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. VEHICLE CARDS GRID */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Available Vehicle Cards ({filteredFleets.length})
          </h3>
          <span className="text-xs text-slate-400">
            Tap a card to select vehicle
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4">
          {filteredFleets.map((v) => {
            const cleanSelected = String(selectedVehicleId || "").trim().toLowerCase();
            const vId = (v.id || "").toLowerCase();
            const vName = (v.name || "").toLowerCase();

            const isSelected =
              cleanSelected === vId ||
              cleanSelected === vName ||
              (cleanSelected.includes("crysta") && vId.includes("crysta")) ||
              (cleanSelected.includes("ertiga") && vId === "ertiga") ||
              (cleanSelected.includes("sedan") && vId === "sedan") ||
              (cleanSelected.includes("hatchback") && vId === "hatchback") ||
              ((cleanSelected.includes("tempo") || cleanSelected === "tt") && vId === "tt") ||
              (cleanSelected.includes("mini") && vId.includes("mini")) ||
              (cleanSelected === "bus" && vId === "bus");

            return (
              <motion.div
                key={v.id}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={() => onSelectVehicle && onSelectVehicle(v.id)}
                className={`relative flex flex-col justify-between p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 cursor-pointer group hover:-translate-y-0.5 select-none ${
                  isSelected
                    ? "bg-white dark:bg-[#0E1A29] border-[#FF6A00] ring-2 ring-[#FF6A00]/30 shadow-md"
                    : "bg-white dark:bg-[#0E1A29] border-slate-200 dark:border-[#1E2E42] hover:border-[#FF6A00]/50 hover:shadow-sm"
                }`}
              >
                {/* Tag Badge */}
                {v.tag && !isSelected && (
                  <div className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-xs text-white text-[8px] font-bold">
                    {v.tag}
                  </div>
                )}

                {/* Photo */}
                <div className="relative w-full aspect-[16/10] mb-2 overflow-hidden rounded-xl bg-slate-100 dark:bg-[#152436] border border-slate-200/60 dark:border-slate-800">
                  {isSelected && (
                    <div className="absolute inset-x-0 top-0 z-10 h-5 bg-[#FF6A00] text-white flex items-center justify-center font-heading font-bold text-[10px] uppercase tracking-wide pointer-events-none shadow-xs">
                      Selected
                    </div>
                  )}
                  <VehicleCardImage
                    vehicleId={v.id}
                    vehicleName={v.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                {/* Name, Seats & Price */}
                <div className="text-center pt-1 border-t border-slate-100 dark:border-[#1E2E42]">
                  <div className="flex items-center justify-center gap-1 flex-wrap">
                    <h4 className="font-heading font-semibold text-xs sm:text-sm text-charcoal dark:text-white truncate max-w-full">
                      {v.name}
                    </h4>
                    {v.seats && (
                      <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {String(v.seats).replace(/seats?/i, "s").replace(/\+1/g, "")}
                      </span>
                    )}
                  </div>
                  <p className="font-mono font-bold text-xs sm:text-sm text-[#FF6A00] mt-0.5">
                    ₹{v.pricePerKm}/km
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
