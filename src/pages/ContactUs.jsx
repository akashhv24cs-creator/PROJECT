import { MotionConfig } from "framer-motion";
import Navbar from "../../Navbar.jsx";
import Footer from "../../Footer.jsx";
import { usePageSEO } from "../hooks/usePageSEO";
import ContactHero from "../components/contact/ContactHero.jsx";
import ContactFormCard from "../components/contact/ContactFormCard.jsx";
import ContactInfoCards from "../components/contact/ContactInfoCards.jsx";
import ContactFAQ from "../components/contact/ContactFAQ.jsx";

/**
 * Zenera Trips — Dedicated Contact Us Page
 * Uses the standard Zenera Trips theme tokens, Inter typography, and Orange (#FF6A00) brand palette.
 */
export default function ContactUs() {
  usePageSEO({
    canonical: "https://zeneraindia.com/contact",
    title: "Contact Us — We're Here to Help | Zenera Trips",
    description:
      "Get in touch with Zenera Trips for booking assistance, trip queries, fleet enquiries, or customer support.",
    robots: "index, follow",
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-theme-bg text-theme-text-primary font-sans flex flex-col transition-colors duration-200 overflow-x-clip">
        <Navbar />

        <main className="flex-1">
          <ContactHero />
          <ContactFormCard />
          <ContactInfoCards />
          <ContactFAQ />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
