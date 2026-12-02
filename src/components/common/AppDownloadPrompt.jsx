import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { APP_DOWNLOAD_CONFIG } from "../../config/appDownload";
import {
  detectPlatform,
  isSupportedAppRoute,
  checkInstalledNativeApp,
  hasAttemptedDeepLinkThisSession,
  openRouteInApp,
} from "../../utils/deepLink";

export default function AppDownloadPrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [canDeepLinkRoute, setCanDeepLinkRoute] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const dialogRef = useRef(null);
  const primaryButtonRef = useRef(null);
  const previousActiveElementRef = useRef(null);

  // Initialize device detection, installed-app check, and session storage
  useEffect(() => {
    let isMounted = true;
    let timer = null;

    const { isIOS: iosDevice, isMobile: mobileDevice, isStandalone } =
      detectPlatform();

    if (isStandalone) {
      return;
    }

    // Check if already dismissed in this session
    try {
      const sessionDismissed = sessionStorage.getItem(
        APP_DOWNLOAD_CONFIG.sessionStorageKey
      );
      if (sessionDismissed) {
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    setIsIOS(iosDevice);

    const routeSupported = isSupportedAppRoute(window.location.pathname);
    setCanDeepLinkRoute(routeSupported);

    const initPrompt = async () => {
      const installed = mobileDevice ? await checkInstalledNativeApp() : false;
      if (!isMounted) return;

      setIsAppInstalled(installed);

      // If installed app is confirmed and route is supported, attempt one-time handoff
      if (
        installed &&
        routeSupported &&
        !hasAttemptedDeepLinkThisSession()
      ) {
        openRouteInApp({
          pathname: window.location.pathname,
          search: window.location.search,
          hash: window.location.hash,
        });
      }

      // Startup timer
      timer = setTimeout(() => {
        if (!isMounted) return;
        previousActiveElementRef.current = document.activeElement;
        setIsOpen(true);
      }, APP_DOWNLOAD_CONFIG.startupDelayMs);
    };

    initPrompt();

    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Set session flag to prevent popup on subsequent navigation during the same session
  const markSessionDismissed = useCallback(() => {
    try {
      sessionStorage.setItem(APP_DOWNLOAD_CONFIG.sessionStorageKey, "true");
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Dismiss / Continue on Web handler
  const handleClose = useCallback(() => {
    markSessionDismissed();
    setIsOpen(false);

    if (
      previousActiveElementRef.current &&
      typeof previousActiveElementRef.current.focus === "function"
    ) {
      setTimeout(() => {
        previousActiveElementRef.current?.focus({ preventScroll: true });
      }, 50);
    }
  }, [markSessionDismissed]);

  // Primary CTA "Get the App" / "Open App" handler
  const handleGetApp = useCallback(() => {
    if (isAppInstalled && canDeepLinkRoute) {
      openRouteInApp({
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
      });
      return;
    }

    markSessionDismissed();
    setIsOpen(false);

    let targetUrl = APP_DOWNLOAD_CONFIG.playStoreUrl;
    if (isIOS && APP_DOWNLOAD_CONFIG.appStoreUrl) {
      targetUrl = APP_DOWNLOAD_CONFIG.appStoreUrl;
    }

    if (targetUrl) {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
  }, [isAppInstalled, canDeepLinkRoute, isIOS, markSessionDismissed]);

  // Focus trap & ESC key handling
  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = setTimeout(() => {
      primaryButtonRef.current?.focus({ preventScroll: true });
    }, 100);

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusableElements = dialogRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  const backdropTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { duration: 0.2, ease: "easeOut" };

  const modalVariants = shouldReduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        initial: { opacity: 0, scale: 0.96, y: 8 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.96, y: 8 },
      };

  const modalTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { duration: 0.22, ease: [0.16, 1, 0.3, 1] };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center overflow-y-auto overflow-x-hidden"
          style={{
            paddingTop: "max(1rem, env(safe-area-inset-top))",
            paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
            paddingLeft: "max(1rem, env(safe-area-inset-left))",
            paddingRight: "max(1rem, env(safe-area-inset-right))",
          }}
          role="presentation"
        >
          {/* Backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={backdropTransition}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/50 dark:bg-black/75 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Compact Modal Card */}
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-download-title"
            aria-describedby="app-download-desc"
            variants={modalVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={modalTransition}
            className="relative z-10 w-full max-w-[440px] rounded-[22px] bg-white dark:bg-[#0E1A29] border border-slate-200/80 dark:border-[#1E2E42] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.65)] overflow-hidden text-charcoal dark:text-white"
          >
            {/* Subtle top orange accent */}
            <div className="h-[3px] w-full bg-[#FF6900]" />

            {/* Close Button */}
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 hover:text-charcoal dark:hover:text-white flex items-center justify-center transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6900]"
              aria-label="Close"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>

            <div className="p-5 sm:p-6 space-y-4">
              {/* 1. Brand Header */}
              <div className="flex items-center gap-3 pr-9">
                <div className="w-11 h-11 rounded-xl bg-[#FF6900]/10 dark:bg-[#FF6900]/15 border border-[#FF6900]/20 flex items-center justify-center p-2 shrink-0">
                  <img
                    src="/favicon.svg"
                    alt="Zenera Trips Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="font-heading font-bold text-base sm:text-[17px] text-charcoal dark:text-white tracking-tight leading-none">
                      {APP_DOWNLOAD_CONFIG.appName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FF6900]/10 dark:bg-[#FF6900]/20 text-[#FF6900] font-bold text-[10px] uppercase tracking-wider leading-none">
                      OFFICIAL APP
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 leading-none">
                    {APP_DOWNLOAD_CONFIG.tagline}
                  </p>
                </div>
              </div>

              {/* 2 & 3. Heading & Short Description */}
              <div className="space-y-1.5">
                <h2
                  id="app-download-title"
                  className="font-heading font-bold text-lg sm:text-[20px] text-charcoal dark:text-white tracking-tight leading-snug"
                >
                  {APP_DOWNLOAD_CONFIG.heading}
                </h2>
                <p
                  id="app-download-desc"
                  className="text-[13px] sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-body"
                >
                  {APP_DOWNLOAD_CONFIG.description}
                </p>
              </div>

              {/* 4. Two Action Buttons Side by Side */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                {/* Secondary Button: Continue on Web */}
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-11 px-3 sm:px-4 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-[#24364D] hover:bg-slate-50 dark:hover:bg-white/10 hover:border-slate-300 text-slate-700 dark:text-slate-200 font-heading font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6900] flex items-center justify-center whitespace-nowrap"
                >
                  {APP_DOWNLOAD_CONFIG.secondaryCta}
                </button>

                {/* Primary Button: Get the App / Open App */}
                <button
                  ref={primaryButtonRef}
                  type="button"
                  onClick={handleGetApp}
                  className="h-11 px-3 sm:px-4 rounded-xl bg-[#FF6900] hover:bg-[#E85F00] active:scale-[0.98] text-white font-heading font-bold text-xs sm:text-sm shadow-sm shadow-[#FF6900]/25 transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#FF6900] flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {isAppInstalled && canDeepLinkRoute ? (
                    <>
                      <svg
                        className="w-4 h-4 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M15 3h6v6" />
                        <path d="M10 14 21 3" />
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      </svg>
                      <span>{APP_DOWNLOAD_CONFIG.openAppCta}</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-4 h-4 shrink-0"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M3.18 23.76c.41.22.87.24 1.3.06l12.44-7.16-2.84-2.84L3.18 23.76zM20.44 10.54l-2.94-1.7-3.18 3.18 3.18 3.18 2.96-1.72c.84-.48.84-1.96-.02-1.94zM1.5.78C1.2 1.1 1 1.6 1 2.22v19.56c0 .62.2 1.12.52 1.44l.08.06 10.96-10.96v-.24L1.5.78zM4.48.18l12.44 7.18-2.84 2.84L3.18.24C3.62.06 4.07.08 4.48.18z" />
                      </svg>
                      <span>{APP_DOWNLOAD_CONFIG.primaryCta}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
