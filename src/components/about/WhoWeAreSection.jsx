import { motion } from "framer-motion";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: "easeOut" },
  },
};

/**
 * Two-column "Who We Are" section introducing Zenera Trips with a highlighted
 * brand statement and an organic-framed scenic mountain travel photograph.
 */
export default function WhoWeAreSection() {
  return (
    <section
      aria-labelledby="who-we-are-heading"
      className="bg-[#FFFFFF] dark:bg-[#071629] py-[48px] sm:py-[60px] lg:py-[76px] transition-colors duration-200 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* LEFT COLUMN: Copy & Highlighted Statement */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="lg:col-span-6 space-y-5 sm:space-y-6"
          >
            <span className="inline-flex items-center px-4 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium text-[#FF6A00] bg-[#FFF5EB] dark:bg-[#FF6A00]/15 border border-[#FFE0C2] dark:border-[#FF6A00]/30">
              Who We Are
            </span>

            <h2
              id="who-we-are-heading"
              className="font-bold text-[26px] sm:text-[32px] lg:text-[36px] text-[#101D38] dark:text-white leading-[1.2] tracking-tight"
            >
              Redefining the Way{" "}
              <span className="text-[#FF6A00]">You Travel.</span>
            </h2>

            <div className="space-y-4 font-normal text-[14.5px] sm:text-[15.5px] lg:text-[16px] text-[#424B5A] dark:text-slate-300 leading-[1.65]">
              <p>
                Zenera Trips is a travel and mobility platform designed to make
                road travel simpler, smarter, and more accessible.
              </p>
              <p>
                Whether you&apos;re planning a family vacation, a weekend
                getaway, a business trip, or a long-distance journey, we help
                you find the right vehicle for your travel needs.
              </p>
            </div>

            {/* Highlighted Statement */}
            <div className="bg-[#FFF5EB] dark:bg-[#FF6A00]/10 border-l-4 border-[#FF6A00] rounded-r-[18px] px-5 py-4 shadow-sm">
              <p className="text-[14.5px] sm:text-[15.5px] font-semibold text-[#101D38] dark:text-orange-100 leading-[1.5]">
                We aren&apos;t just making vehicle bookings easier.
                <br className="hidden sm:inline" /> We&apos;re making every
                journey better.
              </p>
            </div>
          </motion.div>

          {/* RIGHT COLUMN: Organic-framed Scenic Mountain Photo */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="lg:col-span-6 relative flex justify-center lg:justify-end"
          >
            <div className="relative w-full max-w-lg lg:max-w-none">
              <div
                aria-hidden="true"
                className="absolute -inset-2 sm:-inset-3 bg-[#FF6A00]/85 rounded-[28px] -rotate-2 transition-transform duration-500"
              />

              <svg
                aria-hidden="true"
                viewBox="0 0 36 36"
                fill="none"
                className="hidden sm:block absolute -top-7 -right-6 w-8 h-8 text-[#FF6A00]"
              >
                <path
                  d="M6 26L14 14M16 30L28 24M2 14L4 4"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>

              <div className="relative overflow-hidden rounded-[22px] shadow-lg bg-slate-100 dark:bg-slate-800 border-4 border-[#FFFFFF] dark:border-[#101D38] group">
                <img
                  src="/about/who-we-are-mountain.jpg"
                  alt="Travelers enjoying a scenic mountain overlook"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-[260px] sm:h-[330px] lg:h-[360px] object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
                />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
