import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MapPin,
  Calendar,
  ArrowRight,
  Zap,
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  LocateFixed,
  Loader2,
  ChevronDown,
  Phone,
} from "lucide-react";
import { usePageSEO } from "../hooks/usePageSEO";
import { reverseGeocodeCoordinates } from "../services/cityTrip.service";
import { searchPlaces } from "../services/places.service";
import { calculateRouteLegs } from "../services/route.service";
import { calculateFareWithGST } from "../utils/fareCalculation";
import { useFleetPricing } from "../services/fleet.service";
import Navbar from "../../Navbar.jsx";
import NatureAtmosphere from "../components/common/NatureAtmosphere.jsx";
import { LINKS } from "../../index.js";

// Helper: Format Date to YYYY-MM-DD
function formatDate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function TripEntryPage() {
  const navigate = useNavigate();

  usePageSEO({
    title: "Every Journey Begins With a Destination — Zenera Trips",
    description:
      "Plan your trip, choose your vehicle, and travel to your favorite places with Zenera Trips.",
    robots: "index, follow",
    canonical: "https://zenera-trips.web.app/",
  });

  // Authoritative Fleet System
  const { fleets } = useFleetPricing();

  const availableFleets = useMemo(() => {
    return (fleets || []).filter((f) => f.available !== false);
  }, [fleets]);

  // Date constants
  const todayStr = useMemo(() => formatDate(new Date()), []);
  const tomorrowStr = useMemo(() => {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    return formatDate(t);
  }, []);

  // Form State
  const [startingLocation, setStartingLocation] = useState("");
  const [destination, setDestination] = useState("");
  const [travelDate, setTravelDate] = useState(tomorrowStr);
  const [returnDate, setReturnDate] = useState("");
  const [isLocating, setIsLocating] = useState(false);

  // Intermediate Places
  const [showPlaces, setShowPlaces] = useState(false);
  const [places, setPlaces] = useState([]); // [{ id, name }]

  // Autocomplete UI States
  const [pickupSuggestions, setPickupSuggestions] = useState([]);
  const [showPickupDropdown, setShowPickupDropdown] = useState(false);
  const [destSuggestions, setDestSuggestions] = useState([]);
  const [showDestDropdown, setShowDestDropdown] = useState(false);
  const [formError, setFormError] = useState("");

  // Refs
  const pickupRef = useRef(null);
  const destRef = useRef(null);
  const pickupAbortRef = useRef(null);
  const destAbortRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (pickupRef.current && !pickupRef.current.contains(e.target)) {
        setShowPickupDropdown(false);
      }
      if (destRef.current && !destRef.current.contains(e.target)) {
        setShowDestDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Starting Location Autocomplete
  const handlePickupChange = (value) => {
    setStartingLocation(value);
    setFormError("");

    if (pickupAbortRef.current) {
      pickupAbortRef.current.abort();
    }

    if (!value || value.trim().length < 2) {
      setPickupSuggestions([]);
      setShowPickupDropdown(false);
      return;
    }

    const abortController = new AbortController();
    pickupAbortRef.current = abortController;

    searchPlaces(value, { signal: abortController.signal })
      .then((results) => {
        if (!abortController.signal.aborted) {
          setPickupSuggestions(results || []);
          setShowPickupDropdown((results || []).length > 0);
        }
      })
      .catch(() => {
        // ignore aborted errors
      });
  };

  // Destination Autocomplete
  const handleDestChange = (value) => {
    setDestination(value);
    setFormError("");

    if (destAbortRef.current) {
      destAbortRef.current.abort();
    }

    if (!value || value.trim().length < 2) {
      setDestSuggestions([]);
      setShowDestDropdown(false);
      return;
    }

    const abortController = new AbortController();
    destAbortRef.current = abortController;

    searchPlaces(value, { signal: abortController.signal })
      .then((results) => {
        if (!abortController.signal.aborted) {
          setDestSuggestions(results || []);
          setShowDestDropdown((results || []).length > 0);
        }
      })
      .catch(() => {
        // ignore aborted errors
      });
  };

  // Detect Location Helper
  const handleDetectLocation = () => {
    const manualEntry = "Could not detect your pickup city. Please enter your starting location.";
    if (!navigator.geolocation) {
      setFormError(manualEntry);
      return;
    }
    setIsLocating(true);
    setFormError("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { city, state } = await reverseGeocodeCoordinates(coords.latitude, coords.longitude, false);
          setStartingLocation([city, state].filter(Boolean).join(", "));
        } catch {
          setFormError(manualEntry);
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        setFormError(manualEntry);
      },
      { timeout: 7000 }
    );
  };

  // Places Helpers
  const handleAddPlace = () => {
    setPlaces((prev) => [
      ...prev,
      { id: `stop-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`, name: "" },
    ]);
  };

  const handleRemovePlace = (index) => {
    setPlaces((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleMovePlaceUp = (index) => {
    if (index <= 0) return;
    setPlaces((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const handleMovePlaceDown = (index) => {
    if (index >= places.length - 1) return;
    setPlaces((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const handlePlaceChange = (index, value) => {
    setPlaces((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], name: value };
      return copy;
    });
  };

  // Route & Distance Calculation
  const isRoundTrip = Boolean(returnDate);

  const routeSummary = useMemo(() => {
    const origin = startingLocation.trim();
    const dest = destination.trim();
    if (!origin || !dest) return null;

    try {
      const validPlaces = places.map((p) => p.name.trim()).filter(Boolean);
      const itinerary = [
        origin,
        ...validPlaces,
        dest,
        ...(isRoundTrip ? [origin] : []),
      ];

      const res = calculateRouteLegs(itinerary);
      const rawDistanceKm = res.totalDistanceKm || 120;

      let days = 1;
      if (isRoundTrip && returnDate && travelDate) {
        const start = new Date(travelDate);
        const end = new Date(returnDate);
        const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        days = Math.max(1, diffDays + 1);
      }

      const activeVehicle = availableFleets[0] || { pricePerKm: 17, minKmPerDay: 300, dailyAllowance: 500 };
      const rate = activeVehicle.pricePerKm || 17;
      const billableKm = isRoundTrip ? Math.max(rawDistanceKm, days * (activeVehicle.minKmPerDay || 300)) : rawDistanceKm;
      const baseFare = Math.round(billableKm * rate);
      const fareBreakdown = calculateFareWithGST(baseFare, days * (activeVehicle.dailyAllowance || 500));

      return {
        totalDistanceKm: rawDistanceKm,
        billableKm,
        estimatedHours: (rawDistanceKm / 48).toFixed(1),
        days,
        estimatedFare: fareBreakdown.totalFare,
        orderedNames: itinerary,
      };
    } catch {
      return null;
    }
  }, [startingLocation, destination, places, travelDate, returnDate, isRoundTrip, availableFleets]);

  // Handle Find Trips Navigation to /book
  const handleFindTrips = (e) => {
    e.preventDefault();

    if (!startingLocation.trim()) {
      setFormError("Please enter your starting location.");
      return;
    }
    if (!destination.trim()) {
      setFormError("Please enter your destination.");
      return;
    }
    if (!travelDate) {
      setFormError("Please select your journey date.");
      return;
    }
    if (returnDate && returnDate < travelDate) {
      setFormError("Return date cannot be earlier than your journey date.");
      return;
    }

    const validPlacesList = places.map((p) => p.name.trim()).filter(Boolean);

    // URL Query Params
    const params = new URLSearchParams();
    params.set("pickup", startingLocation.trim());
    params.set("destination", destination.trim());
    params.set("startDate", travelDate);
    if (returnDate) {
      params.set("endDate", returnDate);
    }
    if (validPlacesList.length > 0) {
      params.set("stops", validPlacesList.join(","));
    }

    // Router State
    const activeVehicle = availableFleets[0] || { id: "sedan", name: "Sedan" };
    const statePayload = {
      pickupLocation: startingLocation.trim(),
      startLocation: startingLocation.trim(),
      destination: destination.trim(),
      startDate: travelDate,
      tripStartDate: travelDate,
      endDate: returnDate ? returnDate : travelDate,
      tripEndDate: returnDate ? returnDate : travelDate,
      isRoundTrip: Boolean(returnDate),
      selectedVehicleId: activeVehicle.id || "sedan",
      vehicleId: activeVehicle.id || "sedan",
      vehicleType: activeVehicle.name || "Sedan",
      vehicle: activeVehicle,
      stops: validPlacesList,
      places: validPlacesList,
      secondaryStops: validPlacesList.map((name) => ({ name })),
      estimatedDistanceKm: routeSummary?.billableKm || routeSummary?.totalDistanceKm || 0,
      estimatedFare: routeSummary?.estimatedFare || 0,
    };

    navigate(`/book?${params.toString()}`, { state: statePayload });
  };

  return (
    <div className="min-h-screen bg-[#F4F9FD] text-slate-900 selection:bg-[#FF6A00] selection:text-white relative font-sans">

      {/* =========================================================================
          SECTION 1: INTRODUCTORY LANDING PAGE (LOADS FIRST & INSTANTLY)
          ========================================================================= */}
      <section className="min-h-screen flex flex-col justify-between relative overflow-hidden">

        {/* Authentic Scenic Mountain Road Background */}
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-no-repeat"
            style={{
              backgroundImage: "url('/nature-road-highway.jpg')",
              backgroundPosition: "left bottom",
            }}
          />
        </div>

        {/* Dynamic Nature Animations: Drifting Clouds, Edge Falling Leaves, Tree Foliage Breeze */}
        <NatureAtmosphere />

        {/* 1. SINGLE UNIFIED HEADER (NAVBAR) */}
        <Navbar />

        {/* 2. MAIN CONTENT (LEFT HERO | RIGHT BOOKING CARD) */}
        <main className="relative z-10 flex-1 flex items-center max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full pt-24 sm:pt-28 pb-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center w-full">

            {/* LEFT HERO SECTION */}
            <div className="lg:col-span-6 xl:col-span-6 flex flex-col justify-start items-center text-center lg:items-start lg:text-left lg:-translate-y-14 xl:-translate-y-20 pt-1 lg:pt-0">
              {/* Orange Accent Bar */}
              <div className="w-12 sm:w-14 h-1.5 bg-[#FF6A00] rounded-full mb-3.5 sm:mb-5" />

              {/* Main Heading */}
              <h1 className="font-heading font-black text-[28px] sm:text-5xl lg:text-[54px] text-slate-950 tracking-tight leading-[1.15] sm:leading-[1.12] mb-2.5 sm:mb-3.5 drop-shadow-[0_1px_10px_rgba(255,255,255,0.85)]">
                Every Journey Begins
                <br />
                With a <span className="text-[#FF6A00] italic font-bold">Destination.</span>
              </h1>

              {/* Fleets Tagline */}
              <p className="font-heading font-semibold text-xs sm:text-base lg:text-lg text-slate-900 tracking-tight leading-snug mb-2 sm:mb-3.5 max-w-md lg:max-w-none drop-shadow-[0_1px_8px_rgba(255,255,255,0.85)]">
                Fleets for Every Journey –{" "}
                <span className="text-[#FF6A00] font-bold">
                  Sedan, SUV, Innova, Tempo Traveller &amp; Buses
                </span>
              </p>

              {/* Supporting Description */}
              <p className="text-xs sm:text-base text-slate-800 leading-relaxed font-medium max-w-sm sm:max-w-md drop-shadow-[0_1px_8px_rgba(255,255,255,0.85)]">
                Plan your trip, choose your vehicle, and travel to your favorite places with Zenera Trips.
              </p>
            </div>

            {/* RIGHT BOOKING CARD */}
            <div className="lg:col-span-6 xl:col-span-6 w-full flex justify-center lg:justify-end">
              <div className="w-full max-w-[440px] sm:max-w-[510px] mx-auto lg:mx-0 bg-white rounded-2xl sm:rounded-3xl border border-slate-100/90 shadow-[0_20px_50px_rgba(15,23,42,0.14)] p-4 sm:p-7 text-slate-800">

                {/* Header: "Plan Your Trip" + "⚡ Instant Booking" badge + "24/7 Travel Assistance" button */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-2.5 mb-3.5 sm:mb-5">
                  <h2 className="font-heading font-black text-xl sm:text-3xl text-slate-950 tracking-tight leading-none">
                    Plan Your <span className="text-[#FF6A00]">Trip</span>
                  </h2>
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#FFF4EC] border border-[#FFE2D1] text-[#FF6A00] text-[11px] sm:text-xs font-bold shrink-0">
                      <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#FF6A00] text-[#FF6A00]" />
                      <span>Instant Booking</span>
                    </div>
                    <a
                      href="tel:+919353739983"
                      className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#FFF4EC] hover:bg-[#FFE2D1] border border-[#FFE2D1] hover:border-[#FF6A00]/50 text-[#FF6A00] text-[11px] sm:text-xs font-bold transition-all duration-200 shadow-sm transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer shrink-0 group"
                      title="Call 24/7 Travel Assistance: +91 93537 39983"
                    >
                      <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#FF6A00] text-[#FF6A00] shrink-0 group-hover:rotate-12 transition-transform duration-200" />
                      <span>24/7 Travel Assistance</span>
                    </a>
                  </div>
                </div>

                <form onSubmit={handleFindTrips} className="space-y-2 sm:space-y-4">

                  {/* Form Error Alert */}
                  {formError && (
                    <div className="p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* ROW 1: STARTING LOCATION & DESTINATION */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3.5">

                    {/* Left: Starting Location */}
                    <div className="relative" ref={pickupRef}>
                      <label className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold text-slate-900 mb-0.5 sm:mb-1.5">
                        <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FF6A00] fill-[#FF6A00]" />
                        <span>Starting Location</span>
                      </label>

                      <div className="relative h-[38px] sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 bg-white flex items-center px-2.5 sm:px-3.5 gap-1.5 sm:gap-2 focus-within:border-[#FF6A00] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                        <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0 pointer-events-none" />
                        <input
                          type="text"
                          value={startingLocation}
                          onChange={(e) => handlePickupChange(e.target.value)}
                          onFocus={() => {
                            if (startingLocation.length > 1) setShowPickupDropdown(true);
                          }}
                          placeholder="Enter starting location"
                          className="w-full h-full text-slate-800 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-none bg-transparent"
                        />
                        {startingLocation ? (
                          <button
                            type="button"
                            onClick={() => setStartingLocation("")}
                            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                            aria-label="Clear starting location"
                          >
                            <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleDetectLocation}
                            title="Detect current location"
                            className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-orange-50 text-[#FF6A00] hover:bg-orange-100 text-[9px] sm:text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
                          >
                            {isLocating ? (
                              <Loader2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 animate-spin" />
                            ) : (
                              <LocateFixed className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            )}
                            <span>{isLocating ? "..." : "Detect"}</span>
                          </button>
                        )}
                      </div>

                      {/* Autocomplete Dropdown */}
                      {showPickupDropdown && pickupSuggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-30 max-h-44 overflow-y-auto">
                          {pickupSuggestions.map((item, idx) => (
                            <button
                              type="button"
                              key={idx}
                              onClick={() => {
                                setStartingLocation(item.name || item);
                                setShowPickupDropdown(false);
                              }}
                              className="w-full text-left px-3 py-1.5 sm:py-2 text-xs hover:bg-orange-50 flex items-center justify-between border-b border-slate-100 last:border-0 cursor-pointer"
                            >
                              <span className="font-semibold text-slate-800">{item.name || item}</span>
                              {item.detail && <span className="text-[10px] text-slate-400 truncate max-w-[110px]">{item.detail}</span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Right: Destination */}
                    <div className="relative" ref={destRef}>
                      <label className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold text-slate-900 mb-0.5 sm:mb-1.5">
                        <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FF6A00] fill-[#FF6A00]" />
                        <span>Destination</span>
                      </label>

                      <div className="relative h-[38px] sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 bg-white flex items-center px-2.5 sm:px-3.5 gap-1.5 sm:gap-2 focus-within:border-[#FF6A00] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                        <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0 pointer-events-none" />
                        <input
                          type="text"
                          value={destination}
                          onChange={(e) => handleDestChange(e.target.value)}
                          onFocus={() => {
                            if (destination.length > 1) setShowDestDropdown(true);
                          }}
                          placeholder="Enter destination"
                          className="w-full h-full text-slate-800 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-none bg-transparent"
                        />
                        {destination && (
                          <button
                            type="button"
                            onClick={() => setDestination("")}
                            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                            aria-label="Clear destination"
                          >
                            <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Autocomplete Dropdown */}
                      {showDestDropdown && destSuggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-30 max-h-44 overflow-y-auto">
                          {destSuggestions.map((item, idx) => (
                            <button
                              type="button"
                              key={idx}
                              onClick={() => {
                                setDestination(item.name || item);
                                setShowDestDropdown(false);
                              }}
                              className="w-full text-left px-3 py-1.5 sm:py-2 text-xs hover:bg-orange-50 flex items-center justify-between border-b border-slate-100 last:border-0 cursor-pointer"
                            >
                              <span className="font-semibold text-slate-800">{item.name || item}</span>
                              {item.detail && <span className="text-[10px] text-slate-400 truncate max-w-[110px]">{item.detail}</span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                  </div>

                  {/* Intermediate Stop Action Pill */}
                  <div className="flex items-center justify-between pt-0 sm:pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPlaces(!showPlaces);
                        if (!showPlaces && places.length === 0) handleAddPlace();
                      }}
                      className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-bold text-[#FF6A00] bg-orange-50 hover:bg-orange-100 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      <span>{showPlaces ? "Hide intermediate stops" : "Add intermediate stop"}</span>
                    </button>
                    {places.length > 0 && (
                      <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 bg-slate-100 px-1.5 sm:px-2 py-0.5 rounded-md">
                        {places.length} stop{places.length > 1 ? "s" : ""} added
                      </span>
                    )}
                  </div>

                  {/* Dynamic Places List */}
                  {showPlaces && (
                    <div className="space-y-1.5 p-2 bg-orange-50/50 rounded-xl border border-dashed border-[#FF6A00]/40 text-xs">
                      {places.map((place, idx) => (
                        <div key={place.id} className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-md bg-[#FF6A00] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={place.name}
                            onChange={(e) => handlePlaceChange(idx, e.target.value)}
                            placeholder={`Intermediate stop (e.g. Mysuru)`}
                            className="h-7 sm:h-8 w-full px-2 sm:px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                          />
                          <button type="button" onClick={() => handleMovePlaceUp(idx)} disabled={idx === 0} className="p-1 rounded bg-white text-slate-500 disabled:opacity-30 cursor-pointer">
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => handleMovePlaceDown(idx)} disabled={idx === places.length - 1} className="p-1 rounded bg-white text-slate-500 disabled:opacity-30 cursor-pointer">
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => handleRemovePlace(idx)} className="p-1 rounded text-red-500 hover:bg-red-50 cursor-pointer">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      <button type="button" onClick={handleAddPlace} className="text-[10px] sm:text-[11px] font-bold text-[#FF6A00] hover:underline block pt-0.5 sm:pt-1 cursor-pointer">
                        + Add another place
                      </button>
                    </div>
                  )}

                  {/* ROW 2: JOURNEY DATE & RETURN DATE */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3.5">

                    {/* Left: Journey Date */}
                    <div>
                      <label className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold text-slate-900 mb-0.5 sm:mb-1.5">
                        <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FF6A00]" />
                        <span>Journey Date</span>
                      </label>
                      <div className="relative h-[38px] sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 bg-white flex items-center px-2.5 sm:px-3.5 gap-1.5 sm:gap-2 focus-within:border-[#FF6A00] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                        <input
                          type="date"
                          min={todayStr}
                          value={travelDate}
                          onChange={(e) => setTravelDate(e.target.value)}
                          onClick={(e) => {
                            try {
                              e.target.showPicker?.();
                            } catch (err) { }
                          }}
                          className="w-full h-full text-slate-800 text-xs sm:text-sm font-medium focus:outline-none bg-transparent cursor-pointer [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:appearance-none"
                        />
                      </div>
                    </div>

                    {/* Right: Return Date (Optional) */}
                    <div>
                      <div className="flex items-center justify-between mb-0.5 sm:mb-1.5">
                        <label className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold text-slate-900">
                          <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FF6A00]" />
                          <span>Return Date (Optional)</span>
                        </label>
                        {returnDate && (
                          <button
                            type="button"
                            onClick={() => setReturnDate("")}
                            className="text-[9px] sm:text-[10px] font-semibold text-slate-400 hover:text-[#FF6A00] cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="relative h-[38px] sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 bg-white flex items-center px-2.5 sm:px-3.5 gap-1.5 sm:gap-2 focus-within:border-[#FF6A00] focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                        <input
                          type="date"
                          min={travelDate || todayStr}
                          value={returnDate}
                          onChange={(e) => setReturnDate(e.target.value)}
                          onClick={(e) => {
                            try {
                              e.target.showPicker?.();
                            } catch (err) { }
                          }}
                          className="w-full h-full text-slate-800 text-xs sm:text-sm font-medium focus:outline-none bg-transparent cursor-pointer [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:appearance-none"
                        />
                      </div>
                    </div>

                  </div>

                  {/* ROW 3: FIND TRIPS BUTTON */}
                  <button
                    type="submit"
                    className="w-full h-11 sm:h-12 rounded-xl sm:rounded-2xl bg-[#FF6A00] hover:bg-[#E55F00] active:bg-[#CC5400] text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 shadow-md sm:shadow-lg shadow-orange-500/25 transition-all cursor-pointer transform hover:-translate-y-0.5 mt-2"
                  >
                    <span>Find Trips</span>
                    <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                </form>

              </div>
            </div>

          </div>
        </main>

        {/* 3. EXPLORE ZENERA TRIPS & FOOTER */}
        <div className="relative z-20 shrink-0 pb-3 text-center flex flex-col items-center gap-1">
          <Link
            to="/home"
            className="inline-flex flex-col items-center gap-0.5 text-slate-800 hover:text-[#FF6A00] transition-colors cursor-pointer group drop-shadow-[0_1px_3px_rgba(255,255,255,0.95)]"
          >
            <span className="text-[11px] font-extrabold tracking-widest uppercase">Explore Zenera Trips</span>
            <ChevronDown className="w-4 h-4 animate-bounce text-[#FF6A00]" />
          </Link>
          <p className="text-[11px] text-slate-800/80 font-semibold drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] pointer-events-none">
            © {new Date().getFullYear()} Zenera Trips • Chalo Kahi Bhi.
          </p>
        </div>

      </section>

    </div>
  );
}

