import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const headingFade = {
  hidden: { opacity: 0, y: 25 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
};

const subtitleFade = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] },
  },
};

const ctaFade = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: 0.22, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function HomeCTA() {
  const scrollToBooking = () => {
    const el = document.getElementById("book-trip");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="py-20 sm:py-24 bg-[#0B1522] dark:bg-[#050D17] text-white relative border-y border-[#1E2E42] transition-colors duration-200">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="max-w-2xl mx-auto space-y-5">
          <motion.h2
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={headingFade}
            className="font-heading font-bold text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight leading-tight"
          >
            Where will you go next?
          </motion.h2>

          <motion.p
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={subtitleFade}
            className="text-sm sm:text-base text-slate-300 max-w-lg mx-auto font-normal leading-relaxed"
          >
            Discover breathtaking getaways and plan your next chauffeur-driven journey with Zenera Trips.
          </motion.p>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={ctaFade}
            className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-3"
          >
            {/* Primary CTA */}
            <Link
              to="/destinations"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-orange hover:bg-orangeLight active:scale-[0.99] text-white font-semibold text-sm shadow-md shadow-orange/20 transition-all duration-150 cursor-pointer group"
            >
              <span>Explore Destinations</span>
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

            {/* Secondary CTA */}
            <button
              type="button"
              onClick={scrollToBooking}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.99] border border-white/20 text-white font-medium text-sm backdrop-blur-sm transition-all duration-150 cursor-pointer"
            >
              <span>Plan Your Trip</span>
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
    </section>
  );
}
