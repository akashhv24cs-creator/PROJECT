import React, { useState } from "react";
import { motion } from "framer-motion";

export type AvatarState =
  | "idle"
  | "welcome"
  | "thinking"
  | "speaking"
  | "happy"
  | "error"
  | "listening";

interface ZenAIAvatarProps {
  state?: AvatarState;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showStatusIndicator?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: "w-8 h-8 sm:w-9 sm:h-9",
  sm: "w-10 h-10 sm:w-11 sm:h-11",
  md: "w-12 h-12 sm:w-13 sm:h-13",
  lg: "w-16 h-16 sm:w-18 sm:h-18",
  xl: "w-24 h-24 sm:w-28 sm:h-28",
};

export default function ZenAIAvatar({
  state = "idle",
  size = "md",
  showStatusIndicator = false,
  className = "",
}: ZenAIAvatarProps) {
  const [imageError, setImageError] = useState(false);

  // Motion variants for natural floating / expressive character animation
  const animationVariants = {
    idle: {
      y: [0, -2.5, 0],
      transition: {
        duration: 3,
        repeat: Infinity,
        ease: "easeInOut",
      },
    },
    welcome: {
      scale: [1, 1.06, 1],
      rotate: [0, 3, -3, 0],
      transition: {
        duration: 2.2,
        repeat: Infinity,
        ease: "easeInOut",
      },
    },
    thinking: {
      rotate: [-3, 3, -3],
      y: [0, -2, 0],
      transition: {
        duration: 2,
        repeat: Infinity,
        ease: "easeInOut",
      },
    },
    speaking: {
      scale: [1, 1.05, 1],
      y: [0, -2.5, 0],
      transition: {
        duration: 1.2,
        repeat: Infinity,
        ease: "easeInOut",
      },
    },
    happy: {
      y: [0, -4, 0],
      scale: [1, 1.08, 1],
      transition: {
        duration: 1.6,
        repeat: Infinity,
        ease: "easeInOut",
      },
    },
    error: {
      x: [0, -3, 3, -2, 0],
      transition: {
        duration: 0.5,
      },
    },
    listening: {
      scale: [1, 1.04, 1],
      transition: {
        duration: 2.2,
        repeat: Infinity,
        ease: "easeInOut",
      },
    },
  };

  // State-specific glow drop-shadow filters (without any enclosing circles)
  const getGlowClass = () => {
    switch (state) {
      case "thinking":
        return "drop-shadow-[0_4px_12px_rgba(251,191,36,0.55)]";
      case "speaking":
        return "drop-shadow-[0_4px_14px_rgba(255,106,0,0.65)]";
      case "happy":
        return "drop-shadow-[0_4px_12px_rgba(16,185,129,0.55)]";
      case "error":
        return "drop-shadow-[0_4px_10px_rgba(244,63,94,0.6)]";
      default:
        return "drop-shadow-[0_4px_8px_rgba(0,0,0,0.18)] dark:drop-shadow-[0_4px_12px_rgba(255,106,0,0.25)]";
    }
  };

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_MAP[size]} ${className}`}>
      {/* Avatar Character (Without any circles or enclosing circular borders) */}
      <motion.div
        variants={animationVariants}
        animate={state}
        className={`relative w-full h-full flex items-center justify-center select-none transition-all duration-300 ${getGlowClass()}`}
      >
        {!imageError ? (
          <img
            src="/zenai/zenai_concierge.png"
            alt="ZENAI AI Concierge"
            onError={() => setImageError(true)}
            className="w-full h-full object-contain pointer-events-none drop-shadow-md scale-110"
            loading="eager"
          />
        ) : (
          /* High-fidelity Vector SVG Concierge Avatar fallback */
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full object-contain pointer-events-none"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Elegant stylized concierge silhouette with headset */}
            <circle cx="50" cy="38" r="18" fill="#FDBA74" />
            <path d="M50 20C40 20 32 26 32 36C32 40 34 44 36 46C38 38 42 30 50 28C58 30 62 38 64 46C66 44 68 40 68 36C68 26 60 20 50 20Z" fill="#334155" />
            {/* Headset earpiece and mic */}
            <path d="M34 38C34 26 42 22 50 22C58 22 66 26 66 38" stroke="#FF6A00" strokeWidth="3" strokeLinecap="round" />
            <circle cx="66" cy="38" r="4" fill="#FF6A00" />
            <path d="M66 40C66 48 58 52 52 52" stroke="#FF6A00" strokeWidth="2.5" strokeLinecap="round" />
            {/* Blazer & Collar */}
            <path d="M26 84C26 66 36 58 50 58C64 58 74 66 74 84" fill="#0F172A" />
            <polygon points="50,68 42,58 58,58" fill="#FF6A00" />
            <polygon points="50,72 45,62 55,62" fill="#FFFFFF" />
          </svg>
        )}
      </motion.div>

      {/* Online Status Dot */}
      {showStatusIndicator && (
        <span
          title="ZENAI Online"
          className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3"
        >
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border border-white dark:border-[#0B1526]" />
        </span>
      )}
    </div>
  );
}

