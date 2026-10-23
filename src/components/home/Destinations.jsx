import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { DESTINATIONS } from "../../data/destinations";
import DestinationImage from "../common/DestinationImage";

// Curated Top Popular Destinations (The undisputed 6 gold-standard getaways)
const TOP_POPULAR_IDS = [
  "coorg",
  "ooty",
  "chikmagalur",
  "wayanad",
  "mysore",
  "gokarna",
];

// Quick Category Filter Tabs
const FILTER_TABS = [
  { id: "all", label: "All Top Picks" },
  { id: "hill-stations", label: "Hill Stations" },
  { id: "nature-wildlife", label: "Nature & Rainforests" },
  { id: "culture-heritage", label: "Heritage & Royal" },
  { id: "beaches-coastal", label: "Beaches & Coastal" },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.25 } },
};

export default function Destinations() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("all");

  // Get curated top popular destinations in exact priority order
  const topDestinations = useMemo(() => {
    return TOP_POPULAR_IDS.map((id) =>
      DESTINATIONS.find((d) => d.id === id)
    ).filter(Boolean);
  }, []);

  // Filter based on active tab
  const displayedDestinations = useMemo(() => {
    if (activeTab === "all") return topDestinations;
    return topDestinations.filter(
      (dest) => dest.categories && dest.categories.includes(activeTab)
    );
  }, [activeTab, topDestinations]);

  const handleCardClick = (destId) => {
    navigate(`/destinations/${destId}`);
  };

  const handleBookDirect = (e, dest) => {
    e.stopPropagation();
    navigate(
      `/fleets?destination=${encodeURIComponent(
        dest.route || dest.name
      )}&pickup=Bangalore`
    );
  };

  return (
    <section
      id="destinations"
      className="py-16 sm:py-24 bg-[#FFFBF7] dark:bg-[#07111F] border-b border-[#E2E8F0] dark:border-[#1E2E42] transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange/10 border border-orange/20 text-orange text-xs font-bold uppercase tracking-wider mb-2.5">
              <span>✦ Handpicked Road Trips</span>
            </div>
            <h2 className="font-heading font-extrabold text-3xl sm:text-4xl lg:text-5xl text-charcoal dark:text-white tracking-tight uppercase">
              Popular Destinations
            </h2>
            <p className="text-xs sm:text-sm lg:text-base text-slate-600 dark:text-slate-300 mt-2 max-w-xl font-normal">
              Most loved weekend retreats and scenic outstation escapes with dedicated chauffeur rides from Bangalore.
            </p>
          </div>

          <Link
            to="/destinations"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-heading font-bold text-orange hover:text-orangeLight transition-colors group shrink-0"
          >
            <span>View All 24+ Destinations</span>
            <svg
              className="w-4 h-4 transform group-hover:translate-x-1 transition-transform"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </Link>
        </div>

        {/* Filter Tabs Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-8 sm:mb-10 no-scrollbar">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-orange text-white shadow-md shadow-orange/25"
                    : "bg-white dark:bg-[#0E1A29] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange/40 hover:text-orange"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Symmetrical 3x2 Grid of Top Popular Destination Cards */}
        <motion.div
          layout
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7"
        >
          <AnimatePresence mode="popLayout">
            {displayedDestinations.map((dest) => {
              // Extract clean distance string
              const distanceShort = dest.distance
                ? dest.distance.split("from")[0].trim()
                : "";

              // Uniformly provide top 3 sightseeing stops across all cards
              const stopPills = [];
              if (dest.nearbyStops && dest.nearbyStops.length > 0) {
                dest.nearbyStops.forEach((s) => stopPills.push({ name: s.name }));
              }
              if (stopPills.length < 3 && dest.highlights && dest.highlights.length > 0) {
                dest.highlights.forEach((h) => {
                  if (stopPills.length < 3 && !stopPills.some((item) => item.name === h)) {
                    stopPills.push({ name: h });
                  }
                });
              }

              return (
                <motion.div
                  key={dest.id}
                  layout
                  variants={cardVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  onClick={() => handleCardClick(dest.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`View details for ${dest.name}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleCardClick(dest.id);
                    }
                  }}
                  className="group relative flex flex-col justify-between bg-white dark:bg-[#0E1A29] rounded-3xl border border-[#E2E8F0] dark:border-[#1E2E42] overflow-hidden shadow-sm hover:shadow-2xl hover:border-orange/50 transition-all duration-300 hover:-translate-y-2 cursor-pointer"
                >
                  {/* Image Section with Cinematic Gradient & Floating Badges */}
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                    <DestinationImage
                      src={dest.image}
                      alt={dest.alt || dest.name}
                      aspectRatio="aspect-auto"
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
                    />

                    {/* Gradient Overlay for Text Readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

                    {/* Top Floating Badge */}
                    <div className="absolute top-3.5 left-3.5 pointer-events-none">
                      <span className="px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-white font-medium text-[11px] shadow-sm flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange animate-pulse" />
                        <span>{dest.state}</span>
                      </span>
                    </div>

                    {/* Bottom Title on Image */}
                    <div className="absolute bottom-3.5 left-4 right-4 text-white pointer-events-none">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-orangeLight block">
                        {dest.tagline}
                      </span>
                      <h3 className="font-heading font-extrabold text-2xl uppercase tracking-tight leading-tight mt-0.5 group-hover:text-orangeLight transition-colors">
                        {dest.name}
                      </h3>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      {/* Distance & Duration Badges */}
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <span className="flex items-center gap-1.5">
                          <svg className="w-3.5 h-3.5 text-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span>{distanceShort}</span>
                        </span>

                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#152436] text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {dest.duration}
                        </span>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {dest.description}
                      </p>

                      {/* Must-Visit Sightseeing Chips */}
                      {stopPills.length > 0 && (
                        <div className="pt-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">
                            Must-Visit Stops
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {stopPills.map((stop, sIdx) => (
                              <span
                                key={sIdx}
                                className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#152436] text-slate-700 dark:text-slate-300 font-medium text-[11px] border border-[#E2E8F0] dark:border-[#1E2E42]"
                              >
                                {stop.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-3.5 border-t border-[#E2E8F0] dark:border-[#1E2E42] flex items-center justify-between">
                      <span className="text-xs font-heading font-bold text-orange group-hover:text-orangeLight transition-colors inline-flex items-center gap-1">
                        <span>Explore Guide →</span>
                      </span>

                      <button
                        type="button"
                        onClick={(e) => handleBookDirect(e, dest)}
                        className="px-4 py-2 rounded-xl bg-orange hover:bg-orangeLight active:scale-[0.98] text-white font-heading font-bold text-xs shadow-md shadow-orange/20 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Book Trip</span>
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14" />
                          <path d="m12 5 7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
