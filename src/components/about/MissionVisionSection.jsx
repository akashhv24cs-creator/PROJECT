import { motion } from "framer-motion";
import { Target, Eye } from "lucide-react";

const CARDS = [
  {
    id: "mission",
    label: "Our Mission",
    heading: "Making Every Journey Effortless.",
    paragraphs: [
      "Our mission is to simplify road travel through technology, convenience, and reliable transportation solutions.",
      "We aim to make vehicle booking accessible to everyone by providing flexible travel options, transparent pricing, and a seamless experience from booking to destination.",
    ],
    Icon: Target,
    cardBg:
      "bg-[#FFF6EE] dark:bg-[#1D140E] border-[#FFE0C4] dark:border-[#FF6A00]/25",
    iconWrap:
      "bg-[#FFE4CC] dark:bg-[#FF6A00]/20 text-[#FF6A00] dark:text-[#FF7A1A]",
  },
  {
    id: "vision",
    label: "Our Vision",
    heading: "Building the Future of Road Travel.",
    paragraphs: [
      "We envision a future where planning a journey is as simple as a few clicks.",
      "Zenera Trips aims to become a trusted travel platform that connects people with the right vehicles and creates better travel experiences through innovation, accessibility, and customer-first services.",
    ],
    Icon: Eye,
    cardBg:
      "bg-[#EDF6FF] dark:bg-[#0D1E38] border-[#CFE2FF] dark:border-blue-400/25",
    iconWrap:
      "bg-[#D8E8FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-400",
  },
];

/**
 * Equal-height side-by-side Mission & Vision cards.
 */
export default function MissionVisionSection() {
  return (
    <section
      aria-label="Our Mission and Vision"
      className="relative bg-[#F8FAFC] dark:bg-[#0A192F] py-[48px] sm:py-[60px] lg:py-[76px] transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          {CARDS.map((card, idx) => {
            const Icon = card.Icon;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.1, ease: "easeOut" }}
                className={`h-full flex flex-col justify-between rounded-[22px] border p-6 sm:p-8 lg:p-9 shadow-sm hover:shadow-md transition-all duration-300 ${card.cardBg}`}
              >
                <div className="space-y-5">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${card.iconWrap}`}
                    >
                      <Icon className="w-7 h-7" strokeWidth={2} />
                    </div>
                    <div>
                      <span className="block text-[12px] sm:text-[13px] font-medium text-[#647084] dark:text-slate-300 mb-1">
                        {card.label}
                      </span>
                      <h3 className="font-semibold text-[18px] sm:text-[20px] lg:text-[21px] text-[#101D38] dark:text-white leading-snug">
                        {card.heading}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-3 font-normal text-[14.5px] sm:text-[15.5px] text-[#424B5A] dark:text-slate-300 leading-[1.65]">
                    {card.paragraphs.map((text, pIdx) => (
                      <p key={pIdx}>{text}</p>
                    ))}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
