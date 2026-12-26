import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Navbar from "../../Navbar.jsx";
import Footer from "../../Footer.jsx";
import { usePageSEO } from "../hooks/usePageSEO";
import { LINKS } from "../../index.js";

export default function TourPackages() {
  const [notifyInput, setNotifyInput] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  usePageSEO({
    canonical: "https://zeneraindia.com/packages",
    title: "Tour Packages — Coming Soon | Zenera Trips",
    description: "Curated holiday tour packages are coming soon to Zenera Trips. Book our outstation cabs and tempo travellers today.",
    robots: "index, follow",
  });

  const handleNotifySubmit = (e) => {
    e.preventDefault();
    if (!notifyInput.trim()) return;
    setSubscribed(true);
    setNotifyInput("");
  };

  return (
    <div className="min-h-screen bg-[#FFFBF7] dark:bg-[#07111F] text-charcoal dark:text-white font-sans flex flex-col justify-between transition-colors duration-200">
      <Navbar />

      <main className="flex-1 flex items-center justify-center py-24 sm:py-32 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        {/* Soft background ambient glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-orange/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl mx-auto text-center space-y-6 sm:space-y-8">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange/10 border border-orange/30 text-orange"
          >
            <span className="w-2 h-2 rounded-full bg-orange animate-pulse" />
            <span className="text-xs sm:text-sm font-extrabold tracking-wider uppercase">
              Coming Soon
            </span>
          </motion.div>

          {/* Heading */}
          <motion.h1
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-heading font-extrabold text-3xl sm:text-5xl lg:text-6xl text-charcoal dark:text-white tracking-tight"
          >
            Tour Packages <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange to-amber-500">
              Are Coming Soon
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-sm sm:text-base lg:text-lg text-slate-600 dark:text-slate-300 max-w-lg mx-auto leading-relaxed"
          >
            We are curating handpicked, all-inclusive vacation packages with private vehicles, verified chauffeurs, and handpicked stays. Stay tuned!
          </motion.p>

          {/* Early Access / Notify Form */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="max-w-md mx-auto w-full pt-2"
          >
            {subscribed ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center gap-2">
                <svg className="w-5 h-5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Thank you! We will notify you when tour packages launch.</span>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="flex flex-col sm:flex-row items-center gap-2 bg-white dark:bg-[#0E1A29] p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <input
                  type="text"
                  required
                  value={notifyInput}
                  onChange={(e) => setNotifyInput(e.target.value)}
                  placeholder="Enter email or phone to get notified"
                  className="w-full px-4 py-2.5 text-xs sm:text-sm bg-transparent text-charcoal dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-orange hover:bg-orangeLight text-white font-bold text-xs uppercase tracking-wider transition-all shrink-0 cursor-pointer"
                >
                  Notify Me
                </button>
              </form>
            )}
          </motion.div>

          {/* Action Links */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4"
          >
            <Link
              to="/fleets"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-orange hover:bg-orangeLight text-white font-bold text-xs sm:text-sm shadow-md shadow-orange/20 transition-all flex items-center justify-center gap-2"
            >
              <span>Book Outstation Cab</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>

            <a
              href={`${LINKS.whatsapp}?text=Hi%20Zenera%20Trips%2C%20I%20have%20an%20inquiry%20regarding%20travel!`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white dark:bg-[#0E1A29] hover:bg-slate-50 dark:hover:bg-[#152436] text-charcoal dark:text-white border border-slate-200 dark:border-slate-800 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              <span>Inquire on WhatsApp</span>
            </a>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
