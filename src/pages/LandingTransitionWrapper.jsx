import { useState, useEffect, useRef, useCallback } from "react";
import TripEntryPage from "../pages/TripEntryPage.jsx";
import HomePage from "../pages/HomePage.jsx";
import CarTransitionOverlay from "../components/common/CarTransitionOverlay.jsx";

const SESSION_KEY = "zenera_landing_completed";

/**
 * Connects the introductory TripEntryPage and main HomePage at `/`
 * with a one-way, scroll-triggered full-screen car loading transition.
 * Neither TripEntryPage nor HomePage is visually modified.
 */
export default function LandingTransitionWrapper() {
  const [phase, setPhase] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === "true"
        ? "homepage"
        : "landing";
    } catch {
      return "landing";
    }
  });

  const [showOverlay, setShowOverlay] = useState(false);
  const triggeredRef = useRef(false);
  const touchStartYRef = useRef(null);

  const triggerTransition = useCallback(() => {
    if (triggeredRef.current || phase !== "landing") return;
    triggeredRef.current = true;
    setShowOverlay(true);
  }, [phase]);

  // Lock background scrolling while the full-screen overlay is active
  useEffect(() => {
    if (!showOverlay) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showOverlay]);

  // Listen for downward scroll intent (wheel, touch swipe up, keyboard) on landing phase
  useEffect(() => {
    if (phase !== "landing") return;

    const isInsideScrollableDropdown = (target) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest("ul, [role='listbox'], .overflow-y-auto, [data-scrollable]")
      );
    };

    const handleWheel = (e) => {
      if (triggeredRef.current) return;
      if (isInsideScrollableDropdown(e.target)) return;
      if (e.deltaY > 12) {
        triggerTransition();
      }
    };

    const handleTouchStart = (e) => {
      if (triggeredRef.current) return;
      if (e.touches.length === 1) {
        touchStartYRef.current = e.touches[0].clientY;
      }
    };

    const handleTouchMove = (e) => {
      if (triggeredRef.current || touchStartYRef.current === null) return;
      if (isInsideScrollableDropdown(e.target)) return;
      const currentY = e.touches[0].clientY;
      const delta = touchStartYRef.current - currentY;
      if (delta > 28) {
        triggerTransition();
      }
    };

    const handleKeyDown = (e) => {
      if (triggeredRef.current) return;
      if (
        e.key === "ArrowDown" ||
        e.key === "PageDown" ||
        (e.key === " " &&
          !(e.target instanceof HTMLInputElement) &&
          !(e.target instanceof HTMLTextAreaElement))
      ) {
        triggerTransition();
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: true });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [phase, triggerTransition]);

  const handleReadyForHomepage = useCallback(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, "true");
    } catch {
      // Ignore storage errors
    }
    setPhase("homepage");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  const handleOverlayFinish = useCallback(() => {
    setShowOverlay(false);
    document.body.style.overflow = "";
  }, []);

  return (
    <>
      {phase === "landing" ? <TripEntryPage /> : <HomePage />}
      {showOverlay && (
        <CarTransitionOverlay
          onReadyForHomepage={handleReadyForHomepage}
          onFinish={handleOverlayFinish}
        />
      )}
    </>
  );
}
