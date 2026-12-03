import { motion } from "framer-motion";
import {
  Users,
  ShieldCheck,
  Lightbulb,
  Handshake,
  CheckCircle2,
} from "lucide-react";

const VALUES = [
  {
    id: "customer-first",
    title: "Customer First",
    Icon: Users,
  },
  {
    id: "transparency",
    title: "Transparency",
    Icon: ShieldCheck,
  },
  {
    id: "innovation",
    title: "Innovation",
    Icon: Lightbulb,
  },
  {
    id: "reliability",
    title: "Reliability",
    Icon: Handshake,
  },
  {
    id: "convenience",
    title: "Convenience",
    Icon: CheckCircle2,
  },
];

/**
 * Minimal, unified horizontal Core Values strip.
 * Clean line icons in Dark Navy with subtle #FFC928 highlights and dividers.
 */
export default function CoreValuesSection() {
  return (
    <section
      aria-labelledby="core-values-heading"
      className="bg-[#FFFFFF] dark:bg-[#071629] py-[44px] sm:py-[56px] lg:py-[68px] transition-colors duration-200"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="text-center mb-10 sm:mb-12 space-y-2.5"
        >
          <span className="inline-block text-[12px] sm:text-[13px] font-semibold tracking-[0.16em] uppercase text-[#596579] dark:text-slate-400">
            OUR CORE VALUES
          </span>

          <h2
            id="core-values-heading"
            className="font-bold text-[26px] sm:text-[32px] lg:text-[36px] text-[#101D38] dark:text-white leading-[1.2] tracking-tight"
          >
            The Values That Drive Us.
          </h2>

          <div className="flex justify-center pt-1">
            <span
              aria-hidden="true"
              className="block w-12 h-[3px] rounded-full bg-[#FFC928]"
            />
          </div>
        </motion.div>

        {/* Unified 5-Value Strip */}
        <div className="border-y border-[#E8ECF2] dark:border-slate-800 py-7 sm:py-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-8 gap-x-4 lg:gap-0 lg:divide-x lg:divide-[#E8ECF2] dark:lg:divide-slate-800">
            {VALUES.map((val, idx) => {
              const Icon = val.Icon;
              return (
                <motion.div
                  key={val.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.35,
                    delay: idx * 0.05,
                    ease: "easeOut",
                  }}
                  className={`group flex flex-col items-center text-center px-3 sm:px-5 ${
                    idx === VALUES.length - 1 ? "col-span-2 sm:col-span-1" : ""
                  }`}
                >
                  <div className="relative inline-flex items-center justify-center mb-3">
                    <Icon
                      className="w-6 h-6 text-[#101D38] dark:text-white transition-transform duration-200 group-hover:-translate-y-0.5"
                      strokeWidth={1.75}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#FFC928] opacity-85 group-hover:scale-125 transition-transform duration-200"
                    />
                  </div>

                  <span className="font-semibold text-[15px] sm:text-[16px] text-[#101D38] dark:text-slate-100">
                    {val.title}
                  </span>

                  <span
                    aria-hidden="true"
                    className="mt-2 block h-[2px] w-6 rounded-full bg-[#FFC928] scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center"
                  />
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
