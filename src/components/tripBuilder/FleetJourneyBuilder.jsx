import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import DestinationImage from "../common/DestinationImage.jsx";
import { DESTINATIONS } from "../../data/destinations.js";
import { isSameLocation } from "../../services/routeValidation.service.ts";
import { searchPlaces, POPULAR_DESTINATIONS } from "../../services/places.service.js";
import InlineCustomStopInput from "./InlineCustomStopInput.jsx";
import CustomDatePicker from "../common/CustomDatePicker.jsx";
import CustomTimePicker from "../common/CustomTimePicker.jsx";
import VehicleCardImage from "../fleets/VehicleCardImage.jsx";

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

/**
 * FleetJourneyBuilder
 * 
 * Central full-width workspace for outstation journey planning.
 * Includes:
 * 1. Pickup Origin with inline editing and presets (First Row)
 * 2. Primary Destination searchable dropdown (First Row)
 * 3. Select Your Fleet dropdown with thumbnails and per-km pricing (First Row)
 * 4. Travel Schedule (Start Date, End Date, Pickup Time) (Second Row)
 * 5. Drag & Drop Stop Zone with clickable Destination Sightseeing Stops Panel (Third Row)
 * 6. Quick Action buttons (+ Add Major City, + Add Stop)
 * 7. Destination Spotlight Summary card
 * 8. Interactive itinerary timeline (Stops in Itinerary with A, B, C... markers)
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
  // Live distance and route props
  totalDistanceKm = 0,
  legs = [],
  isCalculatingDistance = false,
  distanceError = "",
  onRetryCalculateDistance,
}) {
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

  // Fleet dropdown state
  const [isFleetDropdownOpen, setIsFleetDropdownOpen] = useState(false);
  const fleetDropdownRef = useRef(null);

  // Point A Pickup inline editing state
  const [isEditingPickup, setIsEditingPickup] = useState(false);
  const [pickupInput, setPickupInput] = useState(pickupLocation || "");
  const [pickupError, setPickupError] = useState("");
  const pickupInputRef = useRef(null);

  // Custom stop renaming state
  const [editingStopId, setEditingStopId] = useState(null);
  const [editingStopName, setEditingStopName] = useState("");
  const stopEditInputRef = useRef(null);

  // Reset sightseeing panel search and category when destination changes
  useEffect(() => {
    setStopSearchQuery("");
    setStopCategoryFilter("all");
  }, [destination?.id]);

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

  // Outside click listener for destination & fleet dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (destDropdownRef.current && !destDropdownRef.current.contains(e.target)) {
        setIsDestDropdownOpen(false);
      }
      if (fleetDropdownRef.current && !fleetDropdownRef.current.contains(e.target)) {
        setIsFleetDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keep pickupInput in sync with external prop
  useEffect(() => {
    if (!isEditingPickup) {
      setPickupInput(pickupLocation || "");
      setPickupError("");
    }
  }, [pickupLocation, isEditingPickup]);

  // Focus pickup input when edit mode opens
  useEffect(() => {
    if (isEditingPickup && pickupInputRef.current) {
      pickupInputRef.current.focus();
      pickupInputRef.current.select();
    }
  }, [isEditingPickup]);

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

  const handleSavePickup = () => {
    setPickupError("");
    const trimmed = pickupInput.trim();
    if (!trimmed) {
      setPickupError("Please enter a valid pickup address.");
      return;
    }

    if (destination && isSameLocation(trimmed, destination)) {
      setPickupError(
        `Pickup origin cannot be the same as destination (${destination.name}). Please enter a different pickup point.`
      );
      return;
    }

    if (onChangePickupLocation) {
      onChangePickupLocation(trimmed);
    }
    setIsEditingPickup(false);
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
    setIsEditingPickup(false);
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

  // Available other primary destinations to add as extra stops
  const availablePrimaryDestinations = DESTINATIONS.filter(
    (d) =>
      (!destination || d.id !== destination.id) &&
      !selectedStops.some((s) => s.id === d.id || s.name?.toLowerCase() === d.name?.toLowerCase())
  );

  // Filtered list for Primary Destination dropdown
  const filteredAllDestinations = DESTINATIONS.filter((d) => {
    if (!destSearchQuery.trim()) return true;
    const q = destSearchQuery.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      (d.state && d.state.toLowerCase().includes(q)) ||
      (d.tagline && d.tagline.toLowerCase().includes(q)) ||
      (d.categories && d.categories.some((c) => c.toLowerCase().includes(q)))
    );
  });

  // Count primary destinations vs custom stops
  const primaryStopsCount = (destination ? 1 : 0) + selectedStops.filter((s) => s.isPrimary).length;
  const customStopsCount = selectedStops.filter((s) => !s.isPrimary).length;

  const getTimelineLetter = (index) => {
    return String.fromCharCode(65 + index);
  };

  const handleAddPrimaryDestination = (primaryDest) => {
    if (pickupLocation && isSameLocation(primaryDest, pickupLocation)) {
      alert(`Cannot add ${primaryDest.name} because it matches your pickup origin (${pickupLocation.split(",")[0]}).`);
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

  // Show all available fleet models from Firestore/service
  const fleetItems = fleets.length > 0 ? fleets : [selectedVehicle].filter(Boolean);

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
      className={`w-full bg-white dark:bg-[#0E1A29] p-5 sm:p-7 rounded-3xl border transition-all duration-200 shadow-xl space-y-6 relative overflow-visible ${
        isDragOverZone
          ? "border-orange ring-2 ring-orange/40 bg-orange/5 dark:bg-[#152436]"
          : "border-[#E2E8F0] dark:border-[#1E2E42]"
      }`}
    >
      {/* ========================================================
          1. HEADER (Title & Reset)
         ======================================================== */}
      <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E2E42] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange animate-pulse" />
            <h2 className="font-heading font-extrabold text-xl sm:text-2xl uppercase tracking-wider text-charcoal dark:text-white">
              MY JOURNEY
            </h2>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-orange block font-heading mt-0.5">
            Personalized Outstation Route
          </span>
        </div>

        {selectedStops.length > 0 && (
          <button
            type="button"
            onClick={onClearAllStops}
            className="text-xs text-slate-400 hover:text-red-500 transition-colors cursor-pointer font-medium px-2.5 py-1.5 rounded-lg hover:bg-red-500/10 border border-slate-200 dark:border-slate-800"
          >
            Clear Stops
          </button>
        )}
      </div>

      {/* ========================================================
          2. FIRST ROW: [ PICKUP ORIGIN ] [ PRIMARY DESTINATION ] [ SELECT YOUR FLEET ]
         ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">

        {/* ------------------------------------------------------
            FIELD 1: PICKUP ORIGIN (Point A)
           ------------------------------------------------------ */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
            Pickup Origin
          </label>

          <div className="p-2.5 rounded-2xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 shadow-xs transition-all">
            {isEditingPickup ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Edit Pickup Address
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPickupInput(pickupLocation || "");
                      setPickupError("");
                      setIsEditingPickup(false);
                    }}
                    className="text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    ref={pickupInputRef}
                    type="text"
                    value={pickupInput}
                    onChange={(e) => {
                      setPickupInput(e.target.value);
                      setPickupError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSavePickup();
                      } else if (e.key === "Escape") {
                        setIsEditingPickup(false);
                      }
                    }}
                    placeholder="Enter pickup address / city..."
                    className="flex-1 py-1.5 px-3 rounded-xl bg-white dark:bg-[#07111F] border border-emerald-500/40 text-xs font-semibold text-charcoal dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                  <button
                    type="button"
                    onClick={handleSavePickup}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-bold text-xs shadow-xs cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                </div>

                {pickupError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {pickupError}
                  </p>
                )}

                {/* Quick Presets */}
                <div className="pt-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Quick Pick:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {POPULAR_PICKUPS.slice(0, 4).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleSelectPickupPreset(preset)}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#0E1A29] border border-emerald-500/20 text-slate-600 dark:text-slate-300 hover:bg-emerald-500/10 hover:text-emerald-600 cursor-pointer font-medium transition-colors"
                      >
                        {preset.split(",")[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2.5">
                <div
                  onClick={() => setIsEditingPickup(true)}
                  className="min-w-0 flex-1 overflow-hidden cursor-pointer group flex items-center gap-2.5"
                  title="Click to edit pickup origin"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-heading font-extrabold text-xs shadow-sm shrink-0">
                    A
                  </div>
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <strong className={`font-heading font-bold text-xs sm:text-sm truncate block group-hover:text-emerald-600 transition-colors ${
                      pickupLocation ? "text-charcoal dark:text-white" : "text-slate-400 font-normal italic"
                    }`}>
                      {pickupLocation || "Enter pickup origin (e.g. Bangalore)"}
                    </strong>
                    <span className="text-[10px] text-slate-400 block truncate">
                      Doorstep Chauffeur Pickup
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingPickup(true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] uppercase tracking-wider cursor-pointer transition-colors shrink-0"
                >
                  {pickupLocation ? "Change" : "Set"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ------------------------------------------------------
            FIELD 2: PRIMARY DESTINATION DROPDOWN (Point B)
           ------------------------------------------------------ */}
        <div className="space-y-1.5 relative" ref={destDropdownRef}>
          <label className="text-[11px] font-bold uppercase tracking-wider text-orange block">
            Primary Destination
          </label>

          {/* Trigger Button */}
          <button
            type="button"
            onClick={() => {
              setDestError("");
              setIsDestDropdownOpen((prev) => !prev);
              setIsFleetDropdownOpen(false);
            }}
            className={`w-full p-2.5 rounded-2xl border text-left transition-all duration-150 flex items-center justify-between gap-2.5 cursor-pointer select-none shadow-xs ${
              isDestDropdownOpen
                ? "bg-white dark:bg-[#0E1A29] border-orange ring-2 ring-orange/20 shadow-md"
                : destination
                ? "bg-orange/5 dark:bg-orange/10 border-orange/30 hover:border-orange/60"
                : "bg-[#F5F7FA] dark:bg-[#152436] border-slate-200 dark:border-slate-800 hover:border-orange/50"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
              {destination ? (
                <>
                  <div className="w-8 h-8 rounded-lg bg-orange text-white flex items-center justify-center font-heading font-extrabold text-xs shadow-sm shrink-0">
                    B
                  </div>
                  {destination.image && (
                    <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-orange/30 bg-slate-900 hidden sm:block">
                      <DestinationImage
                        src={destination.image}
                        alt={destination.alt || destination.name}
                        aspectRatio="aspect-square"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-1.5">
                      <strong className="font-heading font-bold text-xs sm:text-sm text-charcoal dark:text-white truncate block">
                        {destination.name}{destination.state ? `, ${destination.state}` : ""}
                      </strong>
                      {destination.isCustom && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-orange/15 text-orange shrink-0">
                          Custom
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                      {isCalculatingDistance ? "Calculating road distance..." : totalDistanceKm ? `${totalDistanceKm} km road distance` : destination.distance || "Distance calculated dynamically"}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center font-heading font-extrabold text-xs shrink-0">
                    B
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 font-medium">
                      Choose or type any destination
                    </span>
                    <span className="text-[10px] text-orange font-semibold block">
                      Search any city, town, attraction, or enter custom place
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-orange/15 text-orange">
                {destination ? "Change" : "Select"}
              </span>
              <svg
                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                  isDestDropdownOpen ? "rotate-180 text-orange" : ""
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </button>

          {/* Destination Dropdown Popup Menu */}
          <AnimatePresence>
            {isDestDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute top-full mt-2 left-0 right-0 z-50 p-3 bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42] rounded-2xl shadow-2xl max-h-[380px] flex flex-col space-y-2.5 overflow-hidden"
              >
                {/* Search Box */}
                <div className="relative shrink-0">
                  <input
                    ref={destSearchInputRef}
                    type="text"
                    value={destSearchQuery}
                    onChange={(e) => {
                      setDestSearchQuery(e.target.value);
                      setDestError("");
                    }}
                    placeholder="Type ANY destination (e.g. Coorg, Chennai, Kochi, Taj West End)..."
                    className="w-full pl-8 pr-7 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#07111F] border border-[#E2E8F0] dark:border-[#1E2E42] text-xs font-semibold text-charcoal dark:text-white placeholder-slate-400 focus:outline-none focus:border-orange focus:ring-1 focus:ring-orange"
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
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-charcoal dark:hover:text-white text-xs cursor-pointer"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>

                {destError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 px-1">
                    {destError}
                  </p>
                )}

                {/* Destinations Scrollable Options */}
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 scrollbar-thin">
                  {isSearchingDest ? (
                    <div className="py-6 flex flex-col items-center justify-center space-y-2 text-slate-400">
                      <div className="w-5 h-5 border-2 border-orange border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs">Searching locations across India...</span>
                    </div>
                  ) : destSuggestions.length > 0 ? (
                    destSuggestions.map((dest, idx) => {
                      const isSelected =
                        destination?.id === dest.id ||
                        destination?.name?.toLowerCase() === dest.name?.toLowerCase();
                      const isSameAsOrigin = pickupLocation && isSameLocation(dest.name, pickupLocation);
                      const isCurated = Boolean(dest.isCurated || dest.raw);

                      return (
                        <button
                          key={dest.id || idx}
                          type="button"
                          disabled={isSameAsOrigin}
                          onClick={() => handleSelectDestination(dest.raw || dest)}
                          className={`w-full text-left p-2.5 rounded-xl flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                            isSameAsOrigin
                              ? "opacity-40 border border-dashed border-rose-300 dark:border-rose-900 bg-rose-50/20 cursor-not-allowed"
                              : isSelected
                              ? "bg-orange/15 border border-orange text-orange font-bold"
                              : "hover:bg-slate-50 dark:hover:bg-[#152436] text-charcoal dark:text-white border border-transparent"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            {isCurated && (dest.image || dest.raw?.image) ? (
                              <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-slate-900 border border-slate-200 dark:border-white/10">
                                <DestinationImage
                                  src={dest.image || dest.raw?.image}
                                  alt={dest.name}
                                  aspectRatio="aspect-square"
                                />
                              </div>
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-orange/10 text-orange dark:bg-orange/20 flex items-center justify-center text-sm shrink-0">
                                {dest.icon || "📍"}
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
                            {dest.isCustom && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-orange/15 text-orange">
                                Custom
                              </span>
                            )}
                            {isSelected && (
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-orange text-white">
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
                          className="px-3 py-1.5 rounded-xl bg-orange hover:bg-orangeLight text-white font-bold text-xs cursor-pointer shadow-xs transition-colors"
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

        {/* ------------------------------------------------------
            FIELD 3: SELECT YOUR FLEET DROPDOWN
           ------------------------------------------------------ */}
        <div className="space-y-1.5 relative" ref={fleetDropdownRef}>
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Select Your Fleet
            </label>
            {onToggleFleetGallery && !hasHomepageSelectedFleet && (
              <button
                type="button"
                onClick={onToggleFleetGallery}
                className="text-[10px] text-orange hover:underline font-bold cursor-pointer"
              >
                {showFleetGallery ? "Hide Grid" : "Fleet Gallery"}
              </button>
            )}
          </div>

          {/* Trigger Button - Medium Size with Visible Fleet Photo */}
          <button
            type="button"
            onClick={() => {
              setIsFleetDropdownOpen((prev) => !prev);
              setIsDestDropdownOpen(false);
            }}
            className={`w-full p-2 sm:p-2.5 rounded-2xl border text-left transition-all duration-150 flex items-center justify-between gap-2.5 cursor-pointer select-none shadow-xs group ${
              isFleetDropdownOpen
                ? "bg-white dark:bg-[#0E1A29] border-orange ring-2 ring-orange/20 shadow-md"
                : "bg-[#F5F7FA] dark:bg-[#152436] border-slate-200 dark:border-slate-800 hover:border-orange/50 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
              {/* Medium Vehicle Photo Preview */}
              <div className="w-16 h-10 sm:w-20 sm:h-12 aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center relative">
                {selectedVehicle ? (
                  <VehicleCardImage
                    vehicleId={selectedVehicle.id}
                    vehicleName={selectedVehicle.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-200 dark:bg-slate-700" />
                )}
              </div>

              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex items-center gap-1.5">
                  <strong className="font-heading font-bold text-xs sm:text-sm text-charcoal dark:text-white truncate block">
                    {selectedVehicle?.name || "Choose a vehicle"}
                  </strong>
                  {selectedVehicle?.seats && (
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-orange/10 dark:bg-orange/20 text-orange shrink-0">
                      {String(selectedVehicle.seats).replace(/seats?/i, "s").replace(/\+1/g, "")}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 block truncate">
                  Sanitized Executive Cab · AC
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-heading font-extrabold text-xs sm:text-sm text-orange">
                {vehiclePriceDisplay || `₹${selectedVehicle?.pricePerKm || 19}/km`}
              </span>
              <svg
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  isFleetDropdownOpen ? "rotate-180 text-orange" : ""
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </button>

          {/* Fleet Dropdown Popup Menu with Big Vehicle Photos & Details */}
          <AnimatePresence>
            {isFleetDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute top-full mt-2 right-0 left-0 sm:left-auto sm:w-[480px] md:w-[540px] z-50 p-3 sm:p-4 bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42] rounded-3xl shadow-2xl max-h-[460px] overflow-y-auto space-y-2.5 scrollbar-thin"
              >
                <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span>Available Fleet Models ({fleetItems.length})</span>
                  <span>Per-Km Rate</span>
                </div>

                <div className="space-y-2">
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
                        className={`w-full text-left p-2.5 rounded-xl flex items-center justify-between gap-3 transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? "bg-orange/15 border-2 border-orange shadow-sm text-charcoal dark:text-white"
                            : "bg-slate-50/70 dark:bg-[#152436]/60 hover:bg-orange/5 hover:border-orange/40 text-charcoal dark:text-white border border-slate-200/60 dark:border-slate-800"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Medium Vehicle Photograph in Dropdown Option */}
                          <div className="w-20 sm:w-24 aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs relative">
                            <VehicleCardImage
                              vehicleId={vehicle.id}
                              vehicleName={vehicle.name}
                              className="w-full h-full object-cover"
                            />
                            {isSelected && (
                              <div className="absolute top-1 left-1 bg-orange text-white text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded shadow-xs">
                                Selected
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-heading font-extrabold text-sm sm:text-base text-charcoal dark:text-white truncate">
                                {vehicle.name}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                                {vehicle.seats || "4+1 Seats"}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                              AC Executive · Sanitized · Chauffeur
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate mt-0.5">
                              Ideal for outstation & round-trips
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span
                            className={`text-xs sm:text-sm font-heading font-extrabold px-2.5 py-1 rounded-xl ${
                              isSelected
                                ? "bg-orange text-white shadow-xs"
                                : "bg-slate-200/70 dark:bg-slate-800 text-orange font-bold"
                            }`}
                          >
                            ₹{rate}/km
                          </span>
                          {isSelected ? (
                            <span className="text-[10px] font-bold text-orange flex items-center gap-0.5">
                              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                              Active
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-slate-400 group-hover:text-orange">
                              Select →
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {onToggleFleetGallery && !hasHomepageSelectedFleet && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleFleetGallery();
                        setIsFleetDropdownOpen(false);
                      }}
                      className="text-xs font-bold text-orange hover:underline cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                      </svg>
                      {showFleetGallery ? "Close Fleet Grid View" : "View all vehicle models & gallery →"}
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>

      {/* ========================================================
          3. SECOND ROW: [ START DATE ] [ END DATE ] [ PICKUP TIME ]
         ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        {/* Start Date */}
        <div>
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
            placeholder="Start Date"
          />
        </div>

        {/* End Date */}
        <div>
          <CustomDatePicker
            id="journey-end-date"
            label="End Date"
            value={tripEndDate}
            minDate={tripStartDate}
            onChange={(val) => {
              if (onChangeTripEndDate) onChangeTripEndDate(val);
            }}
            placeholder="End Date"
          />
        </div>

        {/* Pickup Time */}
        <div>
          <CustomTimePicker
            id="journey-pickup-time"
            label="Pickup Time"
            value={tripTime}
            onChange={(val) => {
              if (onChangeTripTime) onChangeTripTime(val);
            }}
            placeholder="Time"
          />
        </div>

      </div>

      {/* ========================================================
          4. THIRD ROW: [ DRAG & DROP ANY NEARBY STOP HERE ] & ACTIONS
         ======================================================== */}
      <div className="space-y-3">
        {/* Dashed Drop Zone with Click-to-Explore Feature */}
        <div
          onClick={() => setIsSightseeingPanelOpen((prev) => !prev)}
          className={`p-4 sm:p-5 rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer select-none flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left group ${
            isDragOverZone
              ? "border-orange bg-orange/10 text-orange scale-[1.01] shadow-md ring-2 ring-orange/30"
              : isSightseeingPanelOpen
              ? "border-orange bg-orange/5 dark:bg-[#132238]/60 shadow-xs"
              : "border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#07111F] hover:border-orange/60 hover:bg-orange/5"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
              isSightseeingPanelOpen || isDragOverZone
                ? "bg-orange text-white shadow-sm"
                : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-orange group-hover:text-white"
            }`}>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <div>
              <p className="font-heading font-bold text-xs sm:text-sm text-charcoal dark:text-white group-hover:text-orange transition-colors">
                {isDragOverZone
                  ? "Drop stop here to add to your journey!"
                  : "Click or drop any nearby stop here"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isSightseeingPanelOpen
                  ? `Browsing sightseeing stops for ${destination?.name || "destination"} (click to collapse)`
                  : `Click to browse & add authentic sightseeing spots for ${destination?.name || "your trip"}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-heading font-bold px-3 py-1 rounded-xl bg-orange/15 text-orange flex items-center gap-1 group-hover:bg-orange group-hover:text-white transition-colors">
              <span>{isSightseeingPanelOpen ? "Hide Stops" : "Browse Sightseeing"}</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-200 ${isSightseeingPanelOpen ? "rotate-180" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </div>
        </div>

        {/* ========================================================
            EXPANDABLE DESTINATION SIGHTSEEING STOPS PANEL
           ======================================================== */}
        <AnimatePresence>
          {isSightseeingPanelOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="p-4 sm:p-5 rounded-2xl border border-orange/30 bg-orange/5 dark:bg-[#0A1422] space-y-4 overflow-hidden"
            >
              {/* Panel Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-orange/15 pb-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-orange/15 text-orange text-[10px] font-bold uppercase tracking-wider mb-1">
                    <span>Explore & Add Stops</span>
                  </div>
                  <h3 className="font-heading font-extrabold text-base sm:text-lg text-charcoal dark:text-white uppercase tracking-tight">
                    EXPLORE {destination?.name ? destination.name.toUpperCase() : "DESTINATION"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Available sightseeing stops for {destination?.name || "this trip"}. Click <strong>+ Add Stop</strong> to include in itinerary.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSightseeingPanelOpen(false)}
                  className="self-end sm:self-center px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-charcoal dark:hover:text-white cursor-pointer bg-white/60 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                >
                  Close
                </button>
              </div>

              {/* Search Box & Category Filters */}
              <div className="space-y-2.5">
                <div className="relative">
                  <input
                    type="text"
                    value={stopSearchQuery}
                    onChange={(e) => setStopSearchQuery(e.target.value)}
                    placeholder={`Search sightseeing stops in ${destination?.name || "destination"} (e.g. falls, temple, viewpoint)...`}
                    className="w-full pl-8 pr-7 py-2 rounded-xl bg-white dark:bg-[#07111F] border border-orange/20 text-xs font-semibold text-charcoal dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange/30"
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
                  {stopSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setStopSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-charcoal dark:hover:text-white text-xs cursor-pointer"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>

                {sightseeingCategories.length > 2 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                    {sightseeingCategories.map((cat) => {
                      const isActive = stopCategoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setStopCategoryFilter(cat.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-heading font-semibold transition-all shrink-0 cursor-pointer ${
                            isActive
                              ? "bg-orange text-white shadow-xs"
                              : "bg-white dark:bg-[#0E1A29] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange/40"
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Stops Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {filteredSightseeingStops.length > 0 ? (
                  filteredSightseeingStops.map((stop) => {
                    const isAdded = isStopSelected(stop.id, stop.name);

                    return (
                      <div
                        key={stop.id}
                        className={`p-3 rounded-xl border transition-all flex flex-col justify-between bg-white dark:bg-[#0E1A29] ${
                          isAdded
                            ? "border-emerald-500/50 ring-1 ring-emerald-500/30 shadow-xs"
                            : "border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange/40 shadow-xs"
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="relative h-24 w-full rounded-lg overflow-hidden bg-slate-900 shrink-0">
                            <DestinationImage
                              src={stop.image}
                              alt={stop.alt || stop.name}
                              aspectRatio="aspect-auto"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                            {stop.distance && (
                              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white font-mono text-[9px] font-semibold">
                                {stop.distance}
                              </span>
                            )}

                            {stop.categoryName && (
                              <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[9px] font-medium">
                                {stop.categoryName}
                              </span>
                            )}

                            <div className="absolute bottom-1.5 left-2 right-2 text-white">
                              <h4 className="font-heading font-bold text-xs truncate">
                                {stop.name}
                              </h4>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {stop.description}
                          </p>

                          {stop.highlights && stop.highlights.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {stop.highlights.slice(0, 2).map((h, i) => (
                                <span
                                  key={i}
                                  className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 truncate max-w-[120px]"
                                >
                                  • {h}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-2 mt-2 border-t border-slate-100 dark:border-[#1E2E42] flex items-center justify-between">
                          {isAdded ? (
                            <>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-heading font-bold inline-flex items-center gap-1">
                                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                                <span>Added</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoveStop(stop.id)}
                                className="text-[10px] text-slate-400 hover:text-red-500 font-semibold cursor-pointer px-1.5 py-0.5"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-[10px] text-slate-400 font-medium">
                                Optional stop
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAddSightseeingStop(stop)}
                                className="px-3 py-1 rounded-lg bg-orange hover:bg-orangeLight active:scale-[0.98] text-white font-heading font-bold text-xs shadow-xs transition-all inline-flex items-center gap-1 cursor-pointer"
                              >
                                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <line x1="12" y1="5" x2="12" y2="19" />
                                  <line x1="5" y1="12" x2="19" y2="12" />
                                </svg>
                                <span>Add Stop</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-span-full py-6 text-center text-xs text-slate-400">
                    No sightseeing stops matching "{stopSearchQuery}" in {destination?.name || "destination"}.
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Action Buttons Row */}
        <div className="flex items-center gap-3 pt-1">
          {/* + Add Major City */}
          <button
            type="button"
            onClick={() => setIsPrimaryModalOpen(true)}
            className="flex-1 py-2.5 px-4 rounded-xl bg-orange/10 hover:bg-orange/20 border border-orange/30 text-orange font-heading font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
          >
            <span>+ Add Major City</span>
          </button>

          {/* + Add Stop */}
          <button
            type="button"
            onClick={() => setIsAddingInlineStop(true)}
            className={`flex-1 py-2.5 px-4 rounded-xl border font-heading font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
              isAddingInlineStop
                ? "bg-orange text-white border-orange shadow-md shadow-orange/25"
                : "bg-slate-100 dark:bg-[#152436] hover:bg-slate-200 dark:hover:bg-[#1E2E42] border-[#E2E8F0] dark:border-[#1E2E42] text-slate-700 dark:text-slate-200"
            }`}
          >
            <span>{customStopsCount > 0 ? "+ Add Another Stop" : "+ Add Stop"}</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          5. DESTINATION SUMMARY CARD
         ======================================================== */}
      {destination && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42] shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-16 h-14 sm:w-20 sm:h-16 rounded-xl overflow-hidden shrink-0 bg-slate-900 border border-orange/20 shadow-xs">
              <DestinationImage
                src={destination.image}
                alt={destination.alt || destination.name}
                aspectRatio="aspect-auto"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange px-2 py-0.5 rounded-md bg-orange/10">
                  {destination.tagline || "Verified Outstation Route"}
                </span>
              </div>
              <h3 className="font-heading font-extrabold text-sm sm:text-base text-charcoal dark:text-white truncate">
                {destination.name}, {destination.state}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                {destination.description || destination.overview}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-semibold shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FA] dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42] text-charcoal dark:text-white flex items-center gap-1.5">
              <span className="text-slate-400 font-medium">Duration:</span>
              <span>{destination.duration || "Trip Duration"}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FA] dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42] text-charcoal dark:text-white flex items-center gap-1.5">
              <span className="text-slate-400 font-medium">Distance:</span>
              <span>{destination.distance || "Distance"}</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          6. STOPS IN ITINERARY
         ======================================================== */}
      <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E2E42] space-y-4">
        
        {/* Stops Counter Subheading */}
        <div className="flex items-center justify-between text-xs">
          <span className="font-heading font-bold uppercase tracking-wider text-charcoal dark:text-white">
            Stops in Itinerary
          </span>
          <span className="font-mono font-bold text-orange px-2 py-0.5 rounded-full bg-orange/10">
            {primaryStopsCount} Primary + {customStopsCount} Custom Stops
          </span>
        </div>

        {/* Timeline Sequence */}
        <div className="space-y-2.5">
          
          {/* POINT A: Pickup Point Summary Row */}
          <div className="flex items-center gap-2.5 sm:gap-3 p-3 rounded-2xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 shadow-xs">
            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-heading font-extrabold text-xs shrink-0 shadow-xs">
              A
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                Origin
              </span>
              <strong className="font-heading font-bold text-xs sm:text-sm text-charcoal dark:text-white truncate block">
                {pickupLocation || "Pickup Location"}
              </strong>
              <span className="text-[10px] text-slate-400 block truncate">
                Doorstep Chauffeur Pickup
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
              Start Point
            </span>
          </div>

          {/* POINT B: Primary Destination Summary Row */}
          {destination && (
            <div className="flex items-center gap-2.5 sm:gap-3 p-3 rounded-2xl bg-orange/5 dark:bg-orange/10 border border-orange/20 shadow-xs">
              <div className="w-8 h-8 rounded-full bg-orange text-white flex items-center justify-center font-heading font-extrabold text-xs shrink-0 shadow-xs">
                B
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange block">
                  Primary Destination
                </span>
                <strong className="font-heading font-bold text-xs sm:text-sm text-charcoal dark:text-white truncate block">
                  {destination.name}, {destination.state}
                </strong>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                  {destination.duration} · {destination.distance}
                </span>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-orange/15 text-orange shrink-0">
                Main Destination
              </span>
            </div>
          )}

          {/* ADDED STOPS (Sightseeing Stops & Custom Stops with Drag & Drop & Inline Renaming) */}
          <AnimatePresence mode="popLayout">
            {selectedStops.map((stop, idx) => {
              const stopLetter = getTimelineLetter(2 + idx);
              const isPrimary = stop.isPrimary;
              const isItemDragged = draggedItemIndex === idx;
              const isItemDragOver = dragOverItemIndex === idx;
              const isEditingThisStop = editingStopId === stop.id;

              return (
                <motion.div
                  key={stop.id || `stop-${idx}`}
                  layout
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  draggable={!isEditingThisStop}
                  onDragStart={(e) => {
                    setDraggedItemIndex(idx);
                    e.dataTransfer.setData("text/plain", idx.toString());
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverItemIndex !== idx) {
                      setDragOverItemIndex(idx);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverItemIndex === idx) {
                      setDragOverItemIndex(null);
                    }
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
                    } else {
                      const jsonStr = e.dataTransfer.getData("application/json");
                      if (jsonStr) {
                        try {
                          const newStop = JSON.parse(jsonStr);
                          if (newStop && onAddStop) onAddStop(newStop);
                        } catch {}
                      }
                    }
                    setDraggedItemIndex(null);
                    setDragOverItemIndex(null);
                  }}
                  className={`flex items-start gap-2.5 sm:gap-3 w-full transition-opacity duration-150 ${
                    isItemDragged ? "opacity-40" : "opacity-100"
                  }`}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center font-heading font-extrabold text-xs shrink-0 mt-1 bg-slate-100 dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42] text-charcoal dark:text-white shadow-xs">
                    {stopLetter}
                  </div>

                  <div
                    className={`flex-1 min-w-0 p-2.5 sm:p-3 rounded-2xl border flex items-center justify-between gap-2 group transition-all ${
                      isItemDragOver
                        ? "border-orange bg-orange/10 shadow-md ring-2 ring-orange/30"
                        : isPrimary
                        ? "bg-orange/5 dark:bg-orange/10 border-orange/20"
                        : "bg-[#F5F7FA] dark:bg-[#152436] border-[#E2E8F0] dark:border-white/5 hover:border-orange/30 shadow-xs"
                    }`}
                  >
                    {!isEditingThisStop && (
                      <span
                        className="text-slate-400 group-hover:text-orange text-xs select-none cursor-grab shrink-0 px-0.5"
                        title="Drag to reorder stop"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                          <circle cx="9" cy="6" r="1.5" />
                          <circle cx="15" cy="6" r="1.5" />
                          <circle cx="9" cy="12" r="1.5" />
                          <circle cx="15" cy="12" r="1.5" />
                          <circle cx="9" cy="18" r="1.5" />
                          <circle cx="15" cy="18" r="1.5" />
                        </svg>
                      </span>
                    )}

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
                          className="flex-1 py-1 px-2 rounded-lg bg-white dark:bg-[#07111F] border border-orange text-xs font-semibold text-charcoal dark:text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveStopName(stop.id)}
                          className="px-2 py-1 rounded-lg bg-orange text-white font-bold text-xs cursor-pointer flex items-center justify-center"
                          title="Save"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingStopId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-[#0E1A29] text-slate-500 text-xs cursor-pointer flex items-center justify-center"
                          title="Cancel"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
                        {stop.image && (
                          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-white/10 bg-slate-900">
                            <DestinationImage
                              src={stop.image}
                              alt={stop.alt || stop.name}
                              aspectRatio="aspect-square"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[10px] font-bold block truncate uppercase tracking-wider ${
                                isPrimary ? "text-orange" : "text-slate-400"
                              }`}
                            >
                              {isPrimary ? "Primary Destination" : stop.categoryName || (stop.isCustom ? "Custom Stop" : "Sightseeing Stop")}
                            </span>
                            {stop.distanceKm > 0 && (
                              <span className="text-[9px] font-mono font-bold text-orange px-1.5 py-0.5 rounded bg-orange/15 shrink-0">
                                +{stop.distanceKm} km leg
                              </span>
                            )}
                          </div>
                          <strong
                            onClick={() => handleStartEditingStop(stop)}
                            className="font-heading font-bold text-xs sm:text-sm text-charcoal dark:text-white truncate block hover:text-orange cursor-pointer"
                            title="Click to rename stop"
                          >
                            {stop.name}
                          </strong>
                        </div>
                      </div>
                    )}

                    {/* Reorder, Rename & Remove Actions */}
                    {!isEditingThisStop && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditingStop(stop)}
                          className="w-6 h-6 rounded-lg bg-slate-200/70 dark:bg-[#0E1A29] text-slate-500 hover:text-orange flex items-center justify-center text-[10px] sm:text-xs transition-colors cursor-pointer"
                          title="Rename Stop"
                        >
                          <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>

                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onMoveStopUp
                                ? onMoveStopUp(idx)
                                : handleReorder(idx, idx - 1)
                            }
                            className="w-6 h-6 rounded-lg bg-slate-200/70 dark:bg-[#0E1A29] text-slate-600 dark:text-slate-300 hover:text-orange flex items-center justify-center text-[10px] sm:text-xs transition-colors cursor-pointer"
                            title="Move Stop Up"
                          >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                            </svg>
                          </button>
                        )}

                        {idx < selectedStops.length - 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onMoveStopDown
                                ? onMoveStopDown(idx)
                                : handleReorder(idx, idx + 1)
                            }
                            className="w-6 h-6 rounded-lg bg-slate-200/70 dark:bg-[#0E1A29] text-slate-600 dark:text-slate-300 hover:text-orange flex items-center justify-center text-[10px] sm:text-xs transition-colors cursor-pointer"
                            title="Move Stop Down"
                          >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onRemoveStop(stop.id)}
                          className="w-6 h-6 rounded-lg bg-slate-200/70 dark:bg-[#0E1A29] text-slate-400 hover:text-red-500 flex items-center justify-center text-[10px] sm:text-xs transition-colors cursor-pointer"
                          title="Remove Stop"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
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
          5. ADD PRIMARY DESTINATION / MAJOR CITY MODAL
         ======================================================== */}
      <AnimatePresence>
        {isPrimaryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-[#0E1A29] rounded-3xl border border-[#E2E8F0] dark:border-[#1E2E42] shadow-2xl w-full max-w-lg p-6 max-h-[85vh] flex flex-col space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1E2E42] pb-3">
                <div>
                  <span className="text-[10px] font-bold text-orange uppercase tracking-wider font-heading block">
                    Expand Your Route
                  </span>
                  <h4 className="font-heading font-extrabold text-lg text-charcoal dark:text-white">
                    Add Major Primary Destination
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPrimaryModalOpen(false);
                    setModalSearchQuery("");
                  }}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#152436] text-slate-400 hover:text-charcoal dark:hover:text-white flex items-center justify-center cursor-pointer"
                  title="Close"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Search Box in Modal */}
              <div className="relative">
                <input
                  type="text"
                  value={modalSearchQuery}
                  onChange={(e) => setModalSearchQuery(e.target.value)}
                  placeholder="Search city or destination (e.g. Mangalore, Chennai, Kochi)..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#07111F] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-charcoal dark:text-white placeholder-slate-400 focus:outline-none focus:border-orange"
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
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[50vh]">
                {availablePrimaryDestinations.filter((d) =>
                  !modalSearchQuery.trim() ||
                  d.name.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()) ||
                  (d.state && d.state.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()))
                ).length > 0 ? (
                  availablePrimaryDestinations
                    .filter((d) =>
                      !modalSearchQuery.trim() ||
                      d.name.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()) ||
                      (d.state && d.state.toLowerCase().includes(modalSearchQuery.toLowerCase().trim()))
                    )
                    .map((dest) => {
                      const isSameAsOrigin = pickupLocation && isSameLocation(dest, pickupLocation);
                      return (
                        <div
                          key={dest.id}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                            isSameAsOrigin
                              ? "opacity-50 border-dashed border-rose-300 dark:border-rose-900 bg-rose-50/20"
                              : "bg-[#F5F7FA] dark:bg-[#152436] border-[#E2E8F0] dark:border-white/5 hover:border-orange/40"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-slate-900 border border-slate-200 dark:border-white/10">
                              <DestinationImage
                                src={dest.image}
                                alt={dest.alt || dest.name}
                                aspectRatio="aspect-square"
                              />
                            </div>
                            <div className="min-w-0">
                              <strong className="font-heading font-bold text-sm text-charcoal dark:text-white truncate block">
                                {dest.name}
                              </strong>
                              <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                                {dest.state || "South India"} · {dest.duration || "2-3 Days"} · {dest.distance || ""}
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
                            className={`px-3.5 py-1.5 rounded-xl font-heading font-bold text-xs shadow-sm cursor-pointer shrink-0 ${
                              isSameAsOrigin
                                ? "bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
                                : "bg-orange hover:bg-orangeLight text-white"
                            }`}
                          >
                            {isSameAsOrigin ? "Origin" : "+ Add Stop"}
                          </button>
                        </div>
                      );
                    })
                ) : modalSearchQuery.trim() ? (
                  <div className="p-4 text-center space-y-3 bg-orange/5 rounded-2xl border border-orange/20">
                    <p className="text-xs text-charcoal dark:text-white font-semibold">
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
                      className="px-4 py-2 rounded-xl bg-orange hover:bg-orangeLight text-white font-bold text-xs shadow-sm cursor-pointer"
                    >
                      + Add "{modalSearchQuery.trim()}" to Route
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-6">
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
