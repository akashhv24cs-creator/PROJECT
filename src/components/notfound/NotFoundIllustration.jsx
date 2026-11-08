import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";

const PRIMARY_IMAGE = "/hero-scenic-road.jpg";
const FALLBACK_IMAGE = "/destinations/ooty.jpg";

export default function NotFoundIllustration() {
  const [imageSrc, setImageSrc] = useState(PRIMARY_IMAGE);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [imageSrc]);

  const handleRef = (node) => {
    imgRef.current = node;
    if (node && node.complete && node.naturalWidth > 0) {
      setIsLoaded(true);
    }
  };

  return (
    <div className="relative w-full max-w-lg mx-auto select-none">
      {/* Background Ambient Warm Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 sm:w-96 h-72 sm:h-96 bg-orange/15 dark:bg-orange/20 rounded-full blur-3xl pointer-events-none" />

      {/* Main Scenic Travel Photo Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative aspect-[16/11] sm:aspect-[4/3] rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E2E42] shadow-2xl bg-slate-900 group"
      >
        {/* Scenic Road Photograph */}
        <img
          ref={handleRef}
          src={imageSrc}
          alt="Scenic outstation highway through green hills"
          loading="eager"
          decoding="async"
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            if (imageSrc !== FALLBACK_IMAGE) {
              setImageSrc(FALLBACK_IMAGE);
            }
          }}
          className={`w-full h-full object-cover group-hover:scale-105 transition-all duration-700 ease-out ${
            isLoaded ? "opacity-100 scale-100" : "opacity-0 scale-105"
          }`}
        />

        {/* Cinematic Vignette & Gradient Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/40 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
          {/* Status Pill */}
          <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white font-medium text-xs flex items-center gap-2 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-orange animate-pulse" />
            <span className="font-mono text-[11px] uppercase tracking-wider font-semibold">
              Route Detour
            </span>
          </div>

          {/* Brand Mark */}
          <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white/90 text-[11px] font-heading font-bold uppercase tracking-wider">
            Zenera Trips
          </span>
        </div>

        {/* Floating Glass Detour Banner (Bottom) */}
        <div className="absolute bottom-4 left-4 right-4 p-4 rounded-2xl bg-black/60 backdrop-blur-md border border-white/20 shadow-xl text-white pointer-events-none">
          <div className="flex items-start gap-3">
            {/* Detour Compass Icon */}
            <div className="w-9 h-9 rounded-xl bg-orange/20 border border-orange/40 flex items-center justify-center shrink-0 mt-0.5 text-orangeLight">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
            </div>

            {/* Information Text */}
            <div className="min-w-0">
              <h4 className="font-heading font-bold text-sm text-white flex items-center gap-2">
                <span>Off The Beaten Path</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange/25 text-orangeLight font-mono font-semibold">
                  404
                </span>
              </h4>
              <p className="text-xs text-white/80 mt-0.5 line-clamp-2 leading-relaxed">
                This road doesn't lead to a destination yet. Let's redirect your trip to one of our popular getaways.
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
