import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Phone, Mail, Headphones, ArrowRight } from "lucide-react";
import { LINKS } from "../../../index.js";

const SUPPORT_EMAIL = "support@zeneratrips.com";
const DISPLAY_PHONE = "+91 93537 39983";

/**
 * Three clean contact information cards using actual configured project channels.
 */
export default function ContactInfoCards() {
  return (
    <section
      aria-label="Contact Information"
      className="bg-theme-surface py-12 sm:py-16 border-t border-theme-border transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* CARD 1: Call Us */}
          <motion.article
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col justify-between rounded-[18px] bg-theme-card border border-theme-border-card p-6 sm:p-7 hover:border-orange/50 shadow-theme-sm transition-colors duration-200"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-orange/10 text-orange flex items-center justify-center border border-orange/20">
                <Phone className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <h3 className="font-heading font-bold text-[18px] text-theme-text-primary">
                Call Us
              </h3>
              <p className="text-[14.5px] text-theme-text-secondary leading-[1.6]">
                Need immediate assistance? Speak with our support team.
              </p>
            </div>
            <div className="pt-5 mt-5 border-t border-theme-border-subtle">
              <a
                href={LINKS.phone}
                className="inline-flex items-center gap-2 font-bold text-[15px] text-orange hover:text-[#E65F00] transition-colors"
              >
                <span>{DISPLAY_PHONE}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </motion.article>

          {/* CARD 2: Email Us */}
          <motion.article
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, delay: 0.06, ease: "easeOut" }}
            className="flex flex-col justify-between rounded-[18px] bg-theme-card border border-theme-border-card p-6 sm:p-7 hover:border-orange/50 shadow-theme-sm transition-colors duration-200"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-orange/10 text-orange flex items-center justify-center border border-orange/20">
                <Mail className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <h3 className="font-heading font-bold text-[18px] text-theme-text-primary">
                Email Us
              </h3>
              <p className="text-[14.5px] text-theme-text-secondary leading-[1.6]">
                Send us your questions and enquiries.
              </p>
            </div>
            <div className="pt-5 mt-5 border-t border-theme-border-subtle">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-2 font-bold text-[15px] text-orange hover:text-[#E65F00] transition-colors break-all"
              >
                <span>{SUPPORT_EMAIL}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </motion.article>

          {/* CARD 3: Travel Assistance */}
          <motion.article
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, delay: 0.12, ease: "easeOut" }}
            className="flex flex-col justify-between rounded-[18px] bg-theme-card border border-theme-border-card p-6 sm:p-7 hover:border-orange/50 shadow-theme-sm transition-colors duration-200"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-orange/10 text-orange flex items-center justify-center border border-orange/20">
                <Headphones className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <h3 className="font-heading font-bold text-[18px] text-theme-text-primary">
                Travel Assistance
              </h3>
              <p className="text-[14.5px] text-theme-text-secondary leading-[1.6]">
                Need help with an upcoming journey? We&apos;re here to assist.
              </p>
            </div>
            <div className="pt-5 mt-5 border-t border-theme-border-subtle flex flex-wrap items-center gap-4">
              <a
                href={LINKS.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-[14.5px] text-orange hover:text-[#E65F00] transition-colors"
              >
                <span>Chat on WhatsApp</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                to="/bookings"
                className="text-[13.5px] font-semibold text-theme-text-muted hover:text-theme-text-primary underline underline-offset-4"
              >
                My Bookings
              </Link>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
