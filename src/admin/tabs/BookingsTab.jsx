import { useState } from "react";
import { Filter, Phone, MapPin, IndianRupee, Search, X, Calendar, User, Mail, Car } from "lucide-react";

export default function BookingsTab({ bookings = [] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedBooking, setSelectedBooking] = useState(null);

  const sourceColors = {
    WhatsApp: { bg: "bg-green-100", text: "text-green-800" },
    Call: { bg: "bg-blue-100", text: "text-blue-800" },
    "Walk-in": { bg: "bg-purple-100", text: "text-purple-800" },
    Website: { bg: "bg-orange-100", text: "text-orange-800" },
    Instagram: { bg: "bg-pink-100", text: "text-pink-800" },
  };

  const statusConfig = {
    confirmed: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Confirmed" },
    pending: { bg: "bg-amber-50", text: "text-amber-700", label: "Pending" },
    cancellation_requested: { bg: "bg-amber-100", text: "text-amber-800", label: "Cancellation Requested" },
    cancelled: { bg: "bg-rose-50", text: "text-rose-700", label: "Cancelled" },
    completed: { bg: "bg-blue-50", text: "text-blue-700", label: "Completed" },
  };

  const filteredBookings = bookings.filter((b) => {
    // 1. Status Filter
    if (statusFilter !== "all") {
      if (b.status !== statusFilter) return false;
    }

    // 2. Search Query
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const name = (b.customerName || b.contactName || "").toLowerCase();
    const phone = (b.customerPhone || b.phone || "").toLowerCase();
    const email = (b.customerEmail || b.email || "").toLowerCase();
    const code = (b.bookingId || b.id || "").toLowerCase();
    const dest = (b.destination || (Array.isArray(b.majorDestinations) ? b.majorDestinations.join(" ") : "") || "").toLowerCase();

    return name.includes(q) || phone.includes(q) || email.includes(q) || code.includes(q) || dest.includes(q);
  });

  return (
    <div className="pb-24">
      {/* Header */}
      <section className="bg-white border-b border-[#E0E0E0] px-4 py-4 md:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-display text-[#2C2C2C]">All Bookings</h2>
            <p className="text-xs text-[#808080]">Manage customer reservations and trip details in Firestore</p>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#808080] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by customer, phone, ID..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-xs text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#808080] hover:text-[#2C2C2C]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filter Tabs */}
      <section className="bg-white border-b border-[#E0E0E0] px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex gap-1.5 overflow-x-auto text-xs font-semibold">
          {[
            { id: "all", label: "All Bookings" },
            { id: "confirmed", label: "Confirmed" },
            { id: "pending", label: "Pending" },
            { id: "cancellation_requested", label: "Cancellation Requests" },
            { id: "cancelled", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#E87B2C] text-white"
                  : "bg-[#F0F0F0] text-[#808080] hover:text-[#2C2C2C]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Stats Bar */}
      <section className="px-4 py-3 md:px-6 bg-[#F7F4F0] border-b border-[#E0E0E0]">
        <div className="max-w-4xl mx-auto flex items-center justify-between text-xs text-[#808080]">
          <span>Showing {filteredBookings.length} of {bookings.length} reservations</span>
          <span className="font-semibold text-[#2C2C2C]">
            Total: ₹{filteredBookings.reduce((sum, b) => sum + (Number(b.totalFare || b.fare || 0) || 0), 0).toLocaleString("en-IN")}
          </span>
        </div>
      </section>

      {/* Bookings List */}
      <section className="max-w-4xl mx-auto px-4 py-4 md:px-6">
        {filteredBookings.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-[#E0E0E0]">
            <p className="text-sm font-semibold text-[#2C2C2C]">No matching bookings found</p>
            <p className="text-xs text-[#808080] mt-1">Try adjusting your search criteria or status filter.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBookings.map((booking) => {
              const bookingCode = booking.bookingId || booking.id;
              const source = booking.bookingChannel || booking.source || "Website";
              const dest = booking.destination || (Array.isArray(booking.majorDestinations) ? booking.majorDestinations[0] : "Outstation Trip");
              const travelDate = booking.requestedStartDate || booking.travelDate || booking.startDate;
              const fare = Number(booking.totalFare || booking.fare || 0);
              const status = booking.status || "pending";
              const vehicle = booking.selectedVehicle?.name || booking.fleetType || "Standard Vehicle";

              return (
                <div
                  key={bookingCode}
                  onClick={() => setSelectedBooking(booking)}
                  className="bg-white border border-[#E0E0E0] rounded-xl p-3.5 sm:p-4 hover:border-[#E87B2C]/50 transition-all cursor-pointer shadow-2xs hover:shadow-sm"
                >
                  {/* Top Bar: Name & Source */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-sm text-[#2C2C2C]">
                        {booking.customerName || booking.contactName || "Customer"}
                      </h3>
                      <span className="text-[11px] font-mono text-[#808080]">#{bookingCode}</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        sourceColors[source]?.bg || "bg-orange-100"
                      } ${sourceColors[source]?.text || "text-orange-800"}`}
                    >
                      {source}
                    </span>
                  </div>

                  {/* Details Grid */}
                  <div className="space-y-1.5 text-xs">
                    {booking.customerPhone && (
                      <div className="flex items-center gap-2 text-[#808080]">
                        <Phone className="w-3 h-3 text-[#E87B2C]" />
                        <span>{booking.customerPhone}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-[#808080]">
                      <MapPin className="w-3 h-3 text-[#E87B2C]" />
                      <span>{booking.startLocation || "Bangalore"} → {dest}</span>
                      <span>•</span>
                      <span>{travelDate ? new Date(travelDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) : "Scheduled"}</span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[#808080]">{vehicle}</span>
                      <span className="font-bold text-[#2C2C2C] flex items-center font-mono">
                        ₹{fare.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Status Banner */}
                  <div className="mt-2.5 pt-2 border-t border-[#F0F0F0] flex items-center justify-between">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        statusConfig[status]?.bg || "bg-gray-100"
                      } ${statusConfig[status]?.text || "text-gray-700"}`}
                    >
                      {statusConfig[status]?.label || status}
                    </span>
                    <span className="text-[10px] text-[#808080]">
                      Click to view full reservation
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* DETAIL MODAL */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white rounded-2xl p-6 shadow-xl border border-[#E0E0E0] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0] mb-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#808080]">Reservation File</span>
                <h3 className="text-base font-bold text-[#2C2C2C] font-display">
                  #{selectedBooking.bookingId || selectedBooking.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedBooking(null)}
                className="p-1 rounded-lg hover:bg-gray-100 text-[#808080] hover:text-[#2C2C2C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Customer Info */}
              <div className="p-3 bg-[#F7F4F0] rounded-xl space-y-1">
                <span className="font-bold text-[10px] uppercase text-[#808080]">Customer Details</span>
                <p className="font-semibold text-sm text-[#2C2C2C]">
                  {selectedBooking.customerName || selectedBooking.contactName || "Customer"}
                </p>
                {selectedBooking.customerEmail && <p className="text-[#808080]">Email: {selectedBooking.customerEmail}</p>}
                {selectedBooking.customerPhone && <p className="text-[#808080]">Phone: {selectedBooking.customerPhone}</p>}
              </div>

              {/* Trip Route */}
              <div className="p-3 border border-[#E0E0E0] rounded-xl space-y-1">
                <span className="font-bold text-[10px] uppercase text-[#808080]">Route & Schedule</span>
                <p className="font-bold text-[#2C2C2C]">
                  {selectedBooking.startLocation || "Bangalore"} → {selectedBooking.destination || selectedBooking.majorDestinations?.[0]}
                </p>
                <p className="text-[#808080]">
                  Departure: {selectedBooking.requestedStartDate ? new Date(selectedBooking.requestedStartDate).toLocaleString("en-IN") : "Not specified"}
                </p>
                <p className="text-[#808080]">
                  Vehicle: {selectedBooking.selectedVehicle?.name || selectedBooking.fleetType || "Standard"}
                </p>
              </div>

              {/* Financials */}
              <div className="p-3 border border-[#E0E0E0] rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-[10px] uppercase text-[#808080] block">Total Amount</span>
                  <span className="font-bold text-base font-mono text-[#E87B2C]">
                    ₹{Number(selectedBooking.totalFare || selectedBooking.fare || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-[10px] uppercase text-[#808080] block">Status</span>
                  <span className="font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px]">
                    {selectedBooking.status}
                  </span>
                </div>
              </div>

              {/* Cancellation Info if present */}
              {selectedBooking.cancellation && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
                  <span className="font-bold text-[10px] uppercase text-amber-800">Cancellation Record</span>
                  <p className="text-[#2C2C2C]">Status: <strong>{selectedBooking.cancellation.status}</strong></p>
                  <p className="text-[#2C2C2C]">Reason: "{selectedBooking.cancellation.reason}"</p>
                  {selectedBooking.cancellation.adminRemarks && (
                    <p className="text-amber-900">Admin Remarks: {selectedBooking.cancellation.adminRemarks}</p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-[#E0E0E0] text-right">
              <button
                onClick={() => setSelectedBooking(null)}
                className="px-4 py-2 bg-[#2C2C2C] text-white rounded-lg text-xs font-bold hover:bg-black transition-colors"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

