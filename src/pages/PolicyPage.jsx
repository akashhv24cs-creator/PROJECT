import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "../../Navbar.jsx";
import Footer from "../../Footer.jsx";
import { usePageSEO } from "../hooks/usePageSEO";
import { REFUND_POLICY_TABLE } from "../utils/cancellationPolicy";
import { LINKS } from "../../index.js";

export default function PolicyPage({ tab: defaultTab = "terms" }) {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.includes("privacy")) return "privacy";
    if (location.pathname.includes("cancellation") || location.pathname.includes("refund")) return "cancellation";
    return defaultTab;
  });

  useEffect(() => {
    if (location.pathname.includes("privacy")) setActiveTab("privacy");
    else if (location.pathname.includes("cancellation") || location.pathname.includes("refund")) setActiveTab("cancellation");
    else if (location.pathname.includes("terms")) setActiveTab("terms");
  }, [location.pathname]);

  const seoTitle =
    activeTab === "privacy"
      ? "Privacy Policy | Zenera Trips"
      : activeTab === "cancellation"
      ? "Cancellation & Refund Policy | Zenera Trips"
      : "Terms & Conditions & Fare Policy | Zenera Trips";

  usePageSEO({
    title: seoTitle,
    description: "Official travel policies, transparent fare rules, privacy commitments, and cancellation guidelines of Zenera Trips.",
    robots: "index, follow",
  });

  return (
    <div className="min-h-screen bg-[#FFFBF7] dark:bg-[#07111F] text-charcoal dark:text-white font-sans selection:bg-orange selection:text-white flex flex-col justify-between transition-colors duration-200">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 space-y-8">
        
        {/* Header Breadcrumb & Title */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange/10 border border-orange/20 text-orange text-xs font-bold uppercase tracking-wider">
            <span>Official Platform Policies</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-4xl text-charcoal dark:text-white tracking-tight">
            Trust & Transparency at Zenera Trips
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            Clear, honest, and traveler-first policies for outstation journeys, tempo travellers, and holiday packages across South India.
          </p>
        </div>

        {/* Policy Tab Switcher */}
        <div className="flex items-center justify-center gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42] max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab("terms")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "terms"
                ? "bg-white dark:bg-orange text-charcoal dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-charcoal dark:hover:text-white"
            }`}
          >
            Terms & Conditions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("cancellation")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "cancellation"
                ? "bg-white dark:bg-orange text-charcoal dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-charcoal dark:hover:text-white"
            }`}
          >
            Cancellation & Refund
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("privacy")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "privacy"
                ? "bg-white dark:bg-orange text-charcoal dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-charcoal dark:hover:text-white"
            }`}
          >
            Privacy Policy
          </button>
        </div>

        {/* Policy Body Container */}
        <div className="bg-white dark:bg-[#0E1A29] rounded-3xl border border-[#E2E8F0] dark:border-[#1E2E42] shadow-sm p-6 sm:p-10 space-y-8">
          
          {/* TAB 1: TERMS & CONDITIONS */}
          {activeTab === "terms" && (
            <div className="space-y-8 leading-relaxed text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E2E42] pb-4">
                <span className="text-orange font-bold text-xs uppercase tracking-wider">ZENERA TRIPS</span>
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-charcoal dark:text-white mt-1">
                  Terms and Conditions
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Last Updated: September 2026 · Bangalore, India
                </p>
              </div>

              {/* 1. INTRODUCTION */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">1</span>
                  <span>INTRODUCTION</span>
                </h3>
                <p>
                  These Terms and Conditions (&quot;T&amp;C&quot;) govern your use of Zenera Trips&apos; vehicle booking platform (&quot;Platform&quot;). By booking a vehicle through Zenera Trips, you agree to be bound by these terms. Zenera Trips is a vehicle rental service provider that facilitates bookings between customers and drivers.
                </p>
              </section>

              {/* 2. USER ELIGIBILITY & BOOKING REQUIREMENTS */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">2</span>
                  <span>USER ELIGIBILITY &amp; BOOKING REQUIREMENTS</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">2.1 Age &amp; Eligibility:</strong> Bookings must be made by users aged 18 years or older. If accompanied, younger individuals may travel but the booking must be made by an eligible adult.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">2.2 Information Required:</strong> At the time of booking, you must provide:
                  </p>
                  <ul className="list-disc list-inside space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    <li>Full name</li>
                    <li>Valid phone number</li>
                    <li>Pickup location address</li>
                    <li>Emergency contact number</li>
                  </ul>
                  <p>
                    You confirm that all information provided is accurate and complete. Any false information may result in booking cancellation without refund.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">2.3 Verification:</strong> Phone number verification is required to confirm your booking. Government ID is not mandatory for booking but may be requested if required by law or for dispute resolution.
                  </p>
                </div>
              </section>

              {/* 3. VEHICLE BOOKING & MODIFICATIONS */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">3</span>
                  <span>VEHICLE BOOKING &amp; MODIFICATIONS</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">3.1 Booking Structure:</strong> Zenera Trips books entire vehicles, not per-seat. A single booking secures the entire vehicle for your trip. Vehicle capacity limits apply based on vehicle type.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">3.2 Booking Modifications:</strong> You may modify your booking details (pickup location, time, route) up to 12 hours before the scheduled pickup time. All changes must be made through the Platform or by contacting our support team.
                  </p>
                  <p>
                    After the 12-hour window, all booking details are locked and cannot be modified. Any changes attempted after this point require cancellation and rebooking.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">3.3 Non-Transferability:</strong> Bookings are non-transferable. The vehicle is booked for the person(s) listed in the booking and cannot be transferred to another party without explicit written consent from Zenera Trips.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">3.4 Minimum Charges:</strong> Zenera Trips charges minimum kilometers based on vehicle type and trip duration. These minimums are displayed at the time of booking and must be accepted before confirmation.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">3.5 Driver Pickup Time:</strong> If the driver is more than 30 minutes late for pickup, you may cancel your booking without any penalty and receive a full refund.
                  </p>
                </div>
              </section>

              {/* 4. PAYMENT TERMS */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">4</span>
                  <span>PAYMENT TERMS</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">4.1 Payment Timing:</strong> Full payment for your booking is due upfront at the time of booking unless otherwise specified by your payment method.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">4.2 Accepted Payment Methods:</strong> Zenera Trips accepts payments through:
                  </p>
                  <ul className="list-disc list-inside space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    <li>Credit/Debit Cards</li>
                    <li>UPI (Unified Payments Interface)</li>
                    <li>Bank Transfer</li>
                    <li>Other payment methods supported by Cashfree or Razorpay gateways</li>
                  </ul>
                  <p>
                    We process payments through Cashfree and Razorpay payment gateways.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">4.3 Failed Payments:</strong> If your payment fails, you may retry payment as many times as the payment gateway allows. Your booking is confirmed only after successful payment. Zenera Trips is not responsible for transaction failures or delays caused by your bank or payment provider.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">4.4 Commission Structure:</strong> Zenera Trips retains its commission from the booking amount. The remaining amount is paid to the driver as agreed upon.
                  </p>
                </div>
              </section>

              {/* 5. USER CONDUCT & CODE OF CONDUCT */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">5</span>
                  <span>USER CONDUCT &amp; CODE OF CONDUCT</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">5.1 Prohibited Behavior:</strong> During your trip, you agree not to engage in any of the following activities:
                  </p>
                  <ul className="list-disc list-inside space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    <li>Consumption or possession of illegal drugs or substances</li>
                    <li>Smoking or vaping inside the vehicle</li>
                    <li>Consuming alcohol to the point of intoxication or disruptive behavior</li>
                    <li>Violence, threats, or harassment toward the driver or other passengers</li>
                    <li>Any behavior that endangers the safety of others or damages the vehicle</li>
                  </ul>
                  <p>
                    Violation of these rules may result in immediate trip termination without refund, and potential suspension from the platform.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">5.2 Vehicle Damage:</strong> The driver is responsible for managing customer behavior inside the vehicle. Any damage to the vehicle caused by passengers is the responsibility of the driver to manage. The driver may pursue recovery of damages from the passenger as per mutual agreement or legal recourse.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">5.3 Lost or Left-Behind Items:</strong> Zenera Trips is not responsible for any items left behind in the vehicle. However, we can provide you with the driver&apos;s contact number to retrieve lost items directly from the driver.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">5.4 Media &amp; Photography:</strong> Zenera Trips may use photos or videos from your trip for marketing and promotional purposes only with your explicit written consent. You may opt out of this at any time by contacting our support team.
                  </p>
                </div>
              </section>

              {/* 6. DATA PRIVACY & INFORMATION HANDLING */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">6</span>
                  <span>DATA PRIVACY &amp; INFORMATION HANDLING</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">6.1 Data Collection &amp; Retention:</strong> Zenera Trips collects and retains your personal information (name, phone, address, emergency contact) indefinitely for operational, legal, and safety purposes.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">6.2 Data Sharing:</strong> Your information may be shared with:
                  </p>
                  <ul className="list-disc list-inside space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    <li>The assigned driver for trip execution</li>
                    <li>Insurance partners (when applicable)</li>
                    <li>Payment gateways for transaction processing</li>
                  </ul>
                  <p>
                    We will not share your information with third parties without your consent, except where required by law.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">6.3 Data Deletion:</strong> You may request deletion of your personal information from our system by contacting our support team. We will process your request in accordance with applicable laws.
                  </p>
                </div>
              </section>

              {/* 7. LIABILITY & FORCE MAJEURE */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">7</span>
                  <span>LIABILITY &amp; FORCE MAJEURE</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">7.1 Limitation of Liability:</strong> Zenera Trips is a vehicle rental booking platform. Users assume all risks associated with their travel, including accidents, injuries, and property loss. Zenera Trips does not hold legal liability for incidents occurring during the trip.
                  </p>
                  <p>
                    The driver is responsible for vehicle operation and passenger safety during transit. Any disputes regarding accidents or injuries should be directed to the driver or applicable insurance providers.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">7.2 Force Majeure Events:</strong> Zenera Trips may cancel or reschedule trips due to the following unforeseen circumstances beyond our control:
                  </p>
                  <ul className="list-disc list-inside space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    <li>Bad weather conditions</li>
                    <li>Road closures or natural calamities (landslides, flooding, etc.)</li>
                    <li>Driver emergencies or sudden unavailability</li>
                  </ul>
                  <p>
                    <strong className="text-charcoal dark:text-white">7.3 Refunds &amp; Rescheduling (Force Majeure):</strong> If a trip has not started and must be cancelled due to force majeure events listed in Section 7.2, you will receive a full refund of the booking amount.
                  </p>
                  <p>
                    Alternatively, you may reschedule your trip to a date of your choice at no additional charge, subject to vehicle availability.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">7.4 Insurance:</strong> As of now, Zenera Trips does not maintain insurance coverage. Insurance arrangements will be communicated separately if and when implemented in the future.
                  </p>
                </div>
              </section>

              {/* 8. DRIVER MANAGEMENT & ACCOUNTABILITY */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">8</span>
                  <span>DRIVER MANAGEMENT &amp; ACCOUNTABILITY</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">8.1 Driver Standards:</strong> Zenera Trips maintains strict standards for driver conduct. Drivers are required to follow all applicable traffic laws and treat passengers with respect.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">8.2 Driver Removal:</strong> Drivers who violate conduct standards or receive justified complaints from passengers will be immediately removed from the Zenera Trips platform. We have a zero-tolerance policy for driver misconduct.
                  </p>
                </div>
              </section>

              {/* 9. CUSTOMER SUPPORT & DISPUTE RESOLUTION */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">9</span>
                  <span>CUSTOMER SUPPORT &amp; DISPUTE RESOLUTION</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">9.1 Support Channels:</strong> Zenera Trips provides customer support through:
                  </p>
                  <ul className="list-disc list-inside space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                    <li>Phone support: <a href="tel:9353739983" className="text-orange font-bold hover:underline">9353739983</a></li>
                    <li>Email support: <a href="mailto:support@zeneratrips.com" className="text-orange font-bold hover:underline">support@zeneratrips.com</a></li>
                    <li>24/7 hours of operation</li>
                  </ul>
                  <p>
                    Our support team is available round-the-clock to assist with any issues or inquiries.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">9.2 Dispute Resolution:</strong> In the event of a dispute between you and the driver, Zenera Trips will attempt to mediate and resolve the matter fairly. We will investigate complaints and take appropriate action.
                  </p>
                  <p>
                    If the dispute cannot be resolved through mediation, either party may pursue legal remedies through applicable courts of law in accordance with Indian jurisdiction.
                  </p>
                </div>
              </section>

              {/* 10. MISCELLANEOUS */}
              <section className="space-y-3">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">10</span>
                  <span>MISCELLANEOUS</span>
                </h3>
                <div className="space-y-2 pl-2">
                  <p>
                    <strong className="text-charcoal dark:text-white">10.1 Amendment of Terms:</strong> Zenera Trips reserves the right to modify these Terms and Conditions at any time. Changes will be communicated to users, and continued use of the platform constitutes acceptance of updated terms.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">10.2 Governing Law:</strong> These Terms and Conditions are governed by the laws of India. Any disputes arising from these terms shall be subject to the jurisdiction of courts in Bangalore, Karnataka.
                  </p>
                  <p>
                    <strong className="text-charcoal dark:text-white">10.3 Entire Agreement:</strong> These Terms and Conditions constitute the entire agreement between you and Zenera Trips regarding the use of the Platform and supersede all prior agreements and understandings.
                  </p>
                  <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E2E42] text-slate-500 dark:text-slate-400">
                    <p className="font-medium">
                      By booking with Zenera Trips, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions.
                    </p>
                    <p className="mt-2 font-bold text-charcoal dark:text-white">
                      Zenera Trips<br />
                      <span className="text-xs font-normal text-slate-400">Bangalore, Karnataka, India</span>
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: CANCELLATION & REFUND POLICY */}
          {activeTab === "cancellation" && (
            <div className="space-y-6 leading-relaxed text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E2E42] pb-4">
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-charcoal dark:text-white">
                  Official Cancellation & Refund Policy
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Transparent, automated time brackets calculated strictly relative to scheduled departure time.
                </p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-[#1E2E42]">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#152436] border-b border-[#E2E8F0] dark:border-[#1E2E42] text-slate-700 dark:text-slate-200">
                      <th className="py-3 px-4 font-bold">Time Before Scheduled Departure</th>
                      <th className="py-3 px-4 font-bold">Cancellation Deduction</th>
                      <th className="py-3 px-4 font-bold">Customer Refund Rule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2E42]">
                    {REFUND_POLICY_TABLE.map((bracket) => (
                      <tr key={bracket.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4 font-bold text-charcoal dark:text-white">
                          {bracket.timeWindow}
                        </td>
                        <td className="py-3 px-4 font-semibold text-orange">
                          {bracket.deductionLabel}
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                          {bracket.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <section className="space-y-3 pt-2">
                <h3 className="font-bold text-base text-charcoal dark:text-white">
                  Refund Method & Processing Timeline
                </h3>
                <p>
                  • <strong>Payment Reversal</strong>: Approved refunds are credited directly back to the original source account (UPI, credit/debit card, or net banking) via our Razorpay payment gateway.
                </p>
                <p>
                  • <strong>Banking Timeline</strong>: The refund order is processed immediately on our platform; banking partners typically reflect the funds within <strong>5 to 7 business days</strong>.
                </p>
                <p>
                  • <strong>Free Trip Rescheduling</strong>: Customers may reschedule trip departure dates without cancellation deduction up to 12 hours before scheduled pickup by contacting our 24/7 support line at <a href="tel:9353739983" className="text-orange font-bold hover:underline">9353739983</a>.
                </p>
              </section>
            </div>
          )}

          {/* TAB 3: PRIVACY POLICY */}
          {activeTab === "privacy" && (
            <div className="space-y-6 leading-relaxed text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E2E42] pb-4">
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-charcoal dark:text-white">
                  Customer Privacy & Data Protection Policy
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  How Zenera Trips securely handles, encrypts, and protects your personal travel details.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">1</span>
                  <span>Information We Collect</span>
                </h3>
                <p>
                  When you initiate a booking, we collect only essential travel details: customer full name, contact mobile number, optional email address, pickup origin, destination itinerary, and travel dates.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">2</span>
                  <span>How We Use Your Data</span>
                </h3>
                <p>
                  Your information is used strictly to dispatch verified commercial vehicles, deliver booking confirmation receipts, provide real-time WhatsApp and SMS driver coordination, and process secure payments. We never sell or distribute traveler contact numbers to telemarketers or third parties.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">3</span>
                  <span>Payment Gateway Security</span>
                </h3>
                <p>
                  Financial transactions are processed through Razorpay's PCI-DSS compliant secure vault. Zenera Trips servers never store customer credit card numbers, CVV codes, or net banking credentials.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-base text-charcoal dark:text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-orange/10 text-orange flex items-center justify-center text-xs font-bold">4</span>
                  <span>Data Protection & Deletion Rights</span>
                </h3>
                <p>
                  Travelers may request profile updates or account deletion at any time by contacting customer support at <a href="tel:9353739983" className="text-orange font-bold hover:underline">9353739983</a> or via WhatsApp.
                </p>
              </section>
            </div>
          )}

          {/* Common Support Assistance Callout */}
          <div className="pt-6 border-t border-[#E2E8F0] dark:border-[#1E2E42] flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50 dark:bg-[#152436] p-5 rounded-2xl">
            <div className="space-y-1 text-center sm:text-left">
              <h4 className="font-bold text-sm text-charcoal dark:text-white">
                Have questions regarding our policies?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Our Bangalore concierge support team is ready to assist you 24/7.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <a
                href={LINKS.phone}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange hover:bg-orangeLight text-white font-bold text-xs shadow-sm transition-all"
              >
                <span>Call 9353739983</span>
              </a>
              <a
                href={LINKS.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all"
              >
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

        </div>

      </main>

      <Footer />
    </div>
  );
}

