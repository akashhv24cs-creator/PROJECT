import { useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Clock, Users, IndianRupee } from "lucide-react";

export default function CalendarTab({ bookings = [] }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(new Date().getDate());

  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  const monthName = currentMonth.toLocaleString("default", { month: "long", year: "numeric" });
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Map bookings to their date string: YYYY-MM-DD
  const getBookingsForDay = (day) => {
    const targetDateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return bookings.filter((b) => {
      if (b.status === "cancelled") return false;
      const bDate = b.requestedStartDate || b.travelDate || b.startDate;
      if (!bDate) return false;
      const parsed = new Date(bDate);
      const str = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
      return str === targetDateStr;
    });
  };

  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));

  const selectedDayBookings = selectedDay ? getBookingsForDay(selectedDay) : [];

  return (
    <div className="pb-24">
      {/* Month Navigation */}
      <section className="bg-white border-b border-[#E0E0E0] p-4 md:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={prevMonth}
              className="p-1.5 hover:bg-[#F0F0F0] rounded-lg transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 text-[#2C2C2C]" />
            </button>
            <h2 className="font-bold text-[#2C2C2C] text-sm font-display">{monthName}</h2>
            <button
              onClick={nextMonth}
              className="p-1.5 hover:bg-[#F0F0F0] rounded-lg transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 text-[#2C2C2C]" />
            </button>
          </div>

          {/* Day names */}
          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-semibold text-[#808080]">
            {dayNames.map((day) => (
              <div key={day} className="py-1">
                {day.charAt(0)}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-square" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayBookings = getBookingsForDay(day);
              const isSelected = selectedDay === day;

              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  className={`aspect-square rounded-xl p-1 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                    isSelected
                      ? "bg-[#E87B2C] text-white shadow-xs"
                      : dayBookings.length > 0
                      ? "bg-orange-50 border border-orange-200 hover:bg-orange-100"
                      : "hover:bg-[#F7F4F0]"
                  }`}
                >
                  <span className={`text-xs font-medium ${isSelected ? "text-white" : "text-[#2C2C2C]"}`}>
                    {day}
                  </span>
                  {dayBookings.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5 justify-center">
                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-white" : "bg-[#E87B2C]"}`} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Selected Day Details */}
      <section className="max-w-4xl mx-auto px-4 py-4 md:px-6">
        <h3 className="text-sm font-bold text-[#2C2C2C] mb-3 font-display">
          Departures for{" "}
          {selectedDay
            ? new Date(currentMonth.getFullYear(), currentMonth.getMonth(), selectedDay).toLocaleDateString("en-IN", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })
            : "Selected Date"}
        </h3>

        {selectedDayBookings.length === 0 ? (
          <div className="text-center py-8 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#808080]">
            No departures scheduled for this day. Tap another date with dots to view trips.
          </div>
        ) : (
          <div className="space-y-3">
            {selectedDayBookings.map((b) => {
              const bookingCode = b.bookingId || b.id;
              const dest = b.destination || (Array.isArray(b.majorDestinations) ? b.majorDestinations[0] : "Outstation Trip");
              const fare = Number(b.totalFare || b.fare || 0);

              return (
                <div key={bookingCode} className="p-3.5 bg-white border border-[#E0E0E0] rounded-xl">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="font-bold text-sm text-[#2C2C2C]">
                        {b.startLocation || "Bangalore"} → {dest}
                      </p>
                      <p className="text-xs text-[#808080] mt-0.5">
                        Customer: {b.customerName || "Customer"} • #{bookingCode}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#E87B2C]">
                      ₹{fare.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F0F0F0]">
                    <span className="text-[#808080]">{b.selectedVehicle?.name || b.fleetType || "Standard"}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                      {b.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

