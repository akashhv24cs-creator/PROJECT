import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  LocateFixed,
  ChevronDown,
  Car,
  Users,
  ArrowRight,
  Calendar,
  Clock,
  Map as MapIcon,
  Building2,
  Flag,
  Route,
  CalendarCheck,
  Check,
} from "lucide-react";
import DestinationImage from "../common/DestinationImage.jsx";
import { DESTINATIONS } from "../../data/destinations.js";
import { isSameLocation } from "../../services/routeValidation.service.ts";
import { searchPlaces, POPULAR_DESTINATIONS } from "../../services/places.service.js";
import { detectUserCity } from "../../services/cityTrip.service.ts";
import InlineCustomStopInput from "./InlineCustomStopInput.jsx";
import CustomDatePicker from "../common/CustomDatePicker.jsx";
import CustomTimePicker from "../common/CustomTimePicker.jsx";
import VehicleCardImage from "../fleets/VehicleCardImage.jsx";
import "./FleetJourneyBuilder.css";

const POPULAR_PICKUPS = [
  "Bangalore, Karnataka",
  "Kempegowda Int'l Airport (BLR)",
  "Indiranagar, Bangalore",
  "Koramangala, Bangalore",
  "Whitefield, Bangalore",
  "Electronic City, Bangalore",
  "Jayanagar, Bangalore",
  "Majestic Railway Station",
];

function BinocularsIcon({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 10h4" />
      <path d="M19 7V4a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3" />
      <path d="M20 21a2 2 0 0 0 2-2v-3.851c0-1.39-2-2.962-2-4.829V8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v11a2 2 0 0 0 2 2z" />
      <path d="M 22 16 L 2 16" />
      <path d="M4 21a2 2 0 0 1-2-2v-3.851c0-1.39 2-2.962 2-4.829V8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2z" />
      <path d="M9 7V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v3" />
    </svg>
  );
}

/**
 * FleetJourneyBuilder
 *
 * Two-column booking workspace on the Fleets page:
 * - Left sidebar: Trip Details, Sightseeing, Itinerary, Review & Book
 * - Right content: Trip Details (Pickup Origin, Primary Destination, Start/End Date, Start Time, Your Fleet),
 *   Sightseeing section, and + Add Major City / + Add Stop actions
 * - Separate Stops in Itinerary card below
 */
export default function FleetJourneyBuilder({
  pickupLocation = "",
  onChangePickupLocation,
  destination,
  onChangeDestination,
  selectedStops = [],
  selectedVehicle,
  onSelectVehicle,
  fleets = [],
  vehiclePriceDisplay = "₹16/km",
  tripStartDate = "",
  onChangeTripStartDate,
  tripEndDate = "",
  onChangeTripEndDate,
  tripTime = "",
  onChangeTripTime,
  primaryWaypoints = [],
  onAddStop,
  onRemoveStop,
  onEditStopName,
  onMoveStopUp,
  onMoveStopDown,
  onReorderStops,
  onClearAllStops,
  showFleetGallery = false,
  onToggleFleetGallery,
  hasHomepageSelectedFleet = false,
  totalDistanceKm = 0,
  isCalculatingDistance = false,
}) {
  // Active sidebar step ("trip" default)
  const [activeStep, setActiveStep] = useState("trip");

  // Modal & inline states
  const [isPrimaryModalOpen, setIsPrimaryModalOpen] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState("");
  const [isAddingInlineStop, setIsAddingInlineStop] = useState(false);
  const [isDragOverZone, setIsDragOverZone] = useState(false);
  const [draggedItemIndex, setDraggedItemIndex] = useState(null);
  const [dragOverItemIndex, setDragOverItemIndex] = useState(null);

  // Destination Sightseeing Stops Explorer Panel state
  const [isSightseeingPanelOpen, setIsSightseeingPanelOpen] = useState(false);
  const [stopSearchQuery, setStopSearchQuery] = useState("");
  const [stopCategoryFilter, setStopCategoryFilter] = useState("all");

  // Destination dropdown state & live autocomplete suggestions
  const [isDestDropdownOpen, setIsDestDropdownOpen] = useState(false);
  const [destSearchQuery, setDestSearchQuery] = useState("");
  const [destSuggestions, setDestSuggestions] = useState(POPULAR_DESTINATIONS);
  const [isSearchingDest, setIsSearchingDest] = useState(false);
  const [destError, setDestError] = useState("");
  const destDropdownRef = useRef(null);
  const destSearchInputRef = useRef(null);
  const destDebounceRef = useRef(null);

  // Fleet dropdown state
  const [isFleetDropdownOpen, setIsFleetDropdownOpen] = useState(false);
  const fleetDropdownRef = useRef(null);

  // Pickup Origin state & GPS location detection
  const [pickupInput, setPickupInput] = useState(pickupLocation || "");
  const [pickupError, setPickupError] = useState("");
  const [isPickupFocused, setIsPickupFocused] = useState(false);
  const [isDetectingPickup, setIsDetectingPickup] = useState(false);
  const pickupContainerRef = useRef(null);

  // Custom stop renaming state
  const [editingStopId, setEditingStopId] = useState(null);
  const [editingStopName, setEditingStopName] = useState("");
  const stopEditInputRef = useRef(null);

  // Live Places Search for Destinations
  useEffect(() => {
    if (!isDestDropdownOpen) return;
    const q = destSearchQuery.trim();

    if (destDebounceRef.current) clearTimeout(destDebounceRef.current);
    destDebounceRef.current = setTimeout(async () => {
      setIsSearchingDest(true);
      try {
        const results = await searchPlaces(q, { isPickup: false });
        setDestSuggestions(results);
      } catch (err) {
        console.warn("Destination search error:", err);
      } finally {
        setIsSearchingDest(false);
      }
    }, 150);

    return () => {
      if (destDebounceRef.current) clearTimeout(destDebounceRef.current);
    };
  }, [destSearchQuery, isDestDropdownOpen]);

  // Reset sightseeing panel search and category when destination changes
  useEffect(() => {
    setStopSearchQuery("");
    setStopCategoryFilter("all");
  }, [destination?.id]);

  // Keep pickupInput in sync with external prop
  useEffect(() => {
    setPickupInput(pickupLocation || "");
  }, [pickupLocation]);

  // Outside click listener for destination, fleet, and pickup dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (destDropdownRef.current && !destDropdownRef.current.contains(e.target)) {
        setIsDestDropdownOpen(false);
      }
      if (fleetDropdownRef.current && !fleetDropdownRef.current.contains(e.target)) {
        setIsFleetDropdownOpen(false);
      }
      if (pickupContainerRef.current && !pickupContainerRef.current.contains(e.target)) {
        setIsPickupFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Focus destination search input when dropdown opens
  useEffect(() => {
    if (isDestDropdownOpen && destSearchInputRef.current) {
      destSearchInputRef.current.focus();
    }
  }, [isDestDropdownOpen]);

  // Focus stop edit input when rename opens
  useEffect(() => {
    if (editingStopId && stopEditInputRef.current) {
      stopEditInputRef.current.focus();
      stopEditInputRef.current.select();
    }
  }, [editingStopId]);

  const handleSidebarClick = (stepId) => {
    setActiveStep(stepId);
    if (stepId === "trip") {
      document.getElementById("fjb-trip-details")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (stepId === "sightseeing") {
      setIsSightseeingPanelOpen(true);
      setTimeout(() => {
        document.getElementById("fjb-sightseeing-section")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 60);
    } else if (stepId === "itinerary") {
      document.getElementById("fjb-itinerary-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (stepId === "review") {
      document.getElementById("fare-estimate-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Current destination's sightseeing stops from dataset
  const destinationSightseeingStops = useMemo(() => {
    if (!destination) return [];
    if (destination.nearbyStops && destination.nearbyStops.length > 0) {
      return destination.nearbyStops;
    }
    const found = DESTINATIONS.find((d) => d.id === destination.id);
    return found?.nearbyStops || [];
  }, [destination]);

  // Extract unique categories for sightseeing stops
  const sightseeingCategories = useMemo(() => {
    const map = new Map();
    map.set("all", "All Stops");
    destinationSightseeingStops.forEach((stop) => {
      if (stop.category && stop.categoryName) {
        map.set(stop.category, stop.categoryName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [destinationSightseeingStops]);

  // Filtered sightseeing stops
  const filteredSightseeingStops = useMemo(() => {
    return destinationSightseeingStops.filter((stop) => {
      const matchesCategory =
        stopCategoryFilter === "all" || stop.category === stopCategoryFilter;
      const q = stopSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        stop.name.toLowerCase().includes(q) ||
        (stop.categoryName && stop.categoryName.toLowerCase().includes(q)) ||
        (stop.description && stop.description.toLowerCase().includes(q)) ||
        (stop.highlights && stop.highlights.some((h) => h.toLowerCase().includes(q)));
      return matchesCategory && matchesSearch;
    });
  }, [destinationSightseeingStops, stopCategoryFilter, stopSearchQuery]);

  const isStopSelected = (stopId, stopName) => {
    return selectedStops.some(
      (s) =>
        s.id === stopId ||
        (s.name && stopName && s.name.toLowerCase() === stopName.toLowerCase())
    );
  };

  const handleAddSightseeingStop = (stop) => {
    if (isStopSelected(stop.id, stop.name)) return;
    if (onAddStop) {
      onAddStop({
        id: stop.id,
        name: stop.name,
        distance: stop.distance,
        distanceKm: stop.distanceKm || 15,
        category: stop.category,
        categoryName: stop.categoryName || "Sightseeing Stop",
        image: stop.image,
        alt: stop.alt || stop.name,
        description: stop.description,
        highlights: stop.highlights,
        isPrimary: false,
      });
    }
  };

  const commitPickupValue = (val) => {
    setPickupError("");
    const trimmed = val.trim();
    if (!trimmed) {
      if (onChangePickupLocation) onChangePickupLocation("");
      return;
    }
    if (destination && isSameLocation(trimmed, destination)) {
      setPickupError(
        `Pickup origin cannot be the same as destination (${destination.name}).`
      );
      return;
    }
    if (onChangePickupLocation) {
      onChangePickupLocation(trimmed);
    }
  };

  const handleSelectPickupPreset = (preset) => {
    setPickupError("");
    if (destination && isSameLocation(preset, destination)) {
      setPickupError(`Pickup origin cannot be the same as destination (${destination.name}).`);
      return;
    }
    setPickupInput(preset);
    if (onChangePickupLocation) {
      onChangePickupLocation(preset);
    }
    setIsPickupFocused(false);
  };

  const handleDetectLocation = async () => {
    if (isDetectingPickup) return;
    setPickupError("");
    setIsDetectingPickup(true);
    try {
      const detected = await detectUserCity();
      const formatted = detected?.state
        ? `${detected.city}, ${detected.state}`
        : detected?.city || "Bangalore, Karnataka";
      if (destination && isSameLocation(formatted, destination)) {
        setPickupError(`Detected location (${formatted}) matches your destination.`);
      } else {
        setPickupInput(formatted);
        if (onChangePickupLocation) onChangePickupLocation(formatted);
      }
    } catch {
      setPickupError("Could not detect location automatically. Please type your pickup city.");
    } finally {
      setIsDetectingPickup(false);
    }
  };

  const handleSelectDestination = (dest) => {
    setDestError("");
    const destName = typeof dest === "object" ? dest.name : String(dest);
    if (pickupLocation && isSameLocation(destName, pickupLocation)) {
      setDestError(
        `Destination cannot be the same as pickup origin (${pickupLocation.split(",")[0]}).`
      );
      return;
    }

    if (onChangeDestination) {
      onChangeDestination(dest);
    }
    setIsDestDropdownOpen(false);
    setDestSearchQuery("");
  };

  const handleStartEditingStop = (stop) => {
    setEditingStopId(stop.id);
    setEditingStopName(stop.name);
  };

  const handleSaveStopName = (stopId) => {
    const trimmed = editingStopName.trim();
    if (trimmed && onEditStopName) {
      onEditStopName(stopId, trimmed);
    }
    setEditingStopId(null);
  };

  const availablePrimaryDestinations = DESTINATIONS.filter(
    (d) =>
      (!destination || d.id !== destination.id) &&
      !selectedStops.some((s) => s.id === d.id || s.name?.toLowerCase() === d.name?.toLowerCase())
  );

  const primaryStopsCount = (destination ? 1 : 0) + selectedStops.filter((s) => s.isPrimary).length;
  const customStopsCount = selectedStops.filter((s) => !s.isPrimary).length;

  const getTimelineLetter = (index) => String.fromCharCode(65 + index);

  const handleAddPrimaryDestination = (primaryDest) => {
    if (pickupLocation && isSameLocation(primaryDest, pickupLocation)) {
      alert(
        `Cannot add ${primaryDest.name} because it matches your pickup origin (${pickupLocation.split(",")[0]}).`
      );
      return;
    }
    if (!destination && onChangeDestination) {
      onChangeDestination(primaryDest.id || primaryDest);
      setIsPrimaryModalOpen(false);
      return;
    }
    if (onAddStop) {
      onAddStop({
        id: primaryDest.id,
        name: primaryDest.name,
        image: primaryDest.image,
        alt: primaryDest.alt,
        state: primaryDest.state,
        tagline: primaryDest.tagline,
        duration: primaryDest.duration,
        categoryName: "Primary Destination",
        isPrimary: true,
      });
    }
    setIsPrimaryModalOpen(false);
  };

  const handleReorder = (fromIdx, toIdx) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= selectedStops.length ||
      toIdx >= selectedStops.length
    ) {
      return;
    }
    const updated = [...selectedStops];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);

    if (onReorderStops) {
      onReorderStops(updated);
    } else if (fromIdx < toIdx) {
      for (let i = fromIdx; i < toIdx; i++) onMoveStopDown?.(i);
    } else {
      for (let i = fromIdx; i > toIdx; i--) onMoveStopUp?.(i);
    }
  };

  const handleDropOnContainer = (e) => {
    e.preventDefault();
    setIsDragOverZone(false);
    setDragOverItemIndex(null);

    const jsonStr = e.dataTransfer.getData("application/json");
    if (jsonStr) {
      try {
        const stopData = JSON.parse(jsonStr);
        if (stopData && onAddStop) {
          onAddStop(stopData);
        }
      } catch (err) {
        console.error("Failed to parse dropped stop:", err);
      }
    }
  };

  const fleetItems = fleets.length > 0 ? fleets : [selectedVehicle].filter(Boolean);
  const formattedSeats = selectedVehicle?.seats
    ? `${String(selectedVehicle.seats).replace(/\+1/g, "").replace(/seats?/i, "").trim()} Seats`
    : "4 Seats";

  const sidebarItems = [
    {
      id: "trip",
      title: "Trip Details",
      subtitle: "Plan your journey",
      icon: <Car className="w-4 h-4" />,
    },
    {
      id: "sightseeing",
      title: "Sightseeing",
      subtitle: "Add places to visit",
      icon: <BinocularsIcon className="w-4 h-4" />,
    },
    {
      id: "itinerary",
      title: "Itinerary",
      subtitle: "Manage your stops",
      icon: <Route className="w-4 h-4" />,
    },
    {
      id: "review",
      title: "Review & Book",
      subtitle: "Confirm your trip",
      icon: <CalendarCheck className="w-4 h-4" />,
    },
  ];

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setIsDragOverZone(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsDragOverZone(false);
        }
      }}
      onDrop={handleDropOnContainer}
      className="fjb-root w-full space-y-5 overflow-visible"
    >
      {/* ========================================================
          1. MAIN WHITE BOOKING CONTAINER (TWO-COLUMN LAYOUT)
         ======================================================== */}
      <div
        className="w-full rounded-2xl bg-[var(--fjb-card)] border transition-colors duration-200 shadow-[var(--fjb-shadow)] overflow-visible"
        style={{
          borderColor: isDragOverZone ? "var(--fjb-orange)" : "var(--fjb-border)",
        }}
      >
        <div className="flex flex-col lg:flex-row">
          {/* LEFT SIDEBAR */}
          <aside className="w-full lg:w-[235px] xl:w-[250px] shrink-0 bg-[var(--fjb-secondary)] dark:bg-[#101926] border-b lg:border-b-0 lg:border-r border-[var(--fjb-border)] p-3 sm:p-4 rounded-t-2xl lg:rounded-tr-none lg:rounded-l-2xl">
            <nav
              aria-label="Journey booking steps"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5"
            >
              {sidebarItems.map((item) => {
                const isActive = activeStep === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSidebarClick(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 cursor-pointer border-l-[3px] ${
                      isActive
                        ? "bg-[var(--fjb-orange-soft)] border-[var(--fjb-orange)]"
                        : "border-transparent hover:bg-slate-200/50 dark:hover:bg-[#1B2735]/70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span
                        className={`block text-xs sm:text-[13px] font-bold truncate ${
                          isActive ? "text-[var(--fjb-orange)]" : "text-[var(--fjb-text)]"
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="block text-[11px] text-[var(--fjb-text-muted)] truncate mt-0.5">
                        {item.subtitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* RIGHT CONTENT: TRIP DETAILS + FLEET + SIGHTSEEING + ACTIONS */}
          <div id="fjb-trip-details" className="flex-1 min-w-0 p-4 sm:p-6 space-y-5">
            {/* Section Heading */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-extrabold text-base sm:text-lg text-[var(--fjb-text)] leading-tight">
                  Trip Details
                </h2>
                <p className="text-xs text-[var(--fjb-text-muted)] mt-0.5">
                  Tell us where you want to go and when
                </p>
              </div>

              {selectedStops.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllStops}
                  className="text-xs font-semibold text-[var(--fjb-text-muted)] hover:text-rose-500 px-2.5 py-1.5 rounded-lg border border-[var(--fjb-border)] transition-colors cursor-pointer shrink-0"
                >
                  Clear Stops
                </button>
              )}
            </div>

            {/* TOP GRID: Left (Locations + 3 Date/Time Fields) | Right (Your Fleet Card) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
              {/* LEFT 7 COLS */}
              <div className="xl:col-span-7 flex flex-col gap-3.5">
                {/* Row 1: Pickup Origin + Primary Destination */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* PICKUP ORIGIN */}
                  <div
                    ref={pickupContainerRef}
                    className="relative rounded-xl bg-[var(--fjb-green-soft)] border border-[var(--fjb-green)]/25 p-3 transition-all"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-5 h-5 rounded-full bg-[var(--fjb-green)] text-white flex items-center justify-center shrink-0">
                        <MapPin className="w-3 h-3" />
                      </span>
                      <label
                        htmlFor="fjb-pickup-input"
                        className="text-xs font-bold text-[var(--fjb-green)]"
                      >
                        Pickup Origin <span className="text-[var(--fjb-orange)]">*</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0 bg-[var(--fjb-card)] dark:bg-[#080F1A] rounded-lg border border-[var(--fjb-green)]/50 focus-within:border-[var(--fjb-green)] focus-within:ring-2 focus-within:ring-[var(--fjb-green)]/20 transition-all flex items-center px-3 py-2">
                        <input
                          id="fjb-pickup-input"
                          type="text"
                          value={pickupInput}
                          onFocus={() => setIsPickupFocused(true)}
                          onChange={(e) => {
                            setPickupInput(e.target.value);
                            setPickupError("");
                          }}
                          onBlur={() => commitPickupValue(pickupInput)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitPickupValue(pickupInput);
                              setIsPickupFocused(false);
                            }
                          }}
                          placeholder="Enter pickup origin (e.g. Bangalore)"
                          className="w-full bg-transparent text-xs font-medium text-[var(--fjb-text)] placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleDetectLocation}
                        disabled={isDetectingPickup}
                        title="Detect my current location"
                        aria-label="Detect my current location"
                        className="w-8 h-8 rounded-full bg-[var(--fjb-green)]/15 hover:bg-[var(--fjb-green)]/25 text-[var(--fjb-green)] flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        {isDetectingPickup ? (
                          <span className="w-3.5 h-3.5 border-2 border-[var(--fjb-green)] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <LocateFixed className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {pickupError && (
                      <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1.5">
                        {pickupError}
                      </p>
                    )}

                    {/* Quick Pickup Presets Popover */}
                    <AnimatePresence>
                      {isPickupFocused && (
                        <motion.div
                          initial={{ opacity: 0, y: -4, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.98 }}
                          transition={{ duration: 0.14 }}
                          className="absolute left-0 right-0 top-full mt-2 z-50 p-2.5 rounded-xl bg-[var(--fjb-card)] border border-[var(--fjb-border)] shadow-xl space-y-1.5"
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fjb-green)] px-1 block">
                            Popular Pickup Points
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {POPULAR_PICKUPS.slice(0, 6).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handleSelectPickupPreset(preset)}
                                className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--fjb-green-soft)] hover:bg-[var(--fjb-green)] hover:text-white text-[var(--fjb-text)] border border-[var(--fjb-green)]/25 font-medium transition-colors cursor-pointer"
                              >
                                {preset.split(",")[0]}
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* PRIMARY DESTINATION */}
                  <div
                    ref={destDropdownRef}
                    className="relative rounded-xl bg-[var(--fjb-orange-soft)] border border-[var(--fjb-orange)]/25 p-3 transition-all"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-5 h-5 rounded-full bg-[var(--fjb-orange)] text-white flex items-center justify-center shrink-0">
                        <MapPin className="w-3 h-3" />
                      </span>
                      <span className="text-xs font-bold text-[var(--fjb-orange)]">
                        Primary Destination <span className="text-[var(--fjb-orange)]">*</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDestError("");
                        setIsDestDropdownOpen((prev) => !prev);
                        setIsFleetDropdownOpen(false);
                      }}
                      className={`w-full bg-[var(--fjb-card)] dark:bg-[#080F1A] rounded-lg border px-3 py-2 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isDestDropdownOpen
                          ? "border-[var(--fjb-orange)] ring-2 ring-[var(--fjb-orange)]/20"
                          : "border-[var(--fjb-orange)]/35 hover:border-[var(--fjb-orange)]"
                      }`}
                    >
                      <span
                        className={`text-xs truncate ${
                          destination
                            ? "font-semibold text-[var(--fjb-text)]"
                            : "font-medium text-slate-400"
                        }`}
                      >
                        {destination
                          ? `${destination.name}${destination.state ? `, ${destination.state}` : ""}`
                          : "Enter destination (e.g. Mysuru)"}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                          isDestDropdownOpen ? "rotate-180 text-[var(--fjb-orange)]" : ""
                        }`}
                      />
                    </button>

                    {/* Destination Autocomplete Popup */}
                    <AnimatePresence>
                      {isDestDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -6, scale: 0.98 }}
                          transition={{ duration: 0.14 }}
                          className="absolute top-full mt-2 left-0 right-0 z-50 p-3 bg-[var(--fjb-card)] border border-[var(--fjb-border)] rounded-xl shadow-2xl max-h-[360px] flex flex-col space-y-2.5 overflow-hidden"
                        >
                          <div className="relative shrink-0">
                            <input
                              id="fjb-dest-search-input"
                              name="destinationSearch"
                              aria-label="Search destination"
                              ref={destSearchInputRef}
                              type="text"
                              value={destSearchQuery}
                              onChange={(e) => {
                                setDestSearchQuery(e.target.value);
                                setDestError("");
                              }}
                              placeholder="Type ANY destination (e.g. Coorg, Mysuru, Kochi)..."
                              className="w-full pl-8 pr-7 py-2 rounded-lg bg-[var(--fjb-bg)] dark:bg-[#080F1A] border border-[var(--fjb-border)] text-xs font-semibold text-[var(--fjb-text)] placeholder-slate-400 focus:outline-none focus:border-[var(--fjb-orange)]"
                            />
                            <svg
                              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <circle cx="11" cy="11" r="8" />
                              <path d="m21 21-4.3-4.3" />
                            </svg>
                            {destSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setDestSearchQuery("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[var(--fjb-text)] text-xs cursor-pointer"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          {destError && (
                            <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 px-1">
                              {destError}
                            </p>
                          )}

                          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 scrollbar-thin">
                            {isSearchingDest ? (
                              <div className="py-6 flex flex-col items-center justify-center space-y-2 text-slate-400">
                                <div className="w-5 h-5 border-2 border-[var(--fjb-orange)] border-t-transparent rounded-full animate-spin" />
                                <span className="text-xs">Searching locations across India...</span>
                              </div>
                            ) : destSuggestions.length > 0 ? (
                              destSuggestions.map((dest, idx) => {
                                const isSelected =
                                  destination?.id === dest.id ||
                                  destination?.name?.toLowerCase() === dest.name?.toLowerCase();
                                const isSameAsOrigin =
                                  pickupLocation && isSameLocation(dest.name, pickupLocation);
                                const isCurated = Boolean(dest.isCurated || dest.raw);

                                return (
                                  <button
                                    key={dest.id || idx}
                                    type="button"
                                    disabled={isSameAsOrigin}
                                    onClick={() => handleSelectDestination(dest.raw || dest)}
                                    className={`w-full text-left p-2 rounded-lg flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                                      isSameAsOrigin
                                        ? "opacity-40 border border-dashed border-rose-300 dark:border-rose-900 cursor-not-allowed"
                                        : isSelected
                                        ? "bg-[var(--fjb-orange-soft)] border border-[var(--fjb-orange)] text-[var(--fjb-orange)] font-bold"
                                        : "hover:bg-slate-100 dark:hover:bg-[#1B2735] text-[var(--fjb-text)] border border-transparent"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      {isCurated && (dest.image || dest.raw?.image) ? (
                                        <div className="w-8 h-8 rounded-md overflow-hidden shrink-0 bg-slate-900 border border-[var(--fjb-border)]">
                                          <DestinationImage
                                            src={dest.image || dest.raw?.image}
                                            alt={dest.name}
                                            aspectRatio="aspect-square"
                                          />
                                        </div>
                                      ) : (
                                        <div className="w-8 h-8 rounded-md bg-[var(--fjb-orange-soft)] text-[var(--fjb-orange)] flex items-center justify-center shrink-0">
                                          <MapPin className="w-4 h-4" />
                                        </div>
                                      )}

                                      <div className="min-w-0 flex-1">
                                        <strong className="font-heading font-bold text-xs truncate block">
                                          {dest.name}
                                        </strong>
                                        <span className="text-[10px] text-slate-400 block truncate">
                                          {dest.detail || dest.state || "Custom Location"}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {isCurated && (
                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                          Curated
                                        </span>
                                      )}
                                      {isSelected && (
                                        <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[var(--fjb-orange)] text-white">
                                          Selected
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })
                            ) : (
                              <div className="text-center py-4 space-y-2">
                                <p className="text-xs text-slate-400">
                                  No locations found matching "{destSearchQuery}".
                                </p>
                                {destSearchQuery.trim() && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSelectDestination({
                                        id: `custom-${destSearchQuery.trim().toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
                                        name: destSearchQuery.trim(),
                                        state: "Custom Destination",
                                        isCustom: true,
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-[var(--fjb-orange)] text-white font-bold text-xs cursor-pointer"
                                  >
                                    Use "{destSearchQuery.trim()}" as Destination
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Row 2: EXACTLY THREE DATE & TIME INPUTS (NO END TIME) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="fjb-schedule-card">
                    <div className="w-7 h-7 rounded-lg bg-[var(--fjb-secondary)] dark:bg-[#0E1824] text-[var(--fjb-text)] flex items-center justify-center shrink-0 border border-[var(--fjb-border)]">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <div className="fjb-picker-slot">
                      <CustomDatePicker
                        id="journey-start-date"
                        label="Start Date"
                        value={tripStartDate}
                        onChange={(val) => {
                          if (onChangeTripStartDate) onChangeTripStartDate(val);
                          if (tripEndDate && val > tripEndDate && onChangeTripEndDate) {
                            onChangeTripEndDate(val);
                          }
                        }}
                        placeholder="Select start date"
                      />
                    </div>
                  </div>

                  <div className="fjb-schedule-card">
                    <div className="w-7 h-7 rounded-lg bg-[var(--fjb-secondary)] dark:bg-[#0E1824] text-[var(--fjb-text)] flex items-center justify-center shrink-0 border border-[var(--fjb-border)]">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <div className="fjb-picker-slot">
                      <CustomDatePicker
                        id="journey-end-date"
                        label="End Date"
                        value={tripEndDate}
                        minDate={tripStartDate}
                        onChange={(val) => {
                          if (onChangeTripEndDate) onChangeTripEndDate(val);
                        }}
                        placeholder="Select end date"
                      />
                    </div>
                  </div>

                  <div className="fjb-schedule-card">
                    <div className="w-7 h-7 rounded-lg bg-[var(--fjb-secondary)] dark:bg-[#0E1824] text-[var(--fjb-text)] flex items-center justify-center shrink-0 border border-[var(--fjb-border)]">
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                    <div className="fjb-picker-slot">
                      <CustomTimePicker
                        id="journey-pickup-time"
                        label="Start Time"
                        value={tripTime}
                        onChange={(val) => {
                          if (onChangeTripTime) onChangeTripTime(val);
                        }}
                        placeholder="Select time"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT 5 COLS: YOUR FLEET CARD (Vehicle Image, Name, ONLY 4 Seats, Price) */}
              <div className="xl:col-span-5 relative flex flex-col" ref={fleetDropdownRef}>
                <div className="flex-1 rounded-xl bg-[var(--fjb-card)] dark:bg-[var(--fjb-secondary)] border border-[var(--fjb-orange)]/70 p-3.5 flex flex-col gap-3 shadow-xs">
                  {/* Top Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-extrabold text-sm text-[var(--fjb-text)]">
                      Your Fleet
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setIsFleetDropdownOpen((prev) => !prev);
                        setIsDestDropdownOpen(false);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--fjb-orange)] hover:underline cursor-pointer"
                    >
                      <span>Change Fleet</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Fleet Body: Fills remaining card height cleanly with no awkward gap */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsFleetDropdownOpen((prev) => !prev);
                      setIsDestDropdownOpen(false);
                    }}
                    className="flex-1 w-full rounded-xl bg-[var(--fjb-bg)] dark:bg-[#0E1824] border border-[var(--fjb-border)] p-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-[var(--fjb-orange)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-20 h-14 rounded-lg overflow-hidden bg-white dark:bg-[#080F1A] border border-[var(--fjb-border)] shrink-0 flex items-center justify-center">
                        {selectedVehicle ? (
                          <VehicleCardImage
                            vehicleId={selectedVehicle.id}
                            vehicleName={selectedVehicle.name}
                            className="w-full h-full object-contain p-0.5"
                          />
                        ) : (
                          <Car className="w-5 h-5 text-slate-400" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <strong className="font-heading font-extrabold text-sm sm:text-[15px] text-[var(--fjb-text)] truncate block">
                          {selectedVehicle?.name || "Hatchback"}
                        </strong>
                        <div className="flex items-center gap-1.5 mt-1 text-xs font-medium text-[var(--fjb-text-muted)]">
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span>{formattedSeats}</span>
                        </div>
                      </div>
                    </div>

                    <span className="px-3.5 py-1.5 rounded-full bg-[var(--fjb-orange)] text-white font-heading font-extrabold text-xs sm:text-sm shrink-0">
                      {vehiclePriceDisplay || `₹${selectedVehicle?.pricePerKm || 33}/km`}
                    </span>
                  </button>
                </div>

                {/* Fleet Selection Dropdown */}
                <AnimatePresence>
                  {isFleetDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="absolute top-full mt-2 right-0 left-0 sm:left-auto sm:w-[440px] z-50 p-3.5 bg-[var(--fjb-card)] border border-[var(--fjb-border)] rounded-2xl shadow-2xl max-h-[420px] overflow-y-auto space-y-2 scrollbar-thin"
                    >
                      <div className="px-1 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--fjb-text-muted)] border-b border-[var(--fjb-border)] flex items-center justify-between">
                        <span>Available Fleet Models ({fleetItems.length})</span>
                        <span>Per-Km Rate</span>
                      </div>

                      <div className="space-y-1.5">
                        {fleetItems.map((vehicle) => {
                          const isSelected =
                            (vehicle.id && vehicle.id === selectedVehicle?.id) ||
                            vehicle.name === selectedVehicle?.name;
                          const rate = vehicle.pricePerKm || vehicle.backendRatePerKm || 19;

                          return (
                            <button
                              key={vehicle.id || vehicle.name}
                              type="button"
                              onClick={() => {
                                if (onSelectVehicle) onSelectVehicle(vehicle.id);
                                setIsFleetDropdownOpen(false);
                              }}
                              className={`w-full text-left p-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-[var(--fjb-orange-soft)] border border-[var(--fjb-orange)] text-[var(--fjb-text)]"
                                  : "bg-[var(--fjb-bg)] dark:bg-[#1B2735] hover:border-[var(--fjb-orange)]/40 text-[var(--fjb-text)] border border-[var(--fjb-border)]"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-16 aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#080F1A] border border-[var(--fjb-border)]">
                                  <VehicleCardImage
                                    vehicleId={vehicle.id}
                                    vehicleName={vehicle.name}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="font-heading font-bold text-sm text-[var(--fjb-text)] truncate block">
                                    {vehicle.name}
                                  </span>
                                  <span className="text-[11px] text-[var(--fjb-text-muted)] inline-flex items-center gap-1 mt-0.5">
                                    <Users className="w-3 h-3" />
                                    {vehicle.seats || "4 Seats"}
                                  </span>
                                </div>
                              </div>

                              <span
                                className={`text-xs font-heading font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                                  isSelected
                                    ? "bg-[var(--fjb-orange)] text-white"
                                    : "bg-[var(--fjb-orange-soft)] text-[var(--fjb-orange)]"
                                }`}
                              >
                                ₹{rate}/km
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {onToggleFleetGallery && !hasHomepageSelectedFleet && (
                        <div className="pt-2 border-t border-[var(--fjb-border)] text-center">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleFleetGallery();
                              setIsFleetDropdownOpen(false);
                            }}
                            className="text-xs font-bold text-[var(--fjb-orange)] hover:underline cursor-pointer"
                          >
                            {showFleetGallery ? "Close Fleet Grid View" : "View all vehicle models & gallery →"}
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* ======================================================
                2. HORIZONTAL SIGHTSEEING CONTAINER
               ====================================================== */}
            <div id="fjb-sightseeing-section" className="space-y-3 scroll-mt-24">
              <div
                onClick={() => setIsSightseeingPanelOpen((prev) => !prev)}
                className={`relative overflow-hidden rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 transition-colors cursor-pointer select-none flex flex-col sm:flex-row items-center justify-between gap-4 ${
                  isDragOverZone
                    ? "border-[var(--fjb-orange)] bg-[var(--fjb-orange)]/10"
                    : "border-[var(--fjb-orange)]/25 bg-[var(--fjb-orange-soft)]/70 dark:bg-[var(--fjb-orange-soft)] hover:border-[var(--fjb-orange)]/50"
                }`}
              >
                {/* Subtle Static Route & Mountain Illustration (Desktop) */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 260 72"
                  className="pointer-events-none hidden md:block absolute right-48 bottom-0 h-16 w-64 text-orange-300/60 dark:text-slate-600/50"
                  fill="none"
                >
                  <path
                    d="M0 72 Q55 46 110 60 T215 48 Q240 46 260 66 L260 72 Z"
                    fill="currentColor"
                    fillOpacity="0.25"
                  />
                  <path
                    d="M28 24 Q90 62 155 44 T230 38"
                    stroke="#FF6B00"
                    strokeOpacity="0.55"
                    strokeWidth="1.6"
                    strokeDasharray="4 5"
                    strokeLinecap="round"
                  />
                  <circle cx="28" cy="22" r="3.5" fill="#FF6B00" fillOpacity="0.8" />
                </svg>

                <div className="relative z-10 flex items-center gap-3.5 text-center sm:text-left">
                  <span className="w-10 h-10 rounded-full bg-[var(--fjb-card)] dark:bg-[#1B2735] border border-[var(--fjb-orange)]/25 text-[var(--fjb-orange)] flex items-center justify-center shrink-0">
                    <BinocularsIcon className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="font-heading font-bold text-sm text-[var(--fjb-text)]">
                      {isDragOverZone ? "Drop stop here to add to your journey!" : "Add Sightseeing Stops"}
                    </h3>
                    <p className="text-xs text-[var(--fjb-text-muted)] mt-0.5">
                      Discover and add popular places along your route.
                    </p>
                  </div>
                </div>

                <span className="relative z-10 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--fjb-card)] dark:bg-[#1B2735] border border-[var(--fjb-orange)]/45 text-[var(--fjb-orange)] font-heading font-bold text-xs shadow-2xs shrink-0">
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>{isSightseeingPanelOpen ? "Hide Sightseeing" : "Browse Sightseeing"}</span>
                </span>
              </div>

              {/* EXPANDABLE DESTINATION SIGHTSEEING STOPS PANEL (Preserved) */}
              <AnimatePresence>
                {isSightseeingPanelOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="p-4 sm:p-5 rounded-xl border border-[var(--fjb-border)] bg-[var(--fjb-bg)] dark:bg-[#0E1824] space-y-4 overflow-hidden"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[var(--fjb-border)] pb-3">
                      <div>
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[var(--fjb-orange)] mb-0.5">
                          Explore & Add Stops
                        </span>
                        <h4 className="font-heading font-extrabold text-sm sm:text-base text-[var(--fjb-text)] uppercase">
                          EXPLORE {destination?.name ? destination.name.toUpperCase() : "DESTINATION"}
                        </h4>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsSightseeingPanelOpen(false)}
                        className="self-end sm:self-center px-2.5 py-1 rounded-lg text-xs font-bold text-[var(--fjb-text-muted)] hover:text-[var(--fjb-text)] cursor-pointer bg-[var(--fjb-card)] border border-[var(--fjb-border)]"
                      >
                        Close
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={stopSearchQuery}
                        onChange={(e) => setStopSearchQuery(e.target.value)}
                        placeholder={`Search sightseeing stops in ${destination?.name || "destination"}...`}
                        className="w-full px-3.5 py-2 rounded-lg bg-[var(--fjb-card)] border border-[var(--fjb-border)] text-xs font-semibold text-[var(--fjb-text)] placeholder-slate-400 focus:outline-none focus:border-[var(--fjb-orange)]"
                      />

                      {sightseeingCategories.length > 2 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {sightseeingCategories.map((cat) => {
                            const isActive = stopCategoryFilter === cat.id;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setStopCategoryFilter(cat.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-heading font-semibold transition-colors shrink-0 cursor-pointer ${
                                  isActive
                                    ? "bg-[var(--fjb-orange)] text-white"
                                    : "bg-[var(--fjb-card)] text-[var(--fjb-text-muted)] border border-[var(--fjb-border)]"
                                }`}
                              >
                                {cat.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {filteredSightseeingStops.length > 0 ? (
                        filteredSightseeingStops.map((stop) => {
                          const isAdded = isStopSelected(stop.id, stop.name);
                          return (
                            <div
                              key={stop.id}
                              className={`p-3 rounded-xl border flex flex-col justify-between bg-[var(--fjb-card)] ${
                                isAdded
                                  ? "border-[var(--fjb-green)]"
                                  : "border-[var(--fjb-border)]"
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="relative h-24 w-full rounded-lg overflow-hidden bg-slate-900">
                                  <DestinationImage
                                    src={stop.image}
                                    alt={stop.alt || stop.name}
                                    aspectRatio="aspect-auto"
                                    className="w-full h-full object-cover"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                                  <div className="absolute bottom-1.5 left-2 right-2 text-white">
                                    <h5 className="font-heading font-bold text-xs truncate">
                                      {stop.name}
                                    </h5>
                                  </div>
                                </div>
                                <p className="text-[11px] text-[var(--fjb-text-muted)] line-clamp-2">
                                  {stop.description}
                                </p>
                              </div>

                              <div className="pt-2 mt-2 border-t border-[var(--fjb-border)] flex items-center justify-between">
                                {isAdded ? (
                                  <>
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--fjb-green)]">
                                      <Check className="w-3 h-3" />
                                      <span>Added</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveStop(stop.id)}
                                      className="text-[10px] text-slate-400 hover:text-rose-500 font-semibold cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <span className="text-[10px] text-[var(--fjb-text-muted)]">
                                      {stop.distance || "Optional stop"}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleAddSightseeingStop(stop)}
                                      className="px-2.5 py-1 rounded-lg bg-[var(--fjb-orange)] text-white font-bold text-xs cursor-pointer"
                                    >
                                      + Add Stop
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="col-span-full py-6 text-center text-xs text-[var(--fjb-text-muted)]">
                          No sightseeing stops found for {destination?.name || "this destination"}.
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* ======================================================
                3. ACTION BUTTONS (+ Add Major City | + Add Stop)
               ====================================================== */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setIsPrimaryModalOpen(true)}
                className="h-11 px-4 rounded-xl bg-[var(--fjb-orange)] hover:brightness-95 text-white font-heading font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Building2 className="w-4 h-4" />
                <span>+ Add Major City</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAddingInlineStop(true)}
                className={`h-11 px-4 rounded-xl border font-heading font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isAddingInlineStop
                    ? "bg-[var(--fjb-orange)] text-white border-[var(--fjb-orange)]"
                    : "bg-[var(--fjb-card)] dark:bg-[var(--fjb-secondary)] hover:border-[var(--fjb-orange)]/60 border-[var(--fjb-border)] text-[var(--fjb-text)]"
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>{customStopsCount > 0 ? "+ Add Another Stop" : "+ Add Stop"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          4. SEPARATE WHITE ITINERARY CONTAINER
         ======================================================== */}
      <div
        id="fjb-itinerary-section"
        className="scroll-mt-24 w-full rounded-2xl bg-[var(--fjb-card)] border border-[var(--fjb-border)] p-4 sm:p-6 shadow-[var(--fjb-shadow)] space-y-3.5"
      >
        {/* Header Row with Counters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-[var(--fjb-orange-soft)] text-[var(--fjb-orange)] flex items-center justify-center shrink-0">
              <Route className="w-4 h-4" />
            </span>
            <h3 className="font-heading font-extrabold text-sm sm:text-base text-[var(--fjb-text)]">
              Stops in Itinerary
            </h3>
          </div>

          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--fjb-orange-soft)] border border-[var(--fjb-orange)]/20 text-xs font-bold text-[var(--fjb-text)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--fjb-orange)] text-white text-[10px] font-extrabold">
                {primaryStopsCount}
              </span>
              <span>Primary Stops</span>
            </span>
            <span className="text-[var(--fjb-orange)]/40 font-normal">|</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--fjb-orange)] text-white text-[10px] font-extrabold">
                {customStopsCount}
              </span>
              <span>Custom Stops</span>
            </span>
          </div>
        </div>

        {/* Timeline Sequence */}
        <div className="space-y-2.5">
          {/* Initial Pickup Location Card */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--fjb-green-soft)] border border-[var(--fjb-green)]/25">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-full bg-[var(--fjb-green)] text-white flex items-center justify-center font-heading font-extrabold text-xs shrink-0">
                1
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--fjb-green)] text-white mb-0.5">
                  Origin
                </span>
                <strong className="font-heading font-extrabold text-xs sm:text-sm text-[var(--fjb-text)] truncate block">
                  {pickupLocation || "Pickup Location"}
                </strong>
                <span className="text-[11px] text-[var(--fjb-text-muted)] block truncate">
                  Doorstep Chauffeur Pickup
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--fjb-card)] dark:bg-[#080F1A] border border-[var(--fjb-green)]/45 text-[var(--fjb-green)] font-heading font-bold text-xs shrink-0">
              <Flag className="w-3.5 h-3.5" />
              <span>Start Point</span>
            </span>
          </div>

          {/* Primary Destination Card */}
          {destination && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--fjb-orange-soft)] border border-[var(--fjb-orange)]/25">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-full bg-[var(--fjb-orange)] text-white flex items-center justify-center font-heading font-extrabold text-xs shrink-0">
                  2
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--fjb-orange)] text-white mb-0.5">
                    Primary Destination
                  </span>
                  <strong className="font-heading font-extrabold text-xs sm:text-sm text-[var(--fjb-text)] truncate block">
                    {destination.name}{destination.state ? `, ${destination.state}` : ""}
                  </strong>
                  <span className="text-[11px] text-[var(--fjb-text-muted)] block truncate">
                    {isCalculatingDistance
                      ? "Calculating road distance..."
                      : totalDistanceKm
                      ? `${totalDistanceKm} km road distance`
                      : destination.distance || "Verified Outstation Route"}
                    {destination.duration ? ` · ${destination.duration}` : ""}
                  </span>
                </div>
              </div>

              <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[var(--fjb-card)] dark:bg-[#080F1A] border border-[var(--fjb-orange)]/40 text-[var(--fjb-orange)] font-heading font-bold text-xs shrink-0">
                Main Destination
              </span>
            </div>
          )}

          {/* Added Stops (with Drag & Drop, Rename, Reorder & Remove) */}
          <AnimatePresence mode="popLayout">
            {selectedStops.map((stop, idx) => {
              const stopNumber = (destination ? 3 : 2) + idx;
              const isPrimary = stop.isPrimary;
              const isItemDragged = draggedItemIndex === idx;
              const isItemDragOver = dragOverItemIndex === idx;
              const isEditingThisStop = editingStopId === stop.id;

              return (
                <motion.div
                  key={stop.id || `stop-${idx}`}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  draggable={!isEditingThisStop}
                  onDragStart={(e) => {
                    setDraggedItemIndex(idx);
                    e.dataTransfer.setData("text/plain", idx.toString());
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverItemIndex !== idx) setDragOverItemIndex(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverItemIndex === idx) setDragOverItemIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggedItemIndex(null);
                    setDragOverItemIndex(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (draggedItemIndex !== null && draggedItemIndex !== idx) {
                      handleReorder(draggedItemIndex, idx);
                    }
                    setDraggedItemIndex(null);
                    setDragOverItemIndex(null);
                  }}
                  className={`flex items-start gap-2.5 w-full ${isItemDragged ? "opacity-40" : "opacity-100"}`}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center font-heading font-extrabold text-xs shrink-0 mt-1.5 bg-[var(--fjb-secondary)] border border-[var(--fjb-border)] text-[var(--fjb-text)]">
                    {stopNumber}
                  </div>

                  <div
                    className={`flex-1 min-w-0 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      isItemDragOver
                        ? "border-[var(--fjb-orange)] bg-[var(--fjb-orange-soft)]"
                        : isPrimary
                        ? "bg-[var(--fjb-orange-soft)] border-[var(--fjb-orange)]/25"
                        : "bg-[var(--fjb-secondary)] border-[var(--fjb-border)]"
                    }`}
                  >
                    {isEditingThisStop ? (
                      <div className="flex-1 min-w-0 flex items-center gap-1.5">
                        <input
                          ref={stopEditInputRef}
                          type="text"
                          value={editingStopName}
                          onChange={(e) => setEditingStopName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveStopName(stop.id);
                            } else if (e.key === "Escape") {
                              setEditingStopId(null);
                            }
                          }}
                          className="flex-1 py-1 px-2 rounded-lg bg-[var(--fjb-card)] border border-[var(--fjb-orange)] text-xs font-semibold text-[var(--fjb-text)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveStopName(stop.id)}
                          className="px-2 py-1 rounded-lg bg-[var(--fjb-orange)] text-white font-bold text-xs cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingStopId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {stop.image && (
                          <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-[var(--fjb-border)] bg-slate-900">
                            <DestinationImage
                              src={stop.image}
                              alt={stop.alt || stop.name}
                              aspectRatio="aspect-square"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <span
                            className={`text-[10px] font-bold block uppercase tracking-wider ${
                              isPrimary ? "text-[var(--fjb-orange)]" : "text-[var(--fjb-text-muted)]"
                            }`}
                          >
                            {isPrimary ? "Primary Destination" : stop.categoryName || (stop.isCustom ? "Custom Stop" : "Sightseeing Stop")}
                          </span>
                          <strong
                            onClick={() => handleStartEditingStop(stop)}
                            className="font-heading font-bold text-xs sm:text-sm text-[var(--fjb-text)] truncate block hover:text-[var(--fjb-orange)] cursor-pointer"
                            title="Click to rename stop"
                          >
                            {stop.name}
                          </strong>
                        </div>
                      </div>
                    )}

                    {!isEditingThisStop && (
                      <div className="flex items-center gap-1 shrink-0">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => (onMoveStopUp ? onMoveStopUp(idx) : handleReorder(idx, idx - 1))}
                            className="w-6 h-6 rounded-lg bg-[var(--fjb-card)] border border-[var(--fjb-border)] text-[var(--fjb-text-muted)] hover:text-[var(--fjb-orange)] flex items-center justify-center text-xs cursor-pointer"
                            title="Move Up"
                          >
                            ↑
                          </button>
                        )}
                        {idx < selectedStops.length - 1 && (
                          <button
                            type="button"
                            onClick={() => (onMoveStopDown ? onMoveStopDown(idx) : handleReorder(idx, idx + 1))}
                            className="w-6 h-6 rounded-lg bg-[var(--fjb-card)] border border-[var(--fjb-border)] text-[var(--fjb-text-muted)] hover:text-[var(--fjb-orange)] flex items-center justify-center text-xs cursor-pointer"
                            title="Move Down"
                          >
                            ↓
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveStop(stop.id)}
                          className="w-6 h-6 rounded-lg bg-[var(--fjb-card)] border border-[var(--fjb-border)] text-slate-400 hover:text-rose-500 flex items-center justify-center text-xs cursor-pointer"
                          title="Remove Stop"
                        >
                          ×
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* INLINE CUSTOM STOP CREATION SLOT */}
          <AnimatePresence>
            {isAddingInlineStop && (
              <InlineCustomStopInput
                slotLetter={getTimelineLetter(2 + selectedStops.length)}
                primaryWaypoints={
                  primaryWaypoints.length > 0
                    ? primaryWaypoints
                    : [pickupLocation, destination?.name]
                }
                currentDestination={destination}
                pickupLocation={pickupLocation}
                existingStops={selectedStops}
                onSelectStop={(newStop) => {
                  if (onAddStop) onAddStop(newStop);
                  setIsAddingInlineStop(false);
                }}
                onCancel={() => setIsAddingInlineStop(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ========================================================
          5. ADD PRIMARY DESTINATION / MAJOR CITY MODAL (Preserved)
         ======================================================== */}
      <AnimatePresence>
        {isPrimaryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="bg-[var(--fjb-card)] rounded-2xl border border-[var(--fjb-border)] shadow-2xl w-full max-w-lg p-6 max-h-[85vh] flex flex-col space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--fjb-border)] pb-3">
                <div>
                  <span className="text-[10px] font-bold text-[var(--fjb-orange)] uppercase tracking-wider font-heading block">
                    Expand Your Route
                  </span>
                  <h4 className="font-heading font-extrabold text-lg text-[var(--fjb-text)]">
                    Add Major Primary Destination
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPrimaryModalOpen(false);
                    setModalSearchQuery("");
                  }}
                  className="w-8 h-8 rounded-full bg-[var(--fjb-secondary)] text-[var(--fjb-text-muted)] hover:text-[var(--fjb-text)] flex items-center justify-center cursor-pointer"
                  title="Close"
                >
                  ×
                </button>
              </div>

              <input
                type="text"
                value={modalSearchQuery}
                onChange={(e) => setModalSearchQuery(e.target.value)}
                placeholder="Search city or destination (e.g. Mangalore, Chennai, Kochi)..."
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--fjb-bg)] border border-[var(--fjb-border)] text-xs font-semibold text-[var(--fjb-text)] placeholder-slate-400 focus:outline-none focus:border-[var(--fjb-orange)]"
              />

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[50vh]">
                {availablePrimaryDestinations.filter(
                  (d) =>
                    !modalSearchQuery.trim() ||
                    d.name.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()) ||
                    (d.state && d.state.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()))
                ).length > 0 ? (
                  availablePrimaryDestinations
                    .filter(
                      (d) =>
                        !modalSearchQuery.trim() ||
                        d.name.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()) ||
                        (d.state && d.state.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()))
                    )
                    .map((dest) => {
                      const isSameAsOrigin = pickupLocation && isSameLocation(dest, pickupLocation);
                      return (
                        <div
                          key={dest.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                            isSameAsOrigin
                              ? "opacity-50 border-dashed border-rose-300"
                              : "bg-[var(--fjb-secondary)] border-[var(--fjb-border)]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-slate-900 border border-[var(--fjb-border)]">
                              <DestinationImage
                                src={dest.image}
                                alt={dest.alt || dest.name}
                                aspectRatio="aspect-square"
                              />
                            </div>
                            <div className="min-w-0">
                              <strong className="font-heading font-bold text-sm text-[var(--fjb-text)] truncate block">
                                {dest.name}
                              </strong>
                              <span className="text-xs text-[var(--fjb-text-muted)] block truncate">
                                {dest.state || "South India"} · {dest.duration || "2-3 Days"}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddPrimaryDestination(dest);
                              setModalSearchQuery("");
                            }}
                            disabled={isSameAsOrigin}
                            className={`px-3.5 py-1.5 rounded-xl font-heading font-bold text-xs cursor-pointer shrink-0 ${
                              isSameAsOrigin
                                ? "bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
                                : "bg-[var(--fjb-orange)] text-white"
                            }`}
                          >
                            {isSameAsOrigin ? "Origin" : "+ Add Stop"}
                          </button>
                        </div>
                      );
                    })
                ) : modalSearchQuery.trim() ? (
                  <div className="p-4 text-center space-y-3 bg-[var(--fjb-orange-soft)] rounded-xl border border-[var(--fjb-orange)]/25">
                    <p className="text-xs text-[var(--fjb-text)] font-semibold">
                      Add "{modalSearchQuery.trim()}" as a custom destination
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddPrimaryDestination({
                          id: `custom-${modalSearchQuery.trim().toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
                          name: modalSearchQuery.trim(),
                          state: "Custom Destination",
                          isPrimary: true,
                        });
                        setModalSearchQuery("");
                      }}
                      className="px-4 py-2 rounded-xl bg-[var(--fjb-orange)] text-white font-bold text-xs cursor-pointer"
                    >
                      + Add "{modalSearchQuery.trim()}" to Route
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--fjb-text-muted)] text-center py-6">
                    All major primary destinations have been added to your route!
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
