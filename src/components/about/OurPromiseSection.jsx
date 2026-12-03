import { motion } from "framer-motion";

/**
 * Full-width "Our Promise" banner with sunset mountain highway photography,
 * Deep Navy (#071629) left gradient overlay, and subtle oversized Zenera 'Z' watermark.
 */
export default function OurPromiseSection() {
  return (
    <section
      aria-labelledby="our-promise-heading"
      className="bg-[#FFFFFF] dark:bg-[#071629] py-[40px] sm:py-[52px] lg:py-[64px] transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="relative overflow-hidden rounded-[24px] bg-[#071629] shadow-lg min-h-[360px] sm:min-h-[400px] lg:min-h-[420px] flex items-center"
        >
          <img
            src="/about/our-promise-highway.jpg"
            alt="Zenera Trips tourist van driving along a scenic sunset mountain highway"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-right select-none"
          />

          {/* Left-side Deep Navy Gradient Overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#071629]/95 via-[#071629]/80 to-[#071629]/15 sm:from-[#071629]/94 sm:via-[#071629]/76 sm:to-transparent"
          />

          {/* Subtle Oversized Zenera 'Z' Watermark */}
          <div
            aria-hidden="true"
            className="hidden md:flex absolute inset-y-0 right-[22%] items-center justify-center pointer-events-none select-none"
          >
            <span className="font-extrabold text-[280px] lg:text-[340px] leading-none text-[#FF6A00]/[0.16] tracking-tighter">
              Z
            </span>
          </div>

          {/* Content */}
          <div className="relative z-10 w-full px-6 sm:px-10 lg:px-14 py-10 sm:py-14 max-w-2xl space-y-4 sm:space-y-5">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium text-[#FFFFFF] bg-white/10 border border-white/25 backdrop-blur-sm">
              Our Promise
            </span>

            <h2
              id="our-promise-heading"
              className="font-bold text-[26px] sm:text-[32px] lg:text-[36px] text-[#FFFFFF] leading-[1.2] tracking-tight"
            >
              Your Journey{" "}
              <span className="text-[#FF7A1A]">Matters to Us.</span>
            </h2>

            <div className="space-y-3 font-normal text-[14.5px] sm:text-[15.5px] lg:text-[16px] text-[#FFFFFF]/90 leading-[1.65] max-w-xl">
              <p>
                Every trip has a purpose. It could be a family vacation, an
                important business meeting, a reunion with loved ones, or simply
                an escape from everyday life.
              </p>
              <p>
                At Zenera Trips, we understand that every journey matters.
                That&apos;s why we&apos;re committed to making travel planning
                easier, vehicle selection simpler, and your overall booking
                experience better.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
