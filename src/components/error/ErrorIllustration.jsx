import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";

const PRIMARY_IMAGE = "/road/scenic-mountains.jpg";
const FALLBACK_IMAGE = "/destinations/coorg.jpg";

export default function ErrorIllustration() {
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
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500/15 dark:bg-orange/20 rounded-full blur-3xl pointer-events-none" />

      {/* Main Scenic Travel Photo Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative aspect-[16/11] sm:aspect-[4/3] rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E2E42] shadow-2xl bg-slate-900 group"
      >
        {/* Scenic Mountain Road Photograph */}
        <img
          ref={handleRef}
          src={imageSrc}
          alt="Scenic mountain road with mist in South India"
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
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-mono text-[11px] uppercase tracking-wider font-semibold">
              Temporary Detour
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
            {/* Warning Detour Icon */}
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0 mt-0.5 text-amber-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>

            {/* Information Text */}
            <div className="min-w-0">
              <h4 className="font-heading font-bold text-sm text-white flex items-center gap-2">
                <span>Unexpected Roadblock</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-semibold">
                  500
                </span>
              </h4>
              <p className="text-xs text-white/80 mt-0.5 line-clamp-2 leading-relaxed">
                The journey hit a brief bump. Chauffeur rerouting in progress—we'll have you back on track momentarily.
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
