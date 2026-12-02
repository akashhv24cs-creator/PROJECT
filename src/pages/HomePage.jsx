import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import Navbar from "../../Navbar";
import Hero from "../../Hero";
import Destinations from "../components/home/Destinations.jsx";
import WhyZenera from "../../WhyZenera";
import Testimonials from "../../Testimonials";
import HomeCTA from "../components/home/HomeCTA.jsx";
import CityTripNavigation from "../components/home/CityTripNavigation.jsx";
import Footer from "../../Footer";
import { usePageSEO } from "../hooks/usePageSEO";

export default function HomePage({ hideNavbar = false }) {
  const { hash } = useLocation();

  usePageSEO({
    title: "Zenera Trips - Discover Destinations and Book Outstation trips",
    description:
      "Explore top travel destinations, hill stations, beaches, pilgrimage sites and plan comfortable outstation cab journeys with verified drivers.",
    robots: "index, follow",
    canonical: "https://zenera-trips.web.app/home",
  });

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "smooth" }), 50);
      }
    }
  }, [hash]);

  return (
    <div
      id="zenera-home-content"
      className="min-h-screen selection:bg-orange selection:text-white bg-[#FFFBF7] dark:bg-[#07111F] text-charcoal dark:text-white flex flex-col justify-between transition-colors duration-200"
    >
      {!hideNavbar && <Navbar />}
      <main className="flex-1">
        <Hero />
        <Destinations />
        <WhyZenera />
        <Testimonials />
        <HomeCTA />
        <CityTripNavigation />
      </main>
      <Footer />
    </div>
  );
}
