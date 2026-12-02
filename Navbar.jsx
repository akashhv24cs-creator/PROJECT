import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LINKS } from "./index.js";
import { useAuth } from "./src/hooks/useAuth";
import { useTheme } from "./src/context/ThemeContext";
import { subscribeToUserNotifications } from "./src/services/notification.service";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showAppModal, setShowAppModal] = useState(false);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(0);

  const profileRef = useRef(null);
  const mobileDrawerRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, userProfile, currentUser, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  // Scroll listener to toggle compact/elevated sticky header
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus upon route change
  useEffect(() => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Outside click & Escape listener for profile popover
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Live unread notifications subscription for badge
  useEffect(() => {
    if (!currentUser?.uid) {
      setUnreadNotifsCount(0);
      return () => {};
    }

    const unsubscribe = subscribeToUserNotifications(
      currentUser.uid,
      (notifs) => {
        const unread = notifs.filter((n) => !n.read).length;
        setUnreadNotifsCount(unread);
      },
      () => {}
    );

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [currentUser?.uid]);

  // Lock background scroll when Mobile Menu Drawer or App Modal is active
  useEffect(() => {
    const isLocked = mobileMenuOpen || showAppModal;
    if (isLocked) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [mobileMenuOpen, showAppModal]);

  // Smooth scroll handler for anchor links (#about, #contact, #routes)
  const handleAnchorClick = useCallback(
    (e, targetHash) => {
      e.preventDefault();
      setMobileMenuOpen(false);
      setProfileMenuOpen(false);
      setActiveDropdown(null);

      if (location.pathname !== "/home") {
        navigate(`/home${targetHash}`);
        return;
      }

      const el = document.querySelector(targetHash);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      } else {
        navigate(`/home${targetHash}`);
      }
    },
    [location.pathname, navigate]
  );

  // Active page helpers
  const isHome = location.pathname === "/home";
  const isFleet =
    location.pathname === "/fleets" ||
    location.pathname === "/fleet";
  const isDestinations = location.pathname.startsWith("/destination");
  const isAbout = location.hash === "#about";
  const isContact = location.hash === "#contact";
  const isBookings =
    location.pathname === "/bookings" || location.pathname.startsWith("/booking");
  const isProfile = location.pathname === "/profile";
  const isNotifications = location.pathname === "/notifications";

  // User display name & initials
  const userInitial = (userProfile?.name || currentUser?.phoneNumber || "U")
    .charAt(0)
    .toUpperCase();
  const userShortName = userProfile?.name
    ? userProfile.name.split(" ")[0]
    : "Traveler";

  return (
    <>
      {/* ──────────────────────────────────────────────────────────────────────────
          MAIN STICKY HEADER (DESKTOP & MOBILE)
      ────────────────────────────────────────────────────────────────────────── */}
      <header
        role="banner"
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/95 dark:bg-[#07111F]/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800/90 shadow-sm shadow-slate-900/5 dark:shadow-black/40 py-2 sm:py-2.5"
            : "bg-[#FFFBF7]/90 dark:bg-[#07111F]/90 backdrop-blur-sm border-b border-slate-200/60 dark:border-slate-800/60 py-3 sm:py-3.5"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-11 sm:h-12">
            
            {/* ──────────────────────────────────────────────────────────────────
                LEFT SECTION: Brand Logo & Typography
            ────────────────────────────────────────────────────────────────── */}
            <div className="flex items-center shrink-0">
              <Link
                to="/"
                className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 focus-visible:ring-offset-2 rounded-xl"
                aria-label="Zenera Trips Homepage"
              >
                {/* Logo Icon Mark */}
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden shadow-xs flex items-center justify-center bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 p-1 shrink-0 group-hover:border-orange/60 group-hover:shadow-sm group-hover:shadow-orange/10 transition-all duration-200">
                  <img
                    src="/favicon.svg"
                    alt="Zenera Trips Logo"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                    width="40"
                    height="40"
                  />
                </div>

                {/* Brand Name & Tagline */}
                <div className="flex flex-col">
                  <span className="font-heading font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white tracking-tight leading-none group-hover:text-orange transition-colors duration-150">
                    Zenera{" "}
                    <span className="text-orange font-black italic">Trips</span>
                  </span>
                  <span className="text-[9.5px] sm:text-[10px] font-extrabold text-slate-600 dark:text-slate-300 tracking-[0.2em] uppercase leading-tight mt-0.5">
                    CHALO KAHI BHI.
                  </span>
                </div>
              </Link>
            </div>

            {/* ──────────────────────────────────────────────────────────────────
                CENTER SECTION: 6 Key Navigation Items (Desktop)
            ────────────────────────────────────────────────────────────────── */}
            <nav
              role="navigation"
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-1 xl:gap-2.5"
            >
              {/* 1. Home */}
              <Link
                to="/home"
                className={`relative px-3.5 xl:px-4 py-2 text-[15px] xl:text-base font-bold tracking-tight rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 ${
                  isHome && !isAbout && !isContact
                    ? "text-orange font-extrabold bg-orange/8 dark:bg-orange/10"
                    : "text-slate-800 dark:text-slate-100 hover:text-orange hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                }`}
              >
                <span>Home</span>
                {isHome && !isAbout && !isContact && (
                  <motion.div
                    layoutId="desktop-active-indicator"
                    className="absolute -bottom-1 left-3.5 right-3.5 h-[2.5px] bg-orange rounded-full"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </Link>

              {/* 2. Our Fleet */}
              <Link
                to="/fleets"
                className={`relative px-3.5 xl:px-4 py-2 text-[15px] xl:text-base font-bold tracking-tight rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 ${
                  isFleet
                    ? "text-orange font-extrabold bg-orange/8 dark:bg-orange/10"
                    : "text-slate-800 dark:text-slate-100 hover:text-orange hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                }`}
              >
                <span>Our Fleet</span>
                {isFleet && (
                  <motion.div
                    layoutId="desktop-active-indicator"
                    className="absolute -bottom-1 left-3.5 right-3.5 h-[2.5px] bg-orange rounded-full"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </Link>

              {/* 3. Destinations */}
              <Link
                to="/destinations"
                className={`relative px-3.5 xl:px-4 py-2 text-[15px] xl:text-base font-bold tracking-tight rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 ${
                  isDestinations
                    ? "text-orange font-extrabold bg-orange/8 dark:bg-orange/10"
                    : "text-slate-800 dark:text-slate-100 hover:text-orange hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                }`}
              >
                <span>Destinations</span>
                {isDestinations && (
                  <motion.div
                    layoutId="desktop-active-indicator"
                    className="absolute -bottom-1 left-3.5 right-3.5 h-[2.5px] bg-orange rounded-full"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </Link>

              {/* 5. About Us */}
              <a
                href="/#about"
                onClick={(e) => handleAnchorClick(e, "#about")}
                className={`relative px-3.5 xl:px-4 py-2 text-[15px] xl:text-base font-bold tracking-tight rounded-full transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 ${
                  isAbout
                    ? "text-orange font-extrabold bg-orange/8 dark:bg-orange/10"
                    : "text-slate-800 dark:text-slate-100 hover:text-orange hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                }`}
              >
                <span>About Us</span>
                {isAbout && (
                  <motion.div
                    layoutId="desktop-active-indicator"
                    className="absolute -bottom-1 left-3.5 right-3.5 h-[2.5px] bg-orange rounded-full"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </a>

              {/* 6. Contact Us */}
              <a
                href="/#contact"
                onClick={(e) => handleAnchorClick(e, "#contact")}
                className={`relative px-3.5 xl:px-4 py-2 text-[15px] xl:text-base font-bold tracking-tight rounded-full transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 ${
                  isContact
                    ? "text-orange font-extrabold bg-orange/8 dark:bg-orange/10"
                    : "text-slate-800 dark:text-slate-100 hover:text-orange hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                }`}
              >
                <span>Contact Us</span>
                {isContact && (
                  <motion.div
                    layoutId="desktop-active-indicator"
                    className="absolute -bottom-1 left-3.5 right-3.5 h-[2.5px] bg-orange rounded-full"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </a>
            </nav>

            {/* ──────────────────────────────────────────────────────────────────
                RIGHT SECTION: Book Button & Account Profile (Desktop)
            ────────────────────────────────────────────────────────────────── */}
            <div className="hidden lg:flex items-center gap-2.5 xl:gap-3">
              
              {/* Optional 24/7 Helpline Pill (High Visibility on large screens) */}
              <a
                href="tel:9353739983"
                className="hidden 2xl:inline-flex items-center gap-2 px-3.5 h-10 rounded-full bg-slate-100/80 hover:bg-orange-50/80 dark:bg-slate-800/70 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 hover:text-orange dark:hover:text-orange text-xs font-semibold border border-slate-200/80 dark:border-slate-700/70 hover:border-orange/40 transition-all duration-200 cursor-pointer whitespace-nowrap group shrink-0"
                title="Call 24/7 Helpline: +91 93537 39983"
              >
                <div className="w-6 h-6 rounded-full bg-orange/15 group-hover:bg-orange text-orange group-hover:text-white flex items-center justify-center transition-colors shadow-sm">
                  <svg className="w-3 h-3 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                </div>
                <span className="font-semibold">+91 93537 39983</span>
              </a>

              {/* PRIMARY PROMINENT ACTION: Book Your Trip Button */}
              <Link
                to="/book"
                className="inline-flex items-center gap-2 px-5 sm:px-6 h-10 rounded-full bg-gradient-to-r from-[#FF6A00] to-[#FF8019] hover:from-[#FF740A] hover:to-[#FF8D2E] active:scale-[0.98] text-white text-xs sm:text-[13px] font-heading font-bold transition-all duration-200 shadow-md shadow-orange/25 hover:shadow-lg hover:shadow-orange/35 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap group ring-1 ring-white/20 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
                aria-label="Book Your Trip"
              >
                <span className="tracking-tight">Book Your Trip</span>
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center group-hover:bg-white/30 group-hover:translate-x-0.5 transition-all shrink-0">
                  <svg className="w-3 h-3 text-white stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </div>
              </Link>

              {/* USER PROFILE & ACCOUNT POPOVER (Airbnb-style pill) */}
              <div className="relative shrink-0" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-label="Account Profile and Settings Menu"
                  className={`inline-flex items-center gap-2.5 p-1 pl-3 h-10 rounded-full border transition-all duration-200 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70 ${
                    profileMenuOpen
                      ? "bg-orange/10 border-orange/50 ring-2 ring-orange/30 shadow-orange/10"
                      : "bg-white/90 hover:bg-slate-50 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border-slate-200/90 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-sm"
                  }`}
                >
                  {/* Subtle 3-line hamburger menu icon inside profile pill */}
                  <svg
                    className="w-4 h-4 text-slate-600 dark:text-slate-300"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </svg>

                  {/* Avatar / Profile Badge */}
                  <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0">
                    {isAuthenticated ? (
                      userProfile?.photoURL ? (
                        <img
                          src={userProfile.photoURL}
                          alt={userShortName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full rounded-full bg-gradient-to-br from-orange to-orangeLight text-white flex items-center justify-center text-xs font-bold shadow-2xs">
                          {userInitial}
                        </div>
                      )
                    ) : (
                      <div className="w-full h-full rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Unread Notifications Ping Badge */}
                  {unreadNotifsCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-orange ring-2 ring-white dark:ring-[#07111F] animate-pulse" />
                  )}
                </button>

                {/* Floating Account Popover Menu */}
                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -6 }}
                      transition={{ duration: 0.16, ease: "easeOut" }}
                      className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-white/95 dark:bg-[#0E1A29]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 shadow-2xl shadow-slate-900/15 dark:shadow-black/70 p-3 z-50 overflow-hidden"
                    >
                      {/* Authenticated User Header Card */}
                      {isAuthenticated ? (
                        <div className="p-3 mb-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange to-orangeLight text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
                              {userInitial}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                                {userProfile?.name || "Verified Traveler"}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                                {userProfile?.phone || currentUser?.phoneNumber || "Zenera Member"}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 mb-2 rounded-xl bg-orange-50/70 dark:bg-slate-800/60 border border-orange-200/60 dark:border-slate-700/60 text-center">
                          <p className="font-heading font-bold text-xs text-slate-900 dark:text-white mb-2">
                            Welcome to Zenera Trips
                          </p>
                          <Link
                            to="/login"
                            onClick={() => setProfileMenuOpen(false)}
                            className="block w-full py-2 px-3 rounded-lg bg-orange text-white text-xs font-bold shadow-xs hover:bg-orangeLight transition-all"
                          >
                            Sign In / Register
                          </Link>
                        </div>
                      )}

                      {/* Main Navigation Options inside Account Menu */}
                      <div className="space-y-1">
                        {isAuthenticated ? (
                          <>
                            <Link
                              to="/profile"
                              onClick={() => setProfileMenuOpen(false)}
                              className={`flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group ${
                                isProfile ? "text-orange font-bold bg-orange/5" : "text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <svg className="w-4 h-4 text-slate-500 group-hover:text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                                  <circle cx="12" cy="7" r="4" />
                                </svg>
                                <span className="text-xs font-semibold">My Profile</span>
                              </div>
                              <span className="text-[10px] text-slate-400">View</span>
                            </Link>

                            <Link
                              to="/bookings"
                              onClick={() => setProfileMenuOpen(false)}
                              className={`flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group ${
                                isBookings ? "text-orange font-bold bg-orange/5" : "text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <svg className="w-4 h-4 text-slate-500 group-hover:text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                  <line x1="16" y1="2" x2="16" y2="6" />
                                  <line x1="8" y1="2" x2="8" y2="6" />
                                  <line x1="3" y1="10" x2="21" y2="10" />
                                </svg>
                                <span className="text-xs font-semibold">My Bookings</span>
                              </div>
                              <span className="text-[10px] text-slate-400">History</span>
                            </Link>

                            <Link
                              to="/notifications"
                              onClick={() => setProfileMenuOpen(false)}
                              className={`flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group ${
                                isNotifications ? "text-orange font-bold bg-orange/5" : "text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <svg className="w-4 h-4 text-slate-500 group-hover:text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                                </svg>
                                <span className="text-xs font-semibold">Notifications</span>
                              </div>
                              {unreadNotifsCount > 0 ? (
                                <span className="px-1.5 py-0.5 rounded-full bg-orange text-white text-[10px] font-mono font-bold">
                                  {unreadNotifsCount} new
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Alerts</span>
                              )}
                            </Link>
                          </>
                        ) : (
                          <Link
                            to="/login?redirect=/bookings"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group text-slate-700 dark:text-slate-200"
                          >
                            <div className="flex items-center gap-2.5">
                              <svg className="w-4 h-4 text-slate-500 group-hover:text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                <line x1="16" y1="2" x2="16" y2="6" />
                                <line x1="8" y1="2" x2="8" y2="6" />
                                <line x1="3" y1="10" x2="21" y2="10" />
                              </svg>
                              <span className="text-xs font-semibold">Track My Booking</span>
                            </div>
                            <span className="text-[10px] text-slate-400">Login</span>
                          </Link>
                        )}

                        <div className="my-1.5 border-t border-slate-200/80 dark:border-slate-800" />

                        {/* Theme Toggle Pill */}
                        <button
                          type="button"
                          onClick={toggleTheme}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group text-slate-700 dark:text-slate-200"
                          aria-label={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
                        >
                          <div className="flex items-center gap-2.5">
                            {isDark ? (
                              <svg className="w-4 h-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="4" fill="currentColor" />
                                <line x1="12" y1="2" x2="12" y2="4" />
                                <line x1="12" y1="20" x2="12" y2="22" />
                                <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
                                <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
                                <line x1="2" y1="12" x2="4" y2="12" />
                                <line x1="20" y1="12" x2="22" y2="12" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4 text-slate-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                              </svg>
                            )}
                            <span className="text-xs font-semibold">
                              {isDark ? "Dark Theme" : "Light Theme"}
                            </span>
                          </div>
                          <div
                            className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors duration-200 ${
                              isDark ? "bg-orange justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                            }`}
                          >
                            <motion.div layout className="w-4 h-4 rounded-full bg-white shadow-xs" />
                          </div>
                        </button>

                        {/* Download App Trigger */}
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            setShowAppModal(true);
                          }}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group text-slate-700 dark:text-slate-200"
                        >
                          <div className="flex items-center gap-2.5">
                            <svg className="w-4 h-4 text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                              <path d="M12 17V3" />
                              <path d="m6 11 6 6 6-6" />
                              <path d="M19 21H5" />
                            </svg>
                            <span className="text-xs font-semibold">Download Mobile App</span>
                          </div>
                          <span className="text-[10px] text-orange font-bold">Android</span>
                        </button>

                        {/* 24/7 Helpline */}
                        <a
                          href="tel:+919353739983"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group text-slate-700 dark:text-slate-200"
                        >
                          <div className="flex items-center gap-2 shrink-0">
                            <svg className="w-4 h-4 text-emerald-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                            </svg>
                            <span className="text-xs font-semibold whitespace-nowrap">24/7 Helpline</span>
                          </div>
                          <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">+91 93537 39983</span>
                        </a>

                        {/* Sign Out (Authenticated only) */}
                        {isAuthenticated && (
                          <div className="pt-1.5 border-t border-slate-200/80 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => {
                                setProfileMenuOpen(false);
                                if (typeof logout === "function") logout();
                              }}
                              className="w-full flex items-center justify-between p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors font-bold text-xs cursor-pointer"
                            >
                              <span>Sign Out</span>
                              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                <polyline points="16 17 21 12 16 7" />
                                <line x1="21" y1="12" x2="9" y2="12" />
                              </svg>
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* ──────────────────────────────────────────────────────────────────
                MOBILE CONTROLS (HAMBURGER & ACTIONS)
            ────────────────────────────────────────────────────────────────── */}
            <div className="flex items-center gap-2 lg:hidden">
              
              {/* Direct Quick Call Button on Mobile */}
              <a
                href="tel:9353739983"
                className="w-9 h-9 rounded-full bg-orange/10 text-orange border border-orange/20 flex items-center justify-center hover:bg-orange hover:text-white transition-colors"
                title="Call Helpline"
                aria-label="Call 24/7 Helpline"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
              </a>

              {/* Mobile Quick User Profile Button */}
              <Link
                to={isAuthenticated ? "/profile" : "/login"}
                className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 overflow-hidden"
                aria-label={isAuthenticated ? "Account Profile" : "Login"}
              >
                {isAuthenticated ? (
                  userProfile?.photoURL ? (
                    <img src={userProfile.photoURL} alt={userShortName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-orange to-orangeLight text-white flex items-center justify-center text-xs font-bold">
                      {userInitial}
                    </div>
                  )
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                )}
              </Link>

              {/* Hamburger Button with Animated 3-Line to X Transition */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="w-10 h-10 flex flex-col items-center justify-center rounded-xl bg-slate-100/90 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/70"
                aria-label={mobileMenuOpen ? "Close Navigation Menu" : "Open Navigation Menu"}
                aria-expanded={mobileMenuOpen}
              >
                <div
                  className={`w-5 h-0.5 bg-current rounded-full transition-all duration-300 ${
                    mobileMenuOpen ? "rotate-45 translate-y-1.5" : "-translate-y-1"
                  }`}
                />
                <div
                  className={`w-5 h-0.5 bg-current rounded-full transition-all duration-200 ${
                    mobileMenuOpen ? "opacity-0" : "opacity-100"
                  }`}
                />
                <div
                  className={`w-5 h-0.5 bg-current rounded-full transition-all duration-300 ${
                    mobileMenuOpen ? "-rotate-45 -translate-y-1.5" : "translate-y-1"
                  }`}
                />
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* ──────────────────────────────────────────────────────────────────────────
          MOBILE SLIDE-IN NAVIGATION DRAWER (with Backdrop & Smooth Slide)
      ────────────────────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden flex justify-end">
            
            {/* Backdrop Blur Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
              aria-hidden="true"
            />

            {/* Slide-in Drawer Panel */}
            <motion.div
              ref={mobileDrawerRef}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="relative w-[85%] max-w-sm h-full bg-white dark:bg-[#07111F] text-slate-800 dark:text-slate-100 shadow-2xl flex flex-col justify-between overflow-y-auto border-l border-slate-200 dark:border-slate-800 z-10"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation Menu"
            >
              {/* Drawer Top / Header */}
              <div className="p-5 pb-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 group"
                >
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-0.5 shrink-0">
                    <img src="/favicon.svg" alt="Zenera Trips Logo" className="w-full h-full object-contain" />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-heading font-extrabold text-base text-slate-900 dark:text-white leading-none">
                      Zenera <span className="text-orange italic">Trips</span>
                    </span>
                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase mt-0.5">
                      CHALO KAHI BHI.
                    </span>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Close navigation drawer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {/* Drawer Content: User Card + Nav Links */}
              <div className="p-5 flex-1 space-y-4">
                
                {/* User Status Card */}
                {isAuthenticated ? (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange to-orangeLight text-white flex items-center justify-center font-bold text-sm shrink-0">
                        {userInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {userProfile?.name || "Traveler"}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                          {userProfile?.phone || currentUser?.phoneNumber || ""}
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-xs font-bold text-orange px-2.5 py-1.5 rounded-lg bg-orange/10 hover:bg-orange hover:text-white transition-colors shrink-0"
                    >
                      Profile
                    </Link>
                  </div>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full py-3 px-4 rounded-xl bg-orange/10 hover:bg-orange/15 border border-orange/30 text-orange font-bold text-xs sm:text-sm text-center transition-colors"
                  >
                    Login / Sign Up for Better Experience
                  </Link>
                )}

                {/* Primary Navigation Links */}
                <nav className="space-y-1">
                  
                  {/* 1. Home */}
                  <Link
                    to="/home"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-[15px] sm:text-base font-bold transition-colors ${
                      isHome && !isAbout && !isContact
                        ? "bg-orange/10 text-orange font-extrabold"
                        : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <svg className="w-5 h-5 text-orange shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                    <span>Home</span>
                  </Link>

                  {/* 2. Our Fleet */}
                  <Link
                    to="/fleets"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-[15px] sm:text-base font-bold transition-colors ${
                      isFleet
                        ? "bg-orange/10 text-orange font-extrabold"
                        : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <svg className="w-5 h-5 text-orange shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                      <circle cx="7" cy="17" r="2" />
                      <path d="M9 17h6" />
                      <circle cx="17" cy="17" r="2" />
                    </svg>
                    <span>Our Fleet</span>
                  </Link>

                  {/* 4. Destinations */}
                  <Link
                    to="/destinations"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-[15px] sm:text-base font-bold transition-colors ${
                      isDestinations
                        ? "bg-orange/10 text-orange font-extrabold"
                        : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <svg className="w-5 h-5 text-orange shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>Destinations</span>
                  </Link>

                  {/* 5. About Us */}
                  <a
                    href="/#about"
                    onClick={(e) => handleAnchorClick(e, "#about")}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-[15px] sm:text-base font-bold transition-colors cursor-pointer ${
                      isAbout
                        ? "bg-orange/10 text-orange font-extrabold"
                        : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <svg className="w-5 h-5 text-orange shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 16v-4" />
                      <path d="M12 8h.01" />
                    </svg>
                    <span>About Us</span>
                  </a>

                  {/* 6. Contact Us */}
                  <a
                    href="/#contact"
                    onClick={(e) => handleAnchorClick(e, "#contact")}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-[15px] sm:text-base font-bold transition-colors cursor-pointer ${
                      isContact
                        ? "bg-orange/10 text-orange font-extrabold"
                        : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <svg className="w-5 h-5 text-orange shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <span>Contact Us</span>
                  </a>

                  {/* Secondary mobile links: My Bookings & Notifications */}
                  <div className="pt-2 my-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
                    <Link
                      to={isAuthenticated ? "/bookings" : "/login?redirect=/bookings"}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[15px] font-bold transition-colors ${
                        isBookings
                          ? "bg-orange/10 text-orange font-extrabold"
                          : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <svg className="w-4 h-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <span>My Bookings</span>
                      </div>
                      <span className="text-[10px] text-slate-400">View</span>
                    </Link>

                    {isAuthenticated && (
                      <Link
                        to="/notifications"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[15px] font-bold transition-colors ${
                          isNotifications
                            ? "bg-orange/10 text-orange font-extrabold"
                            : "text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <svg className="w-4 h-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                          </svg>
                          <span>Notifications</span>
                        </div>
                        {unreadNotifsCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-orange text-white text-[10px] font-mono font-bold">
                            {unreadNotifsCount} new
                          </span>
                        )}
                      </Link>
                    )}
                  </div>
                </nav>
              </div>

              {/* Drawer Bottom Actions & CTA */}
              <div className="p-5 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900/40">
                
                {/* Theme Switcher Toggle */}
                <div
                  onClick={toggleTheme}
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60 cursor-pointer"
                  aria-label={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
                >
                  <div className="flex items-center gap-2.5">
                    {isDark ? (
                      <svg className="w-4 h-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="4" fill="currentColor" />
                        <line x1="12" y1="2" x2="12" y2="4" />
                        <line x1="12" y1="20" x2="12" y2="22" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4 text-slate-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                      </svg>
                    )}
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {isDark ? "Dark Theme" : "Light Theme"}
                    </span>
                  </div>
                  <div
                    className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors duration-200 ${
                      isDark ? "bg-orange justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full bg-white shadow-xs" />
                  </div>
                </div>

                {/* Primary Booking Button */}
                <Link
                  to="/book"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#FF6A00] to-[#FF8019] text-white font-heading font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange/30 active:scale-[0.98] transition-all"
                >
                  <span>Book Your Trip</span>
                  <svg className="w-4 h-4 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </Link>

                {/* Secondary 2-Column Buttons: Helpline & Download App */}
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="tel:9353739983"
                    className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <svg className="w-3.5 h-3.5 text-emerald-500 fill-current" viewBox="0 0 24 24">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <span>Helpline</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowAppModal(true);
                    }}
                    className="py-2.5 px-3 rounded-xl bg-orange/10 border border-orange/30 text-orange font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 17V3" />
                      <path d="m6 11 6 6 6-6" />
                      <path d="M19 21H5" />
                    </svg>
                    <span>Get App</span>
                  </button>
                </div>

                {/* Sign Out (Mobile) */}
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (typeof logout === "function") logout();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl border border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span>Sign Out of Account</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ──────────────────────────────────────────────────────────────────────────
          GET APP MODAL DIALOG (via Portal to document.body)
      ────────────────────────────────────────────────────────────────────────── */}
      {typeof document !== "undefined" &&
        showAppModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/65 dark:bg-black/85 backdrop-blur-sm transition-all"
            onClick={() => setShowAppModal(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="get-app-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.18 }}
              className="bg-white dark:bg-[#0E1A29] rounded-3xl max-w-sm w-full p-6 sm:p-7 text-center shadow-2xl relative border border-slate-200 dark:border-slate-800 my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowAppModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>

              <div className="w-14 h-14 rounded-2xl bg-orange/10 text-orange flex items-center justify-center mx-auto mb-4 shadow-sm shadow-orange/20">
                <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                  <path d="M12 18h.01" />
                </svg>
              </div>

              <h3 id="get-app-modal-title" className="font-heading font-extrabold text-xl text-slate-900 dark:text-white mb-2">
                Download Zenera Trips
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
                Experience fast outstation cab bookings, live GPS vehicle tracking, and instant itinerary updates right from your smartphone.
              </p>

              <div className="space-y-3">
                <a
                  href={LINKS.playStore || LINKS.PLAYSTORE || "https://play.google.com/store/apps/details?id=com.zenera.trips"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M3.18 23.76c.41.22.87.24 1.3.06l12.44-7.16-2.84-2.84L3.18 23.76zM20.44 10.54l-2.94-1.7-3.18 3.18 3.18 3.18 2.96-1.72c.84-.48.84-1.96-.02-1.94zM1.5.78C1.2 1.1 1 1.6 1 2.22v19.56c0 .62.2 1.12.52 1.44l.08.06 10.96-10.96v-.24L1.5.78zM4.48.18l12.44 7.18-2.84 2.84L3.18.24C3.62.06 4.07.08 4.48.18z"/>
                  </svg>
                  <span>Get it on Google Play</span>
                </a>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152436] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  iOS App coming soon on Apple App Store
                </div>
              </div>
            </motion.div>
          </div>,
          document.body
        )}
    </>
  );
}
