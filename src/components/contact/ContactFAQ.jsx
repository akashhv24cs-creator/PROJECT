import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "How can I book a vehicle with Zenera Trips?",
    a: "You can browse our vehicles on the Fleet page or plan directly through the Trip Builder. Zenera Trips books entire vehicles (not per seat) — enter your pickup location, destination, and travel details, verify your phone number, and complete payment to confirm your booking.",
  },
  {
    q: "Can I choose my own pickup and destination?",
    a: "Yes. When planning your journey, you can enter your exact pickup location address, select your destination, and include custom stops along your route.",
  },
  {
    q: "How can I modify my booking?",
    a: "You can modify booking details such as pickup location, time, or route up to 12 hours before your scheduled pickup time through the platform or by contacting our support team. Within 12 hours of pickup, booking details are locked and changes require cancellation and rebooking.",
  },
  {
    q: "How can I cancel my trip?",
    a: "You can request a cancellation from your My Bookings page or review our Cancellation & Refund Policy for full terms. Additionally, if an assigned driver is more than 30 minutes late for pickup, you may cancel without penalty for a full refund.",
  },
  {
    q: "How can I get assistance with an existing booking?",
    a: "Our 24/7 customer support team is available by phone at +91 93537 39983, by email at support@zeneratrips.com, via WhatsApp, or through the Contact Us form above — include your booking ID for faster assistance.",
  },
];

/**
 * Accordion FAQ section aligned with existing Zenera Trips policies.
 */
export default function ContactFAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section
      aria-labelledby="contact-faq-heading"
      className="bg-theme-bg py-12 sm:py-16 lg:py-20 border-t border-theme-border transition-colors duration-200"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10 space-y-2.5">
          <span className="inline-block text-xs sm:text-[13px] font-bold tracking-wider uppercase text-orange">
            Frequently Asked Questions
          </span>
          <h2
            id="contact-faq-heading"
            className="font-heading font-bold text-[26px] sm:text-[32px] text-theme-text-primary tracking-tight"
          >
            Quick Answers Before You Reach Out
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-[16px] bg-theme-card border border-theme-border-card overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
                >
                  <span className="font-heading font-semibold text-[15px] sm:text-[16px] text-theme-text-primary">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-theme-text-muted shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-orange" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 sm:px-6 pb-5 pt-0 text-[14.5px] text-theme-text-secondary leading-[1.65] border-t border-theme-border-subtle">
                    <p className="pt-3.5">{item.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
