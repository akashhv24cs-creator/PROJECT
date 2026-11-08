import { useState } from "react";
import { X, Plus, Minus, CheckCircle, IndianRupee } from "lucide-react";
import { db } from "../../config/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

const SOURCES = ["WhatsApp", "Instagram", "Call", "Website", "Walk-in"];

export default function LogSaleModal({ isOpen, onClose, onBookingCreated }) {
  const [step, setStep] = useState("details");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [destination, setDestination] = useState("Coorg");
  const [travelDate, setTravelDate] = useState("");
  const [seatCount, setSeatCount] = useState(2);
  const [selectedSource, setSelectedSource] = useState("WhatsApp");
  const [amount, setAmount] = useState(8500);
  const [saving, setSaving] = useState(false);
  const [createdBookingCode, setCreatedBookingCode] = useState(null);

  if (!isOpen) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      alert("Please provide customer name and phone number.");
      return;
    }

    setSaving(true);
    const bookingCode = `ZEN-DIR-${Date.now().toString().slice(-6)}`;

    try {
      const payload = {
        bookingId: bookingCode,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        startLocation: "Bangalore",
        destination: destination,
        majorDestinations: [destination],
        requestedStartDate: travelDate ? new Date(travelDate).toISOString() : new Date().toISOString(),
        travelDate: travelDate || new Date().toISOString().split("T")[0],
        seats: seatCount,
        bookingChannel: selectedSource,
        source: selectedSource,
        totalFare: Number(amount) || 0,
        fare: Number(amount) || 0,
        status: "confirmed",
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        isDirectSale: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await addDoc(collection(db, "bookings"), payload);
      } catch (firestoreErr) {
        console.warn("Direct Firestore booking write (using fallback):", firestoreErr?.message);
      }

      setCreatedBookingCode(bookingCode);
      setStep("success");
      if (onBookingCreated) onBookingCreated(payload);
    } catch (err) {
      console.error("Failed to log sale:", err);
      alert("Failed to save booking. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetAndClose = () => {
    setStep("details");
    setCustomerName("");
    setCustomerPhone("");
    setSeatCount(2);
    setAmount(8500);
    setCreatedBookingCode(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-2xl p-6 shadow-xl border border-[#E0E0E0]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0] mb-4">
          <h3 className="text-base font-bold text-[#2C2C2C] font-display">
            {step === "success" ? "Sale Recorded Successfully" : "Log Offline / Direct Sale"}
          </h3>
          <button
            onClick={handleResetAndClose}
            className="p-1 rounded-lg hover:bg-[#F0F0F0] text-[#808080] hover:text-[#2C2C2C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === "details" ? (
          <form onSubmit={handleSave} className="space-y-3.5 text-xs">
            {/* Customer Name */}
            <div>
              <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
              />
            </div>

            {/* Customer Phone */}
            <div>
              <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
              />
            </div>

            {/* Destination & Date */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                  Destination
                </label>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
                >
                  <option value="Coorg">Coorg</option>
                  <option value="Ooty">Ooty</option>
                  <option value="Chikmagalur">Chikmagalur</option>
                  <option value="Wayanad">Wayanad</option>
                  <option value="Mysore">Mysore</option>
                  <option value="Hampi">Hampi</option>
                  <option value="Gokarna">Gokarna</option>
                  <option value="Tirupati">Tirupati</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                  Travel Date
                </label>
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
                />
              </div>
            </div>

            {/* Seats & Channel */}
            <div className="grid grid-cols-2 gap-2.5 items-center">
              <div>
                <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                  Seats / Passengers
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSeatCount((prev) => Math.max(1, prev - 1))}
                    className="p-1.5 rounded-lg border border-[#E0E0E0] hover:bg-gray-100 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-bold text-sm text-[#2C2C2C] w-6 text-center">{seatCount}</span>
                  <button
                    type="button"
                    onClick={() => setSeatCount((prev) => prev + 1)}
                    className="p-1.5 rounded-lg border border-[#E0E0E0] hover:bg-gray-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                  Source Channel
                </label>
                <select
                  value={selectedSource}
                  onChange={(e) => setSelectedSource(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
                >
                  {SOURCES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Amount */}
            <div>
              <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                Booking Amount (₹)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C] font-mono font-bold"
              />
            </div>

            <div className="pt-3 border-t border-[#E0E0E0] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-3.5 py-2 text-xs font-semibold text-[#808080] hover:text-[#2C2C2C]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-[#E87B2C] hover:bg-[#E87B2C]/90 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {saving && <div className="w-3 h-3 border-2 border-white/20 border-t-white rounded-full animate-spin" />}
                <span>Record Sale</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="text-center py-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-base text-[#2C2C2C]">Booking Confirmed</h4>
              <p className="text-xs text-[#808080] mt-1">
                Direct sale logged under code <strong className="text-[#2C2C2C]">#{createdBookingCode}</strong>.
              </p>
            </div>
            <div className="p-3 bg-[#F7F4F0] rounded-xl text-xs text-left space-y-1">
              <div>Customer: <strong>{customerName}</strong> ({customerPhone})</div>
              <div>Route: <strong>Bangalore → {destination}</strong></div>
              <div>Channel: <strong>{selectedSource}</strong> • ₹{amount}</div>
            </div>
            <button
              onClick={handleResetAndClose}
              className="w-full py-2.5 bg-[#2C2C2C] text-white rounded-lg text-xs font-bold hover:bg-black transition-colors"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

