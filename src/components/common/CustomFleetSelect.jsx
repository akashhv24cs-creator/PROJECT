import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getVehicleImageSrc } from "../fleets/VehicleCardImage";

export default function CustomFleetSelect({
  id = "fleet-select",
  label = "Vehicle Type",
  fleets = [],
  selectedVehicle,
  onSelect,
  placement = "bottom",
  align = "left",
  size = "default",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const items = fleets.length > 0 ? fleets : [selectedVehicle].filter(Boolean);

  const positionClass = placement === "top"
    ? "bottom-full mb-2"
    : "top-full mt-2";

  const alignClass = align === "right"
    ? "right-0 left-auto"
    : "left-0";

  return (
    <>
      {/* Light Blur Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-40 bg-black/5 dark:bg-black/20 backdrop-blur-[1px] cursor-pointer"
          />
        )}
      </AnimatePresence>

      <div className={`space-y-1.5 relative ${isOpen ? "z-50" : "z-10"}`} ref={containerRef}>
        {label && (
          <label
            htmlFor={id}
            className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block"
          >
            {label}
          </label>
        )}

        {/* Trigger Button */}
        {size === "large" ? (
          <button
            type="button"
            id={id}
            onClick={() => setIsOpen((prev) => !prev)}
            className={`w-full bg-[#F5F7FA] dark:bg-[#0A1420] border rounded-2xl p-2.5 sm:p-3 text-left transition-all duration-150 flex items-center justify-between gap-3 cursor-pointer select-none relative group ${
              isOpen
                ? "border-orange ring-2 ring-orange/20 shadow-lg bg-white dark:bg-[#0E1A29]"
                : "border-slate-200 dark:border-slate-800/80 hover:border-orange/50 hover:bg-white dark:hover:bg-[#0E1A29]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {/* Large Visible Vehicle Image */}
              <div className="w-20 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shadow-sm relative">
                <img
                  src={getVehicleImageSrc(selectedVehicle?.id, selectedVehicle?.name)}
                  alt={selectedVehicle?.name || "Fleet Vehicle"}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200"
                />
              </div>

              {/* Vehicle Title, Seats & Pricing */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-heading font-bold text-sm sm:text-base text-charcoal dark:text-white truncate">
                    {selectedVehicle?.name || "Select Vehicle"}
                  </span>
                  {selectedVehicle?.seats && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                      {String(selectedVehicle.seats).replace(/seats?/i, "s").replace(/\+1/g, "")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs sm:text-sm font-extrabold text-orange">
                    ₹{selectedVehicle?.pricePerKm || selectedVehicle?.backendRatePerKm || 19}/km
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                    · Tap to change
                  </span>
                </div>
              </div>
            </div>

            <svg
              className={`w-4 h-4 text-slate-400 group-hover:text-orange transition-transform duration-200 shrink-0 ${
                isOpen ? "rotate-180 text-orange" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            id={id}
            onClick={() => setIsOpen((prev) => !prev)}
            className={`w-full bg-[#F5F7FA] dark:bg-[#0A1420] border rounded-xl px-4 py-3.5 text-left transition-all duration-150 flex items-center justify-between gap-2 cursor-pointer select-none relative ${
              isOpen
                ? "border-orange ring-2 ring-orange/20 shadow-lg bg-white dark:bg-[#0E1A29]"
                : "border-slate-200 dark:border-slate-800/80 hover:border-orange/50"
            }`}
          >
            {/* Selected Vehicle Overview */}
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              {selectedVehicle?.name && (
                <div className="w-8 h-6 rounded-md overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                  <img
                    src={getVehicleImageSrc(selectedVehicle.id, selectedVehicle.name)}
                    alt={selectedVehicle.name}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              )}
              <span className="font-bold text-xs sm:text-sm text-charcoal dark:text-white truncate">
                {selectedVehicle?.name || "Select Vehicle"}
              </span>
              {selectedVehicle?.seats && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 whitespace-nowrap">
                  {String(selectedVehicle.seats).replace(/seats?/i, "s").replace(/\+1/g, "")}
                </span>
              )}
            </div>

            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                isOpen ? "rotate-180 text-orange" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        )}

        {/* Custom Dropdown Menu (Always opens downwards below the field) */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className={`absolute top-full mt-2 ${alignClass} ${
                size === "large" ? "w-[320px] sm:w-[360px]" : "w-[300px] sm:w-[340px]"
              } z-50 p-2 bg-white dark:bg-[#0E1A29] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl shadow-slate-900/20 dark:shadow-black/80 max-h-[340px] overflow-y-auto scrollbar-none`}
            >
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800 mb-1">
                Available Fleet Models
              </div>

              <div className="space-y-1">
                {items.map((v) => {
                  const isSelected =
                    (v.id && v.id === selectedVehicle?.id) ||
                    v.name === selectedVehicle?.name;
                  const rate = v.pricePerKm || v.backendRatePerKm || 19;
                  const imgSrc = getVehicleImageSrc(v.id, v.name);

                  return (
                    <button
                      key={v.id || v.name}
                      type="button"
                      onClick={() => {
                        onSelect(v);
                        setIsOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer ${
                        isSelected
                          ? "bg-orange/10 dark:bg-orange/20 text-orange font-bold border border-orange/30"
                          : "hover:bg-slate-50 dark:hover:bg-[#07111F] text-charcoal dark:text-slate-200 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Real Vehicle Photography Thumbnail */}
                        <div
                          className={`${
                            size === "large"
                              ? "w-14 h-10 sm:w-16 sm:h-11"
                              : "w-12 h-9"
                          } rounded-lg overflow-hidden shrink-0 border ${
                            isSelected
                              ? "border-orange ring-1 ring-orange/30 shadow-sm"
                              : "border-slate-200 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800"
                          }`}
                        >
                          <img
                            src={imgSrc}
                            alt={v.name}
                            className="w-full h-full object-cover object-center"
                            loading="lazy"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="font-bold text-xs sm:text-sm leading-tight truncate">
                            {v.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {v.seats || "4+1 Seats"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            isSelected
                              ? "bg-orange text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          ₹{rate}/km
                        </span>

                        {isSelected && (
                          <svg className="w-4 h-4 text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
