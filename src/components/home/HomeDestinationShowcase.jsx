import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Navigation,
} from "lucide-react";

// Featured Curated Destinations for the Showcase
const DESTINATIONS = [
  {
    id: "coorg",
    name: "Coorg",
    state: "Karnataka",
    tagline: "Coffee Estates & Misty Valleys",
    distance: "260 km",
    duration: "5.5 hrs drive",
    image: "/destinations/coorg.jpg",
    badge: "Popular Weekend",
    rating: "4.9",
  },
  {
    id: "ooty",
    name: "Ooty",
    state: "Tamil Nadu",
    tagline: "Queen of Nilgiri Hill Stations",
    distance: "275 km",
    duration: "6 hrs drive",
    image: "/destinations/ooty.jpg",
    badge: "Top Hill Station",
    rating: "4.9",
  },
  {
    id: "munnar",
    name: "Munnar",
    state: "Kerala",
    tagline: "Emerald Tea Hills & Cascades",
    distance: "475 km",
    duration: "9.5 hrs drive",
    image: "/destinations/munnar.jpg",
    badge: "Scenic Paradise",
    rating: "4.8",
  },
];

const BADGES = [
  {
    id: "chauffeurs",
    label: "Verified Chauffeurs",
    icon: ShieldCheck,
    color: "text-emerald-500",
  },
  {
    id: "fleet",
    label: "Sanitized Fleet",
    icon: Sparkles,
    color: "text-orange",
  },
  {
    id: "pricing",
    label: "Transparent Pricing",
    icon: CheckCircle2,
    color: "text-sky-500",
  },
];

export default function HomeDestinationShowcase({
  onSelectDestination,
  currentDestination = "",
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  // Synchronize active card if currentDestination matches one of the three destinations
  useEffect(() => {
    if (currentDestination) {
      const matchIdx = DESTINATIONS.findIndex(
        (d) => d.name.toLowerCase() === currentDestination.toLowerCase()
      );
      if (matchIdx !== -1 && matchIdx !== activeIndex) {
        setActiveIndex(matchIdx);
      }
    }
  }, [currentDestination]);

  // Auto-rotate destination cards every 3.8s; pauses on hover or if reduced-motion is enabled
  useEffect(() => {
    if (isHovered) return;

    const mediaQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mediaQuery?.matches) return;

    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % DESTINATIONS.length);
    }, 3800);

    return () => clearInterval(interval);
  }, [isHovered]);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + DESTINATIONS.length) % DESTINATIONS.length);
  }, []);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % DESTINATIONS.length);
  }, []);

  const handleCardClick = (index, destName) => {
    setActiveIndex(index);
    if (onSelectDestination) {
      onSelectDestination(destName);
    }
  };

  // Calculate position variant for each card based on activeIndex
  const getCardStyle = (index) => {
    const diff = (index - activeIndex + DESTINATIONS.length) % DESTINATIONS.length;
    
    if (diff === 0) {
      // Middle / Active Card
      return {
        zIndex: 20,
        scale: 1,
        x: 0,
        rotate: 0,
        opacity: 1,
        isCenter: true,
      };
    } else if (diff === 1) {
      // Right Card
      return {
        zIndex: 10,
        scale: 0.85,
        x: "36%",
        rotate: 4,
        opacity: 0.82,
        isCenter: false,
      };
    } else {
      // Left Card (diff === 2)
      return {
        zIndex: 10,
        scale: 0.85,
        x: "-36%",
        rotate: -4,
        opacity: 0.82,
        isCenter: false,
      };
    }
  };

  return (
    <div className="relative w-full h-full min-h-[520px] lg:min-h-[590px] flex flex-col justify-between p-5 sm:p-6 lg:p-7 select-none overflow-hidden bg-[#07111F] text-white">
      
      {/* 1. SCENIC BACKGROUND LAYER WITH SUBTLE PARALLAX AND CLOUDS */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-700 ease-out transform scale-105"
        style={{
          backgroundImage: "url('/road/scenic-mountains.jpg')",
        }}
      />

      {/* Scenic Contrast Overlays: ensures cards and badges remain readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#07111F]/70 via-[#07111F]/50 to-[#07111F]/90 pointer-events-none" />

      {/* Slowly Drifting Clouds */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-20">
        <div
          className="animate-cloud-drift-slow absolute top-3 -left-28 w-56 h-14 bg-white/70 blur-2xl rounded-full"
          style={{ willChange: "transform" }}
        />
        <div
          className="animate-cloud-drift-medium absolute top-10 left-1/4 w-72 h-16 bg-white/50 blur-3xl rounded-full"
          style={{ willChange: "transform" }}
        />
      </div>

      {/* 2. TOP HEADER BAR */}
      <div className="relative z-20 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-orange animate-pulse" />
          <span className="text-[11px] sm:text-xs uppercase font-extrabold tracking-wider text-orange">
            Curated Getaways
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 text-[11px] text-white/90">
          <Navigation className="w-3 h-3 text-orange shrink-0" />
          <span>Ex-Bangalore</span>
        </div>
      </div>

      {/* 3. OVERLAPPING DESTINATION CARDS & NAVIGATION (Auto-rotating, pauses on hover) */}
      <div
        className="relative z-20 my-auto py-4"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={() => setIsHovered(true)}
        onTouchEnd={() => {
          setTimeout(() => setIsHovered(false), 2500);
        }}
      >
        <div className="relative w-full h-[270px] sm:h-[295px] flex items-center justify-center">
          
          {/* Navigation Arrow: Left */}
          <button
            type="button"
            onClick={handlePrev}
            className="absolute left-0.5 sm:left-1 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/85 dark:bg-[#0E1A29]/85 backdrop-blur-md border border-white/40 dark:border-slate-700 text-charcoal dark:text-white shadow-lg flex items-center justify-center hover:bg-orange hover:text-white dark:hover:bg-orange dark:hover:text-white transition-all duration-200 cursor-pointer active:scale-95"
            aria-label="Previous destination"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Cards Stack */}
          <div className="relative w-full h-full flex items-center justify-center overflow-visible">
            {DESTINATIONS.map((dest, idx) => {
              const style = getCardStyle(idx);
              const isSelectedInForm =
                currentDestination.toLowerCase() === dest.name.toLowerCase();

              return (
                <motion.div
                  key={dest.id}
                  onClick={() => handleCardClick(idx, dest.name)}
                  initial={false}
                  animate={{
                    scale: style.scale,
                    x: style.x,
                    rotate: style.rotate,
                    opacity: style.opacity,
                    zIndex: style.zIndex,
                  }}
                  transition={{
                    type: "spring",
                    stiffness: 280,
                    damping: 26,
                  }}
                  whileHover={{
                    scale: style.isCenter ? 1.03 : 0.88,
                    y: -4,
                  }}
                  className={`absolute w-[195px] sm:w-[220px] h-[255px] sm:h-[280px] rounded-2xl overflow-hidden cursor-pointer select-none transition-shadow duration-300 ${
                    style.isCenter
                      ? "border-2 border-orange ring-4 ring-orange/20 shadow-2xl shadow-orange/30"
                      : "border border-white/30 dark:border-white/10 shadow-xl opacity-80 hover:opacity-100"
                  }`}
                  style={{
                    transformOrigin: "center center",
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleCardClick(idx, dest.name);
                    }
                  }}
                  aria-label={`Select ${dest.name}`}
                >
                  {/* Destination Photo */}
                  <img
                    src={dest.image}
                    alt={dest.name}
                    className="w-full h-full object-cover object-center transform transition-transform duration-500 hover:scale-105"
                    loading="lazy"
                  />

                  {/* Gradient Overlay for Readable Text */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

                  {/* Top Badge on Active Card */}
                  {style.isCenter && (
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange text-white shadow-md">
                        {dest.badge}
                      </span>
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-black/60 text-amber-300 backdrop-blur-sm border border-white/10">
                        ★ {dest.rating}
                      </span>
                    </div>
                  )}

                  {/* Bottom Information */}
                  <div className="absolute bottom-0 inset-x-0 p-3 sm:p-3.5 text-left">
                    <span className="text-[10px] font-semibold text-orangeLight flex items-center gap-1 uppercase tracking-wider">
                      <MapPin className="w-2.5 h-2.5" />
                      {dest.state}
                    </span>
                    <h3 className="font-heading font-extrabold text-lg sm:text-xl text-white tracking-tight drop-shadow-md leading-tight mt-0.5">
                      {dest.name}
                    </h3>
                    <p className="text-[11px] text-white/80 line-clamp-1 mt-0.5 font-normal">
                      {dest.tagline}
                    </p>

                    {/* Active Card Extra Metadata */}
                    {style.isCenter && (
                      <div className="mt-2 pt-2 border-t border-white/15 flex items-center justify-between text-[10px] text-white/90">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-orange" />
                          {dest.duration}
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white backdrop-blur-sm">
                          {isSelectedInForm ? "✓ In Form" : "Click to Plan"}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Navigation Arrow: Right */}
          <button
            type="button"
            onClick={handleNext}
            className="absolute right-0.5 sm:right-1 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/85 dark:bg-[#0E1A29]/85 backdrop-blur-md border border-white/40 dark:border-slate-700 text-charcoal dark:text-white shadow-lg flex items-center justify-center hover:bg-orange hover:text-white dark:hover:bg-orange dark:hover:text-white transition-all duration-200 cursor-pointer active:scale-95"
            aria-label="Next destination"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Pagination Indicators */}
        <div className="flex items-center justify-center gap-2 mt-3">
          {DESTINATIONS.map((dest, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => handleCardClick(idx, dest.name)}
                className={`transition-all duration-300 rounded-full cursor-pointer ${
                  isActive
                    ? "w-6 h-2 bg-orange ring-2 ring-orange/40"
                    : "w-2 h-2 bg-white/40 hover:bg-white/70"
                }`}
                aria-label={`Go to ${dest.name}`}
              />
            );
          })}
        </div>
      </div>

      {/* 4. FLOATING INFORMATION BADGES */}
      <div className="relative z-20 pt-3 border-t border-white/10">
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {BADGES.map((badge, i) => {
            const Icon = badge.icon;
            return (
              <div
                key={badge.id}
                style={{
                  animation: `badgeFloat 3.8s ease-in-out infinite ${i * 1.2}s`,
                }}
                className="px-2 py-2 sm:px-2.5 sm:py-2 rounded-xl bg-white/90 dark:bg-[#07111F]/90 backdrop-blur-md border border-white/60 dark:border-[#1E2E42] shadow-sm hover:shadow-md hover:scale-[1.03] transition-all duration-200 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center cursor-default group"
              >
                <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${badge.color} shrink-0 group-hover:scale-110 transition-transform`} />
                <span className="text-[10px] sm:text-[11px] font-semibold text-charcoal dark:text-slate-100 whitespace-nowrap leading-tight">
                  {badge.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Scoped Badge Float Keyframe & Prefers-Reduced-Motion */}
      <style>{`
        @keyframes badgeFloat {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-3.5px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="badgeFloat"] {
            animation: none !important;
          }
        }
      `}</style>

    </div>
  );
}

