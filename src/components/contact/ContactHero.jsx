import { motion } from "framer-motion";

/**
 * Clean two-column Hero Section for the Contact Us page.
 */
export default function ContactHero() {
  return (
    <section
      aria-labelledby="contact-hero-heading"
      className="bg-theme-surface pt-28 sm:pt-32 pb-12 sm:pb-16 lg:pb-20 border-b border-theme-border transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT COLUMN: Label, Heading & Description */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="lg:col-span-6 space-y-5"
          >
            <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-bold tracking-wider uppercase text-orange bg-orange/10 border border-orange/25">
              WE&apos;RE HERE TO HELP
            </span>

            <h1
              id="contact-hero-heading"
              className="font-heading font-extrabold text-[32px] sm:text-[42px] lg:text-[48px] text-theme-text-primary leading-[1.12] tracking-tight"
            >
              Let&apos;s Make Your Next{" "}
              <span className="text-orange">Journey Better.</span>
            </h1>

            <p className="text-[15px] sm:text-base text-theme-text-secondary leading-[1.65] max-w-xl">
              Have questions about your booking, need assistance with your trip,
              or simply want to know more about Zenera Trips? We&apos;re here to
              help. Get in touch with our team and we&apos;ll be happy to assist
              you.
            </p>
          </motion.div>

          {/* RIGHT COLUMN: Clean Travel Photograph */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: "easeOut" }}
            className="lg:col-span-6"
          >
            <div className="overflow-hidden rounded-[20px] border border-theme-border shadow-theme-card bg-theme-surface-secondary">
              <img
                src="/nature-road-highway.jpg"
                alt="White SUV travelling along a scenic green mountain highway"
                loading="eager"
                decoding="async"
                className="w-full h-[240px] sm:h-[310px] lg:h-[340px] object-cover object-center"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
