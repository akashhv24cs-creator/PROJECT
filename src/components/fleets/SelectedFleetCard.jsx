import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Users,
  Luggage,
  Wind,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  Sparkles,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import VehicleCardImage from "./VehicleCardImage.jsx";
import { getVehicleFullSpecs } from "../../data/fleetSpecs.js";

/**
 * Scenario B: Selected Fleet Information Card
 * 
 * Displayed on Our Fleet page (/fleets) when user already selected a vehicle
 * from the homepage Instant Booking section.
 * 
 * - Preserves selected vehicle
 * - Completely hides the Compare Specifications section
 * - Does NOT ask to select another vehicle unnecessarily
 * - Displays all specs: name/model, seating, luggage, AC, category, features, pricing
 * - Clear "Already Selected" indicator
 * - Option to return to homepage booking section or change selection
 */
export default function SelectedFleetCard({
  selectedFleet,
  dynamicFleets = [],
  onChangeVehicle,
  onContinueBooking,
}) {
  const navigate = useNavigate();
  const specs = getVehicleFullSpecs(selectedFleet, dynamicFleets);

  const priceDisplay = `₹${specs.pricePerKm}/km`;
  const minKmDisplay = `${specs.minKmPerDay} km/day min`;
  const allowanceDisplay = `₹${specs.dailyAllowance}/day driver allowance`;

  const handleReturnToHomeBooking = () => {
    // Navigate back to the homepage booking section
    navigate("/#book-trip");
    setTimeout(() => {
      const el = document.getElementById("book-trip") || document.getElementById("zenera-home-content");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }, 150);
  };

  const handleScrollToJourneyBuilder = () => {
    if (onContinueBooking) {
      onContinueBooking();
      return;
    }
    const el = document.getElementById("journey-builder-section") || document.getElementById("fare-estimate-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="w-full rounded-3xl bg-white dark:bg-[#0E1A29] border border-orange/40 dark:border-orange/30 shadow-xl shadow-orange-500/5 dark:shadow-black/40 overflow-hidden relative"
    >
      {/* Top Selection Status Ribbon */}
      <div className="bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 px-6 py-2.5 text-white flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          <span className="font-heading font-bold text-xs sm:text-sm tracking-wide uppercase">
            Vehicle Already Selected from Homepage
          </span>
        </div>
        <span className="text-[11px] font-medium bg-white/20 backdrop-blur-xs px-2.5 py-0.5 rounded-full">
          Selection Preserved • Ready for Trip Planning
        </span>
      </div>

      <div className="p-5 sm:p-7 lg:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">

          {/* LEFT COLUMN: Large Vehicle Visual & Category Badge */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full aspect-[16/10] max-w-md rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#152436] border border-slate-200 dark:border-slate-800 shadow-inner group">
              <VehicleCardImage
                vehicleId={specs.id}
                vehicleName={specs.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />

              {/* Tag / Category Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-[#FF6A00] text-white text-[11px] font-bold shadow-md uppercase tracking-wider">
                  {specs.categoryLabel || specs.category}
                </span>
                {specs.tag && (
                  <span className="px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold">
                    {specs.tag}
                  </span>
                )}
              </div>

              {/* Verified Fleet Seal */}
              <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-200 text-[10px] font-semibold flex items-center gap-1 shadow-xs">
                <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Verified Chauffeur</span>
              </div>
            </div>

            {/* Price Badge Under Visual */}
            <div className="mt-3 text-center">
              <div className="inline-flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-heading font-black text-slate-900 dark:text-white">
                  {priceDisplay}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                  outstation rate
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {minKmDisplay} • {allowanceDisplay}
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN: Full Vehicle Details & Specifications */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div>
              {/* Vehicle Title & Model */}
              <div className="flex items-start justify-between flex-wrap gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange uppercase tracking-wider mb-1">
                    <Sparkles className="w-3.5 h-3.5 text-orange" />
                    <span>Your Confirmed Vehicle</span>
                  </div>
                  <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-950 dark:text-white tracking-tight">
                    {specs.name}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Model: <span className="font-semibold text-slate-800 dark:text-slate-200">{specs.model}</span>
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Selected</span>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">
                {specs.description}
              </p>
            </div>

            {/* 3-Column Specifications Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">

              {/* Spec 1: Seating Capacity */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#152436] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <Users className="w-3.5 h-3.5 text-orange" />
                  <span>Seating</span>
                </div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                  {specs.seats}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {specs.seatingDesc}
                </p>
              </div>

              {/* Spec 2: Luggage Capacity */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#152436] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <Luggage className="w-3.5 h-3.5 text-orange" />
                  <span>Luggage</span>
                </div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                  {specs.luggage}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {specs.luggageDesc}
                </p>
              </div>

              {/* Spec 3: Air Conditioning */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#152436] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <Wind className="w-3.5 h-3.5 text-orange" />
                  <span>Climate / AC</span>
                </div>
                <p className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                  {specs.ac}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {specs.acType}
                </p>
              </div>

            </div>

            {/* Feature Pills */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Included Amenities &amp; Features:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {specs.features.map((feat, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/30 text-orange dark:text-orange-300 text-xs font-medium border border-orange-200/50 dark:border-orange-900/40"
                  >
                    <span>✓</span>
                    <span>{feat}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="pt-3 border-t border-slate-100 dark:border-[#1E2E42] flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Return to Homepage Booking */}
                <button
                  type="button"
                  onClick={handleReturnToHomeBooking}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152436] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
                  title="Return to the homepage booking section to pick a different vehicle"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Return to Homepage Booking</span>
                </button>

                {/* Change Vehicle Here */}
                {onChangeVehicle && (
                  <button
                    type="button"
                    onClick={onChangeVehicle}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-orange/30 hover:border-orange bg-orange-50/50 dark:bg-orange-950/20 text-orange dark:text-orange-300 font-bold text-xs transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Change Vehicle / View All Fleets</span>
                  </button>
                )}
              </div>

              {/* Continue with this fleet */}
              <button
                type="button"
                onClick={handleScrollToJourneyBuilder}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] text-white font-bold text-xs sm:text-sm shadow-md shadow-orange-500/20 transition-all cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <span>Continue with this Vehicle</span>
                <ChevronDown className="w-4 h-4 animate-bounce" />
              </button>
            </div>

          </div>

        </div>
      </div>
    </motion.div>
  );
}
