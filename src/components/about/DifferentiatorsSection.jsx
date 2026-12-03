import { motion } from "framer-motion";
import {
  Car,
  MapPin,
  Coins,
  CalendarCheck,
  Headphones,
  Armchair,
} from "lucide-react";

const FEATURES = [
  {
    id: "freedom",
    number: "01",
    title: "Freedom to Choose",
    description:
      "Choose from multiple fleet options based on your travel requirements, group size, and comfort preferences.",
    Icon: Car,
  },
  {
    id: "destination",
    number: "02",
    title: "Your Journey, Your Destination",
    description:
      "Pick your own pickup and destination points and plan journeys that fit your needs.",
    Icon: MapPin,
  },
  {
    id: "pricing",
    number: "03",
    title: "Transparent Pricing",
    description:
      "Know what you're paying for with clear pricing and a straightforward booking experience.",
    Icon: Coins,
  },
  {
    id: "booking",
    number: "04",
    title: "Seamless Booking Experience",
    description:
      "From selecting your vehicle to confirming your trip, enjoy a simple and convenient process.",
    Icon: CalendarCheck,
  },
  {
    id: "assistance",
    number: "05",
    title: "Dedicated Travel Assistance",
    description:
      "Our customer support team is here to assist you whenever you need help with your journey.",
    Icon: Headphones,
  },
  {
    id: "comfort",
    number: "06",
    title: "Travel Made Comfortable",
    description:
      "Whether it's a short ride or a long-distance trip, we help you find a suitable vehicle.",
    Icon: Armchair,
  },
];

/**
 * Editorial 3x2 "What Makes Zenera Different?" grid.
 * Clean white cards with 1px #E8ECF2 borders, consistent Lucide line icons,
 * and subtle #FFC928 hover accents.
 */
export default function DifferentiatorsSection() {
  return (
    <section
      aria-labelledby="differentiators-heading"
      className="bg-[#FFFFFF] dark:bg-[#071629] py-[48px] sm:py-[60px] lg:py-[76px] transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="text-center max-w-2xl mx-auto mb-12 sm:mb-14 space-y-3"
        >
          <span className="inline-block text-[12px] sm:text-[13px] font-semibold tracking-[0.14em] uppercase text-[#596579] dark:text-slate-400">
            What Makes Zenera Different?
          </span>

          <h2
            id="differentiators-heading"
            className="font-bold text-[26px] sm:text-[32px] lg:text-[36px] text-[#101D38] dark:text-white leading-[1.2] tracking-tight"
          >
            More Than Just a Booking Platform.
          </h2>

          <div className="flex justify-center pt-1">
            <span
              aria-hidden="true"
              className="block w-12 h-[3px] rounded-full bg-[#FFC928]"
            />
          </div>
        </motion.div>

        {/* 3-Column Editorial Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.Icon;
            return (
              <motion.article
                key={feature.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.4,
                  delay: (idx % 3) * 0.06,
                  ease: "easeOut",
                }}
                className="group h-full flex flex-col justify-between rounded-[16px] bg-[#FFFFFF] dark:bg-[#0E1A29] border border-[#E8ECF2] dark:border-slate-800 p-6 sm:p-7 hover:border-[#FFC928] dark:hover:border-[#FFC928] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-8px_rgba(16,29,56,0.08)] transition-all duration-200"
              >
                <div className="space-y-4">
                  {/* Top Row: Clean Line Icon + Subtle Index */}
                  <div className="flex items-center justify-between">
                    <div className="relative inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-[#E8ECF2] dark:border-slate-700/80 bg-[#F8FAFC] dark:bg-slate-800/60 text-[#101D38] dark:text-white group-hover:border-[#FFC928]/60 group-hover:bg-[#FFC928]/10 transition-colors duration-200">
                      <Icon
                        className="w-[22px] h-[22px] transition-transform duration-200 group-hover:scale-105 group-hover:text-[#101D38] dark:group-hover:text-[#FFC928]"
                        strokeWidth={1.75}
                      />
                    </div>

                    <span className="text-[12px] font-semibold tracking-wider text-[#94A3B8] dark:text-slate-500 group-hover:text-[#FFC928] transition-colors duration-200">
                      {feature.number}
                    </span>
                  </div>

                  {/* Feature Heading & Description */}
                  <div className="space-y-2 pt-1">
                    <h3 className="font-semibold text-[18px] sm:text-[19px] text-[#101D38] dark:text-white leading-snug">
                      {feature.title}
                    </h3>
                    <p className="font-normal text-[14px] sm:text-[15px] text-[#596579] dark:text-slate-300 leading-[1.6]">
                      {feature.description}
                    </p>
                  </div>
                </div>

                {/* Subtle Bottom Accent Bar */}
                <div className="pt-5 mt-5 border-t border-[#F1F5F9] dark:border-slate-800/80">
                  <span
                    aria-hidden="true"
                    className="block h-[2px] w-6 rounded-full bg-[#E8ECF2] dark:bg-slate-700 group-hover:w-12 group-hover:bg-[#FFC928] transition-all duration-200"
                  />
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
