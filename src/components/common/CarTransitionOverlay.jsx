import { useEffect, useState } from "react";
import { useTheme } from "../../context/ThemeContext";

const ARC_RADIUS = 114;
const ARC_LENGTH = Math.PI * ARC_RADIUS; // ~358.14

/**
 * Full-screen (100vw x 100vh) automotive loading overlay.
 * Automatically adapts to the active website theme (light vs dark) while preserving
 * the exact semicircular progress arc, moving 2D white SUV, light trails,
 * mountain/pine silhouettes, and Zenera logo composition.
 */
export default function CarTransitionOverlay({ onReadyForHomepage, onFinish }) {
  const { isDark } = useTheme();
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setProgress(100);
      onReadyForHomepage?.();
      const fadeTimer = setTimeout(() => setFadingOut(true), 120);
      const doneTimer = setTimeout(() => onFinish?.(), 380);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(doneTimer);
      };
    }

    const duration = 2400; // ~2.4s synchronized animation
    let startTime = null;
    let rafId = null;
    let fadeTimer = null;
    let doneTimer = null;

    const easeInOutCubic = (t) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const step = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const raw = Math.min(elapsed / duration, 1);
      const eased = easeInOutCubic(raw);
      const pct = Math.min(eased * 100, 100);

      setProgress(pct);

      if (raw < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setProgress(100);
        onReadyForHomepage?.();
        fadeTimer = setTimeout(() => setFadingOut(true), 140);
        doneTimer = setTimeout(() => onFinish?.(), 580);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (fadeTimer) clearTimeout(fadeTimer);
      if (doneTimer) clearTimeout(doneTimer);
    };
  }, [onReadyForHomepage, onFinish]);

  const dashOffset = ARC_LENGTH * (1 - progress / 100);
  const wheelRotation = progress * 9;
  const roadDashOffset = progress * 6.5; // scrolls dashed lane markings smoothly backward as SUV moves forward
  const skylineShift = progress * 2.2; // subtle parallax shift for passing buildings & trees behind the SUV
  const displaySpeed = Math.round(progress);

  const bgGradient = isDark
    ? "radial-gradient(ellipse at 50% 40%, #0C1B36 0%, #060E1D 52%, #02050B 100%)"
    : "radial-gradient(ellipse at 50% 40%, #FFFFFF 0%, #FFFBF7 56%, #EEF2F7 100%)";

  const farMountainColor = isDark ? "#050B16" : "#E6ECF3";
  const nearMountainColor = isDark ? "#03070F" : "#D6E0EB";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading your travel experience"
      style={{ background: bgGradient }}
      className={`fixed inset-0 w-screen h-screen z-[9999] overflow-hidden flex flex-col items-center justify-between py-10 sm:py-14 px-4 select-none transition-opacity duration-[440ms] ease-out ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle Background Mountain & Pine-Tree Silhouettes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-[38vh] sm:h-[42vh] opacity-90"
      >
        {/* Distant Mountain Ridge */}
        <path
          d="M0 320 L130 230 L240 285 L390 215 L560 300 L760 250 L960 295 L1140 220 L1310 270 L1440 210 L1440 420 L0 420 Z"
          fill={farMountainColor}
        />
        {/* Closer Subtle Foothills */}
        <path
          d="M0 350 L180 285 L340 330 L520 305 L720 340 L940 305 L1180 280 L1360 325 L1440 300 L1440 420 L0 420 Z"
          fill={nearMountainColor}
        />
        {/* Minimal Left Pine Silhouettes */}
        <g fill={nearMountainColor}>
          <polygon points="56,340 72,272 88,340" />
          <polygon points="84,344 96,294 108,344" />
          <polygon points="106,348 122,280 138,348" />
          <polygon points="136,352 146,306 156,352" />
        </g>
        {/* Minimal Right Pine Silhouettes */}
        <g fill={nearMountainColor}>
          <polygon points="1284,350 1296,298 1308,350" />
          <polygon points="1312,346 1328,278 1344,346" />
          <polygon points="1344,342 1358,290 1372,342" />
          <polygon points="1370,340 1388,268 1406,340" />
        </g>
      </svg>

      {/* 1. TOP CENTER: Existing Zenera Logo Asset */}
      <div className="relative z-10 flex items-center gap-2.5 pt-2 sm:pt-4">
        <div
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden p-1 flex items-center justify-center shadow-sm border ${
            isDark
              ? "bg-white/10 border-white/15"
              : "bg-white border-slate-200"
          }`}
        >
          <img
            src="/favicon.svg"
            alt="Zenera Trips"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="flex flex-col leading-none">
          <span
            className={`font-heading font-extrabold text-xl sm:text-2xl tracking-tight ${
              isDark ? "text-white" : "text-[#0F172A]"
            }`}
          >
            ZENERA <span className="text-[#FF6A00] italic">Trips</span>
          </span>
        </div>
      </div>

      {/* 2. CENTER: Semicircular Arc + Percentage + Moving White SUV */}
      <div className="relative z-10 w-full max-w-[560px] flex flex-col items-center justify-center my-auto">
        {/* Semicircular Progress Indicator */}
        <div className="relative w-[240px] sm:w-[290px] h-[136px] sm:h-[164px] flex items-end justify-center">
          <svg
            viewBox="0 0 280 154"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="arcOrangeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FF7A1A" />
                <stop offset="50%" stopColor="#FF9436" />
                <stop offset="100%" stopColor="#FF6A00" />
              </linearGradient>
              <filter id="arcGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow
                  dx="0"
                  dy="0"
                  stdDeviation={isDark ? "6" : "3.5"}
                  floodColor="#FF6A00"
                  floodOpacity={isDark ? "0.55" : "0.35"}
                />
              </filter>
            </defs>

            {/* Remaining Subtle Grey Track */}
            <path
              d="M 26 140 A 114 114 0 0 1 254 140"
              fill="none"
              stroke={isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.1)"}
              strokeWidth="14"
              strokeLinecap="round"
            />

            {/* Completed Zenera Orange Arc */}
            <path
              d="M 26 140 A 114 114 0 0 1 254 140"
              fill="none"
              stroke="url(#arcOrangeGrad)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={ARC_LENGTH}
              strokeDashoffset={dashOffset}
              filter="url(#arcGlow)"
            />
          </svg>

          {/* Animated speed readout */}
          <div className="absolute inset-x-0 bottom-3 sm:bottom-4 flex items-center justify-center">
            <span
              className={`font-heading font-bold text-[36px] sm:text-[44px] leading-none tracking-tight tabular-nums ${
                isDark ? "text-white" : "text-[#0F172A]"
              }`}
            >
              {displaySpeed}<span className="ml-1 text-base sm:text-lg">Km/Hr</span>
            </span>
          </div>
        </div>

        {/* Moving 2D White SUV + Animated Road, Parallax Skyline & Light Trails beneath Semicircle */}
        <div className="relative w-full max-w-[330px] sm:max-w-[520px] h-[104px] sm:h-[118px] mt-1 sm:mt-2 flex items-end">
          {/* Parallax Passing Buildings, Trees & Streetlamps Behind the SUV */}
          <div
            aria-hidden="true"
            style={{
              WebkitMaskImage:
                "linear-gradient(90deg, transparent 0%, black 14%, black 86%, transparent 100%)",
              maskImage:
                "linear-gradient(90deg, transparent 0%, black 14%, black 86%, transparent 100%)",
            }}
            className="pointer-events-none absolute bottom-[16px] inset-x-0 h-[58px] sm:h-[68px] overflow-hidden"
          >
            <div
              className="flex w-[1040px] h-full will-change-transform"
              style={{
                transform: `translateX(-${skylineShift}px)`,
              }}
            >
              {[0, 1].map((copy) => (
                <svg
                  key={copy}
                  viewBox="0 0 520 68"
                  preserveAspectRatio="none"
                  className="w-[520px] h-full shrink-0"
                  fill="none"
                >
                  {/* City Buildings Silhouette */}
                  <g
                    fill={
                      isDark
                        ? "rgba(255, 255, 255, 0.08)"
                        : "rgba(15, 23, 42, 0.09)"
                    }
                  >
                    <rect x="24" y="26" width="22" height="42" rx="1.5" />
                    <rect x="50" y="14" width="28" height="54" rx="1.5" />
                    <rect x="82" y="32" width="18" height="36" rx="1.5" />
                    <rect x="148" y="20" width="24" height="48" rx="1.5" />
                    <rect x="176" y="10" width="32" height="58" rx="1.5" />
                    <rect x="212" y="28" width="20" height="40" rx="1.5" />
                    <rect x="282" y="22" width="26" height="46" rx="1.5" />
                    <rect x="312" y="16" width="22" height="52" rx="1.5" />
                    <rect x="380" y="24" width="30" height="44" rx="1.5" />
                    <rect x="414" y="12" width="24" height="56" rx="1.5" />
                    <rect x="442" y="30" width="20" height="38" rx="1.5" />
                  </g>

                  {/* Subtle Lit Building Windows */}
                  <g
                    fill={
                      isDark
                        ? "rgba(255, 122, 26, 0.22)"
                        : "rgba(15, 23, 42, 0.14)"
                    }
                  >
                    <rect x="56" y="20" width="4" height="4" rx="0.5" />
                    <rect x="65" y="20" width="4" height="4" rx="0.5" />
                    <rect x="56" y="29" width="4" height="4" rx="0.5" />
                    <rect x="65" y="29" width="4" height="4" rx="0.5" />
                    <rect x="183" y="17" width="4" height="4" rx="0.5" />
                    <rect x="193" y="17" width="4" height="4" rx="0.5" />
                    <rect x="183" y="26" width="4" height="4" rx="0.5" />
                    <rect x="193" y="26" width="4" height="4" rx="0.5" />
                    <rect x="318" y="23" width="4" height="4" rx="0.5" />
                    <rect x="318" y="32" width="4" height="4" rx="0.5" />
                    <rect x="421" y="19" width="4" height="4" rx="0.5" />
                    <rect x="421" y="28" width="4" height="4" rx="0.5" />
                  </g>

                  {/* Minimal Roadside Trees & Streetlamps */}
                  <g
                    fill={
                      isDark
                        ? "rgba(255, 255, 255, 0.11)"
                        : "rgba(15, 23, 42, 0.12)"
                    }
                  >
                    <polygon points="118,68 126,42 134,68" />
                    <polygon points="246,68 255,38 264,68" />
                    <polygon points="350,68 358,44 366,68" />
                    <polygon points="480,68 489,40 498,68" />
                  </g>
                  <g
                    stroke={
                      isDark
                        ? "rgba(255, 255, 255, 0.14)"
                        : "rgba(15, 23, 42, 0.16)"
                    }
                    strokeWidth="1.5"
                  >
                    <line x1="108" y1="68" x2="108" y2="44" />
                    <line x1="272" y1="68" x2="272" y2="44" />
                    <line x1="470" y1="68" x2="470" y2="44" />
                  </g>
                </svg>
              ))}
            </div>
          </div>

          {/* Animated Asphalt Road Strip & Scrolling Lane Dashes */}
          <div
            aria-hidden="true"
            style={{
              WebkitMaskImage:
                "linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)",
              maskImage:
                "linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)",
            }}
            className={`absolute bottom-[3px] inset-x-0 h-[13px] sm:h-[15px] rounded-full overflow-hidden ${
              isDark ? "bg-white/[0.06]" : "bg-slate-200/80"
            }`}
          >
            {/* Top road edge highlight */}
            <div
              className={`absolute top-0 inset-x-0 h-[1px] ${
                isDark ? "bg-white/15" : "bg-slate-300"
              }`}
            />
            {/* Scrolling center dashed lane markings */}
            <svg
              viewBox="0 0 520 14"
              preserveAspectRatio="none"
              className="w-full h-full"
            >
              <line
                x1="0"
                y1="7"
                x2="520"
                y2="7"
                stroke={isDark ? "rgba(255, 255, 255, 0.32)" : "rgba(15, 23, 42, 0.25)"}
                strokeWidth="2"
                strokeDasharray="18 16"
                strokeDashoffset={roadDashOffset}
                strokeLinecap="round"
              />
            </svg>
            {/* Bottom road edge */}
            <div
              className={`absolute bottom-0 inset-x-0 h-[1px] ${
                isDark ? "bg-white/10" : "bg-slate-300/70"
              }`}
            />
          </div>

          {/* Horizontal Travel Track (0% -> 100%) */}
          <div className="relative w-full h-full overflow-visible pb-[5px]">
            <div
              className="absolute bottom-0 left-0 will-change-transform"
              style={{
                left: `${progress}%`,
                transform: `translateX(-${progress}%)`,
              }}
            >
              <div className="relative flex items-end">
                {/* Orange Motion Trail Behind Rear of SUV */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[84%] bottom-[6px] w-28 sm:w-44 h-[6px] rounded-full blur-[2px]"
                  style={{
                    background: isDark
                      ? "linear-gradient(90deg, rgba(255,106,0,0) 0%, rgba(255,122,26,0.45) 55%, rgba(255,155,60,0.9) 100%)"
                      : "linear-gradient(90deg, rgba(255,106,0,0) 0%, rgba(255,106,0,0.35) 55%, rgba(255,106,0,0.75) 100%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[88%] bottom-[22px] w-16 sm:w-24 h-[1.5px] rounded-full opacity-55"
                  style={{
                    background:
                      "linear-gradient(90deg, transparent 0%, rgba(255,122,26,0.85) 100%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[90%] bottom-[32px] w-12 sm:w-20 h-[1px] rounded-full opacity-35"
                  style={{
                    background:
                      "linear-gradient(90deg, transparent 0%, rgba(255,150,60,0.75) 100%)",
                  }}
                />

                {/* Cool Blue Headlight Trail Ahead of Front of SUV */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[84%] bottom-[6px] w-28 sm:w-44 h-[6px] rounded-full blur-[2px]"
                  style={{
                    background: isDark
                      ? "linear-gradient(90deg, rgba(96,165,250,0.85) 0%, rgba(56,189,248,0.35) 50%, rgba(56,189,248,0) 100%)"
                      : "linear-gradient(90deg, rgba(59,130,246,0.6) 0%, rgba(56,189,248,0.22) 50%, rgba(56,189,248,0) 100%)",
                  }}
                />

                {/* Lightweight 2D White SUV SVG */}
                <svg
                  width="172"
                  height="68"
                  viewBox="0 0 172 68"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className={`relative z-10 w-[140px] sm:w-[172px] h-auto ${
                    isDark
                      ? "drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
                      : "drop-shadow-[0_6px_12px_rgba(15,23,42,0.18)]"
                  }`}
                >
                  <defs>
                    <linearGradient id="suvBody" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="55%" stopColor="#F1F5F9" />
                      <stop offset="100%" stopColor="#CBD5E1" />
                    </linearGradient>
                    <linearGradient id="suvGlass" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#1E293B" />
                      <stop offset="100%" stopColor="#0F172A" />
                    </linearGradient>
                  </defs>

                  {/* Ground Shadow */}
                  <ellipse
                    cx="86"
                    cy="60"
                    rx="70"
                    ry="4"
                    fill={isDark ? "rgba(0,0,0,0.55)" : "rgba(15,23,42,0.18)"}
                  />

                  {/* Roof Rail */}
                  <path
                    d="M44 16.5 L98 15.5"
                    stroke="#94A3B8"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  {/* Main Sculpted White SUV Body */}
                  <path
                    d="M14 44 L13 33 C13 30 15 27 18 26 L26 24 L42 15.5 C46 13.5 52 12.8 58 12.8 L95 12.8 C103 12.8 111 15.2 118 20.5 L129 27.5 L151 30.5 C156 31.3 159 34.5 159.5 39 L159.5 46 C159.5 48.2 157.8 50 155.5 50 L144 50 C143 41.5 136 35.5 127.5 35.5 C119 35.5 112 41.5 111 50 L54 50 C53 41.5 46 35.5 37.5 35.5 C29 35.5 22 41.5 21 50 L17 50 C14.8 50 13.5 48.2 14 44 Z"
                    fill="url(#suvBody)"
                    stroke={isDark ? "none" : "#94A3B8"}
                    strokeWidth={isDark ? "0" : "1"}
                  />

                  {/* Dark Lower Cladding / Skirt */}
                  <path d="M54 48.5 H111 L110.5 51.5 H54.5 Z" fill="#1E293B" />
                  <path
                    d="M144 48.5 H157 C157 50.5 155.5 51.5 153 51.5 H144 Z"
                    fill="#1E293B"
                  />
                  <path
                    d="M14 48.5 H21 V51.5 H16 C14.5 51.5 14 50 14 48.5 Z"
                    fill="#1E293B"
                  />

                  {/* Tinted Cabin Windows */}
                  <path
                    d="M32 25.5 L44.5 17.5 C47.5 15.8 51.5 15.2 56 15.2 L74 15.2 V26.5 L32 25.5 Z"
                    fill="url(#suvGlass)"
                  />
                  <path
                    d="M78 15.2 H94 C100.5 15.2 106.5 17 111.5 20.8 L119 26.5 H78 V15.2 Z"
                    fill="url(#suvGlass)"
                  />
                  <path
                    d="M21 25.8 L29.5 25.5 V20.5 L21 25.8 Z"
                    fill="url(#suvGlass)"
                  />

                  {/* Side Body Crease & Door Handles */}
                  <path
                    d="M28 33.5 H122"
                    stroke="#CBD5E1"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                  />
                  <rect x="64" y="29.5" width="7" height="2" rx="1" fill="#64748B" />
                  <rect x="94" y="29.5" width="7" height="2" rx="1" fill="#64748B" />

                  {/* Side Mirror */}
                  <ellipse
                    cx="115"
                    cy="26.5"
                    rx="4"
                    ry="2.5"
                    fill="#E2E8F0"
                    stroke="#94A3B8"
                    strokeWidth="0.8"
                  />

                  {/* Red Tail Light */}
                  <path d="M13.5 30 L21 29.5 L19.5 33.5 L13.5 33.5 Z" fill="#EF4444" />

                  {/* Front LED Headlight */}
                  <path
                    d="M150 32.5 L158.5 34 L158 37 L149 36 Z"
                    fill={isDark ? "#E0F2FE" : "#38BDF8"}
                  />

                  {/* Rear Wheel (cx=37.5, cy=50) */}
                  <g
                    style={{
                      transform: `rotate(${wheelRotation}deg)`,
                      transformOrigin: "37.5px 50px",
                    }}
                  >
                    <circle cx="37.5" cy="50" r="11.5" fill="#0F172A" />
                    <circle cx="37.5" cy="50" r="7.2" fill="#E2E8F0" />
                    <circle cx="37.5" cy="50" r="2.2" fill="#475569" />
                    <line x1="37.5" y1="43" x2="37.5" y2="57" stroke="#64748B" strokeWidth="1.4" />
                    <line x1="30.5" y1="50" x2="44.5" y2="50" stroke="#64748B" strokeWidth="1.4" />
                    <line x1="32.5" y1="45" x2="42.5" y2="55" stroke="#64748B" strokeWidth="1.2" />
                    <line x1="42.5" y1="45" x2="32.5" y2="55" stroke="#64748B" strokeWidth="1.2" />
                  </g>

                  {/* Front Wheel (cx=127.5, cy=50) */}
                  <g
                    style={{
                      transform: `rotate(${wheelRotation}deg)`,
                      transformOrigin: "127.5px 50px",
                    }}
                  >
                    <circle cx="127.5" cy="50" r="11.5" fill="#0F172A" />
                    <circle cx="127.5" cy="50" r="7.2" fill="#E2E8F0" />
                    <circle cx="127.5" cy="50" r="2.2" fill="#475569" />
                    <line x1="127.5" y1="43" x2="127.5" y2="57" stroke="#64748B" strokeWidth="1.4" />
                    <line x1="120.5" y1="50" x2="134.5" y2="50" stroke="#64748B" strokeWidth="1.4" />
                    <line x1="122.5" y1="45" x2="132.5" y2="55" stroke="#64748B" strokeWidth="1.2" />
                    <line x1="132.5" y1="45" x2="122.5" y2="55" stroke="#64748B" strokeWidth="1.2" />
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. BOTTOM: Loading Text & Three Orange Animated Dots */}
      <div className="relative z-10 flex flex-col items-center gap-3.5 pb-2 sm:pb-4">
        <p
          className={`text-[15px] sm:text-[17px] font-medium tracking-wide text-center ${
            isDark ? "text-white/95" : "text-[#0F172A]"
          }`}
        >
          Loading your travel experience...
        </p>
        <div className="flex items-center justify-center gap-2" aria-hidden="true">
          <span className="w-2 h-2 rounded-full bg-[#FF6A00] animate-[pulse_1.2s_ease-in-out_infinite]" />
          <span className="w-2 h-2 rounded-full bg-[#FF6A00] animate-[pulse_1.2s_ease-in-out_0.25s_infinite]" />
          <span className="w-2 h-2 rounded-full bg-[#FF6A00] animate-[pulse_1.2s_ease-in-out_0.5s_infinite]" />
        </div>
      </div>
    </div>
  );
}
