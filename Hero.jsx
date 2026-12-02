import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

// Video candidates (picks hero-montage.mp4 from public folder)
const VIDEO_SOURCES = [
  "/videos/hero-montage.mp4",
];

export default function Hero() {
  const [videoSrc, setVideoSrc] = useState(null); // Deferred: null initially to prevent download on initial page load
  const [videoSourceIdx, setVideoSourceIdx] = useState(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);

  const heroSectionRef = useRef(null);
  const videoRef = useRef(null);

  // Intersection Observer to lazy load and play/pause video based on viewport visibility
  useEffect(() => {
    const el = heroSectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          // Hero is entering / inside viewport: trigger video loading & playback
          setShouldLoadVideo(true);
          const video = videoRef.current;
          if (video && video.paused && videoSrc) {
            video.play().catch(() => {});
          }
        } else {
          // Hero scrolled sufficiently far outside viewport: pause video to save CPU/battery
          const video = videoRef.current;
          if (video && !video.paused) {
            video.pause();
          }
        }
      },
      {
        rootMargin: "200px 0px", // Preload slightly before appearing
        threshold: 0.05,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [videoSrc]);

  // Assign video source only once triggered
  useEffect(() => {
    if (shouldLoadVideo && !videoSrc) {
      setVideoSrc(VIDEO_SOURCES[videoSourceIdx]);
    }
  }, [shouldLoadVideo, videoSrc, videoSourceIdx]);

  // Try fallback video candidates if primary name is not found
  const handleVideoError = () => {
    if (videoSourceIdx < VIDEO_SOURCES.length - 1) {
      const nextIdx = videoSourceIdx + 1;
      setVideoSourceIdx(nextIdx);
      setVideoSrc(VIDEO_SOURCES[nextIdx]);
    } else {
      setVideoError(true);
    }
  };

  // Autoplay handler when videoSrc is assigned
  useEffect(() => {
    const video = videoRef.current;
    if (video && videoSrc) {
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsVideoPlaying(true);
            setVideoError(false);
          })
          .catch(() => {
            setIsVideoPlaying(false);
          });
      }
    }
  }, [videoSrc]);

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section ref={heroSectionRef} className="relative w-full h-screen min-h-screen overflow-hidden flex flex-col justify-between bg-[#07111F]">
      
      {/* 1. Raw Video Background Layer — Deferred & Lazy Loaded */}
      <div className="absolute inset-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        
        {/* Scenic Background Fallback Image (shown only if video fails to load) */}
        {videoError && (
          <div
            className="absolute inset-0 w-full h-full bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: "url('/hero-scenic-road.jpg')",
            }}
          />
        )}

        {/* Continuous Video Element — Lazy Loaded with preload="none" */}
        <video
          ref={videoRef}
          src={videoSrc || undefined}
          data-src={VIDEO_SOURCES[0]}
          muted
          autoPlay={false}
          loop
          playsInline
          preload="none"
          onPlaying={() => {
            setIsVideoPlaying(true);
            setVideoError(false);
          }}
          onError={handleVideoError}
          className={`absolute inset-0 w-full h-full object-cover scale-[1.15] origin-top-left transition-opacity duration-300 ease-in-out ${
            isVideoPlaying && !videoError ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>

      {/* 2. Main Hero Content (Left / Center-Left) */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex flex-col justify-center pt-20 sm:pt-24 pb-8">
        <div className="max-w-2xl sm:max-w-3xl text-left space-y-5 sm:space-y-6">
          
          {/* Main Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="font-heading font-bold text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight leading-[1.12]"
          >
            Your Journey.
            <br />
            <span className="text-orange">
              Our Expertise.
            </span>
          </motion.h1>

          {/* Supporting Description */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="text-white/90 text-sm sm:text-base leading-relaxed max-w-lg font-normal"
          >
            Discover incredible destinations, find places that match your interests and plan your next journey with Zenera Trips.
          </motion.p>

          {/* Action CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3.5 flex-wrap pt-2"
          >
            {/* Primary CTA: Book Your Trip */}
            <Link
              to="/book"
              className="inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 rounded-xl bg-orange hover:bg-orangeLight active:scale-[0.99] text-white font-semibold text-sm transition-all duration-150 shadow-md shadow-orange/25 cursor-pointer group"
            >
              <span>Book Your Trip</span>
              <svg
                className="w-4 h-4 group-hover:translate-x-0.5 transition-transform"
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

            {/* Secondary CTA: Popular Destinations */}
            <button
              type="button"
              onClick={() => scrollToSection("destinations")}
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.99] border border-white/20 text-white font-medium text-sm backdrop-blur-sm transition-all duration-150 cursor-pointer"
            >
              <span>Popular Destinations</span>
              <svg
                className="w-4 h-4 text-white/80"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </motion.div>
        </div>
      </div>

      {/* 3. Bottom Scroll Indicator */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full pb-5 sm:pb-7 flex items-center justify-end">
        <button
          type="button"
          onClick={() => scrollToSection("destinations")}
          className="flex items-center gap-2 text-white/80 hover:text-white text-xs sm:text-sm font-semibold transition-all duration-200 group cursor-pointer"
          aria-label="Scroll down to destinations"
        >
          <span>Explore More</span>
          <motion.span
            animate={{ y: [0, 4, 0] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
            className="w-7 h-7 rounded-full bg-white/10 group-hover:bg-orange border border-white/20 flex items-center justify-center text-white transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 5v14" />
              <path d="m19 12-7 7-7-7" />
            </svg>
          </motion.span>
        </button>
      </div>
    </section>
  );
}
