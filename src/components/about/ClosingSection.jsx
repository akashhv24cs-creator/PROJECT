import { motion } from "framer-motion";

/**
 * Clean Brand Closing Section above the Footer.
 */
export default function ClosingSection() {
  return (
    <section
      aria-label="Zenera Trips Closing Statement"
      className="bg-[#FFFFFF] dark:bg-[#071629] py-[48px] sm:py-[60px] lg:py-[72px] transition-colors duration-200"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="text-center space-y-3"
        >
          <div className="flex items-center justify-center gap-4 sm:gap-6">
            <span
              aria-hidden="true"
              className="hidden sm:block h-[2px] w-16 md:w-28 bg-gradient-to-r from-transparent to-[#FF6A00]"
            />
            <h2 className="font-bold text-[24px] sm:text-[30px] lg:text-[34px] text-[#101D38] dark:text-white leading-[1.2] tracking-tight">
              Zenera Trips &ndash;{" "}
              <span className="text-[#FF6A00]">
                Travel Your Way.
              </span>
            </h2>
            <span
              aria-hidden="true"
              className="hidden sm:block h-[2px] w-16 md:w-28 bg-gradient-to-l from-transparent to-[#FF6A00]"
            />
          </div>

          <p className="font-normal text-[14.5px] sm:text-[16px] italic text-[#647084] dark:text-slate-300 leading-[1.65]">
            We don&apos;t just help you get there. We make getting there better.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
