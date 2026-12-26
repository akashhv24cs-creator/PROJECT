import { MotionConfig } from "framer-motion";
import Navbar from "../../Navbar.jsx";
import Footer from "../../Footer.jsx";
import { usePageSEO } from "../hooks/usePageSEO";
import AboutHero from "../components/about/AboutHero.jsx";
import WhoWeAreSection from "../components/about/WhoWeAreSection.jsx";
import MissionVisionSection from "../components/about/MissionVisionSection.jsx";
import DifferentiatorsSection from "../components/about/DifferentiatorsSection.jsx";
import CoreValuesSection from "../components/about/CoreValuesSection.jsx";
import OurPromiseSection from "../components/about/OurPromiseSection.jsx";
import ClosingSection from "../components/about/ClosingSection.jsx";

/**
 * Zenera Trips — About Us Page
 * Uses Poppins typography and the unified Zenera color & spacing system.
 */
export default function AboutUs() {
  usePageSEO({
    canonical: "https://zeneraindia.com/about",
    title: "About Us — Every Journey Deserves a Better Beginning | Zenera Trips",
    description:
      "Learn about Zenera Trips — a travel and mobility platform making road travel simpler, smarter, and more comfortable with transparent pricing and curated fleets.",
    robots: "index, follow",
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#071629] text-[#424B5A] dark:text-slate-200 font-['Poppins','Inter',sans-serif] flex flex-col transition-colors duration-200 overflow-x-clip">
        <Navbar />

        <main className="flex-1">
          <AboutHero />
          <WhoWeAreSection />
          <MissionVisionSection />
          <DifferentiatorsSection />
          <CoreValuesSection />
          <OurPromiseSection />
          <ClosingSection />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
