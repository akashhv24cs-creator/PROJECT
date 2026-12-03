import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

/**
 * Full-width Hero Section for the About Us page.
 * Deep Navy (#071629) gradient overlay on the left for crisp readability,
 * White heading & copy, Zenera Orange (#FF6A00 / #FF7A1A) highlights and primary CTA.
 */
export default function AboutHero() {
  return (
    <section
      aria-label="About Zenera Trips Hero"
      className="relative w-full overflow-hidden bg-[#071629] pt-20 sm:pt-24"
    >
      <div className="relative min-h-[460px] sm:min-h-[520px] lg:min-h-[580px] flex items-center">
        <img
          src="/hero-scenic-road.jpg"
          alt="Premium SUV driving along a curved mountain road at sunset"
          className="absolute inset-0 w-full h-full object-cover object-center lg:object-[75%_center] select-none"
          loading="eager"
          decoding="async"
        />

        {/* Left-to-right Deep Navy gradient overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071629]/95 via-[#071629]/75 to-[#071629]/15 sm:from-[#071629]/92 sm:via-[#071629]/68 sm:to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#071629]/80 via-transparent to-transparent sm:hidden"
        />

        {/* Hero Content */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="max-w-xl lg:max-w-2xl space-y-5 sm:space-y-6"
          >
            {/* Small Label */}
            <span className="inline-flex items-center px-4 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium tracking-wide text-[#FFFFFF] bg-white/10 border border-white/25 backdrop-blur-sm">
              About Us
            </span>

            {/* Main Hero Heading */}
            <h1 className="font-extrabold text-[34px] sm:text-[44px] lg:text-[52px] text-[#FFFFFF] leading-[1.1] tracking-tight">
              Every Journey Deserves
              <br />
              a{" "}
              <span className="relative inline-block text-[#FF7A1A]">
                Better Beginning.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 260 14"
                  fill="none"
                  className="hidden sm:block absolute -bottom-2 left-0 w-full h-3 text-[#FF6A00]/90"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 10C65 2 180 2 258 8"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            {/* Description */}
            <p className="font-normal text-[14.5px] sm:text-[15.5px] lg:text-[16px] text-[#FFFFFF]/90 leading-[1.65] max-w-lg">
              At Zenera Trips, we believe travelling should be more than just
              reaching a destination. It should be comfortable, convenient, and
              memorable.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 sm:gap-4 pt-2">
              <Link
                to="/fleets"
                className="group inline-flex items-center justify-center gap-2.5 pl-[24px] pr-[18px] py-[11px] rounded-[30px] bg-[#FF6A00] hover:bg-[#E65F00] text-[#FFFFFF] font-semibold text-[14.5px] sm:text-[15px] shadow-lg shadow-[#FF6A00]/25 hover:shadow-xl hover:shadow-[#FF6A00]/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071629]"
              >
                <span>Explore Our Fleets</span>
                <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>

              <Link
                to="/book"
                className="inline-flex items-center justify-center px-[25px] py-[12px] rounded-[30px] border border-white/80 bg-transparent hover:bg-[#FFFFFF] hover:text-[#101D38] text-[#FFFFFF] font-semibold text-[14.5px] sm:text-[15px] backdrop-blur-sm hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Book a Trip
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
