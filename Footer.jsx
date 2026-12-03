import { Link } from "react-router-dom";
import { LINKS } from "./index.js";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      id="about"
      className="bg-[#07111F] dark:bg-[#050D17] text-white border-t border-[#1E2E42]/90 relative z-20 transition-colors duration-200 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-24 sm:pb-20">
        
        {/* Top 4-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          
          {/* SECTION A – BRAND INFORMATION (4 cols on lg) */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl overflow-hidden shadow-sm flex items-center justify-center bg-white/10 border border-white/20 group-hover:border-orange/50 transition-colors">
                <img
                  src="/favicon.svg"
                  alt="Zenera Trips Logo"
                  className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform duration-200"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-heading font-extrabold text-lg sm:text-xl text-white tracking-tight leading-none group-hover:text-orange transition-colors">
                  Zenera Trips
                </span>
                <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase leading-tight mt-0.5">
                  Outstation & Holiday Getaways
                </span>
              </div>
            </Link>

            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-sm">
              Next-generation travel-tech platform providing reliable outstation cabs, tempo travellers, and curated holiday tour packages. Clean commercial vehicles, verified chauffeurs, transparent per-km billing, and dependable on-time service across Karnataka and South India.
            </p>

            {/* Verified Trust Indicators */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                
                {/* 24/7 Roadside Assistance */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[11px] font-medium">24/7 Roadside Assistance</span>
                </div>

                {/* 100% Verified Drivers */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
                  <svg className="w-3.5 h-3.5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span className="text-[11px] font-medium">100% Verified Drivers</span>
                </div>

                {/* Transparent Per-Km Billing */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
                  <svg className="w-3.5 h-3.5 text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span className="text-[11px] font-medium">Transparent Per-Km Billing</span>
                </div>

              </div>
            </div>
          </div>

          {/* SECTION B – QUICK NAVIGATION (2 cols on lg) */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-200">
              Quick Links
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <Link to="/" className="hover:text-orange transition-colors inline-block py-0.5">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-orange transition-colors inline-block py-0.5">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/fleets" className="hover:text-orange transition-colors inline-block py-0.5">
                  Our Services
                </Link>
              </li>
              <li>
                <Link to="/fleets" className="hover:text-orange transition-colors inline-block py-0.5">
                  Fleet & Vehicles
                </Link>
              </li>
              <li>
                <Link to="/destinations" className="hover:text-orange transition-colors inline-block py-0.5">
                  Destinations
                </Link>
              </li>
              <li>
                <Link to="/packages" className="hover:text-orange transition-colors inline-block py-0.5">
                  Tour Packages
                </Link>
              </li>
              <li>
                <Link to="/bookings" className="hover:text-orange transition-colors inline-block py-0.5">
                  My Bookings
                </Link>
              </li>
              <li>
                <a href={LINKS.phone} className="hover:text-orange transition-colors inline-block py-0.5">
                  Contact Support
                </a>
              </li>
            </ul>
          </div>

          {/* SECTION C – OUR SERVICES (3 cols on lg) */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-200">
              Our Services
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <Link to="/fleets" className="hover:text-orange transition-colors inline-block py-0.5">
                  Outstation Cab Booking
                </Link>
              </li>
              <li>
                <Link to="/fleets" className="hover:text-orange transition-colors inline-block py-0.5">
                  Tempo Traveller Booking (12–17 Seats)
                </Link>
              </li>
              <li>
                <Link to="/packages" className="hover:text-orange transition-colors inline-block py-0.5">
                  Curated Tour Packages
                </Link>
              </li>
              <li>
                <Link to="/fleets" className="hover:text-orange transition-colors inline-block py-0.5">
                  Custom Round-Trip Itineraries
                </Link>
              </li>
              <li>
                <Link to="/fleets" className="hover:text-orange transition-colors inline-block py-0.5">
                  Pilgrimage & Weekend Getaways
                </Link>
              </li>
            </ul>
          </div>

          {/* SECTION D – CONTACT & SUPPORT (3 cols on lg) */}
          <div id="contact" className="lg:col-span-3 space-y-4 scroll-mt-24">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-200">
              Contact & Support
            </h4>
            
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-400">
              
              {/* Phone Support Link */}
              <a
                href="tel:9353739983"
                className="group flex items-start gap-2.5 p-2 rounded-xl bg-white/5 border border-white/10 hover:border-orange/50 hover:bg-white/10 transition-all text-slate-300 hover:text-white"
              >
                <div className="w-7 h-7 rounded-lg bg-orange/15 text-orange flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Direct Phone Helpline</div>
                  <div className="font-bold text-white group-hover:text-orange transition-colors">
                    +91 93537 39983
                  </div>
                </div>
              </a>

              {/* WhatsApp Support Link */}
              <a
                href={LINKS.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-2.5 p-2 rounded-xl bg-white/5 border border-white/10 hover:border-emerald-500/50 hover:bg-white/10 transition-all text-slate-300 hover:text-white"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">WhatsApp Assistance</div>
                  <div className="font-bold text-white group-hover:text-emerald-400 transition-colors">
                    Chat on WhatsApp
                  </div>
                </div>
              </a>

              {/* Location & Support Schedule */}
              <div className="pt-1 space-y-1.5 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>Bangalore, Karnataka, India</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>24/7 Operations for Active Trips</span>
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* SECTION 3: LEGAL INFORMATION ROW */}
        <div className="pt-8 mt-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="font-semibold text-slate-300 uppercase tracking-wider text-[11px]">
              Legal & Policies:
            </span>
            <Link to="/terms" className="hover:text-orange transition-colors">
              Terms & Conditions
            </Link>
            <Link to="/privacy" className="hover:text-orange transition-colors">
              Privacy Policy
            </Link>
            <Link to="/refund-policy" className="hover:text-orange transition-colors">
              Refund Policy
            </Link>
            <Link to="/cancellation-policy" className="hover:text-orange transition-colors">
              Cancellation Policy
            </Link>
          </div>

          <div className="flex items-center gap-2 text-slate-400 text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Official Government Registered Commercial Fleet</span>
          </div>
        </div>

        {/* SECTION 4: BOTTOM COPYRIGHT SECTION */}
        <div className="pt-6 mt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p className="text-center sm:text-left">
            © {currentYear} Zenera Trips. All rights reserved.
          </p>
          <div className="flex items-center gap-3 text-slate-400 text-center sm:text-right">
            <span>Built for modern travelers</span>
            <span>·</span>
            <span>Bangalore, Karnataka, India</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
