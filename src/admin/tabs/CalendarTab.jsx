import { useState, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Car,
  User,
  IndianRupee,
  Eye,
} from "lucide-react";
import { formatINR, formatDisplayDate } from "../services/adminData.service";

export default function CalendarTab({ bookings = [], onSelectBooking }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(new Date().getDate());
  const [viewMode, setViewMode] = useState("month"); // "month" or "week"

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sunday
  const monthTitle = currentDate.toLocaleString("default", { month: "long", year: "numeric" });
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Map bookings by date string YYYY-MM-DD
  const bookingsByDate = useMemo(() => {
    const map = {};
    bookings.forEach((b) => {
      if (b.status === "cancelled") return;
      if (!b.travelDate) return;
      const d = new Date(b.travelDate);
      if (isNaN(d.getTime())) return;

      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(b);
    });
    return map;
  }, [bookings]);

  const getBookingsForDay = (day) => {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return bookingsByDate[key] || [];
  };

  const selectedDayBookings = selectedDay ? getBookingsForDay(selectedDay) : [];

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(1);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(1);
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDay(now.getDate());
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Fleet Dispatch Calendar
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Visualize departures, vehicle assignments, and outstation schedules
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleToday}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Today
          </button>
          <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-0.5">
            <button
              onClick={handlePrevMonth}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-bold text-xs text-slate-800 dark:text-slate-200 min-w-[120px] text-center font-display">
              {monthTitle}
            </span>
            <button
              onClick={handleNextMonth}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Calendar on Left, Selected Day Dossier on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar View Container (2 cols on lg) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          {/* Day Names Row */}
          <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] uppercase tracking-wider text-slate-400">
            {dayNames.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Day Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {/* Empty cells before month start */}
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-square rounded-xl bg-slate-50/50 dark:bg-slate-900/30 border border-transparent" />
            ))}

            {/* Days of current month */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayTrips = getBookingsForDay(day);
              const isSelected = selectedDay === day;
              const isToday =
                new Date().getDate() === day &&
                new Date().getMonth() === month &&
                new Date().getFullYear() === year;

              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`aspect-square rounded-xl p-1.5 sm:p-2 text-left transition-all relative flex flex-col justify-between cursor-pointer border ${
                    isSelected
                      ? "bg-[#E87B2C] text-white border-[#E87B2C] shadow-md shadow-[#E87B2C]/25"
                      : dayTrips.length > 0
                      ? "bg-orange-50/60 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800/60 hover:border-[#E87B2C]"
                      : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold ${
                        isSelected
                          ? "text-white"
                          : isToday
                          ? "text-[#E87B2C]"
                          : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {day}
                    </span>
                    {isToday && !isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E87B2C]" />
                    )}
                  </div>

                  {/* Badges for trips on this day */}
                  {dayTrips.length > 0 && (
                    <div className="space-y-0.5 mt-auto">
                      <div
                        className={`text-[9px] font-bold px-1 py-0.2 rounded truncate ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-[#E87B2C]/15 text-[#E87B2C] dark:bg-[#E87B2C]/25"
                        }`}
                      >
                        {dayTrips.length} {dayTrips.length === 1 ? "trip" : "trips"}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-orange-100 dark:bg-orange-950/40 border border-orange-300" />
                Scheduled Departures
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#E87B2C]" />
                Selected Date
              </span>
            </div>
            <span className="font-mono">
              Total {bookings.filter((b) => b.status !== "cancelled").length} Active Bookings
            </span>
          </div>
        </div>

        {/* Selected Date Dossier */}
        <div className="bg-white dark:bg-[#0F172A] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Departure Schedule
              </span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white font-display">
                {selectedDay
                  ? new Date(year, month, selectedDay).toLocaleDateString("en-IN", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "Select a Date"}
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#E87B2C]/10 text-[#E87B2C]">
              {selectedDayBookings.length} {selectedDayBookings.length === 1 ? "Trip" : "Trips"}
            </span>
          </div>

          {selectedDayBookings.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 flex-1 flex flex-col items-center justify-center">
              <CalendarIcon className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
              <span>No outstation trips scheduled for this date.</span>
              <span className="text-[11px] text-slate-400 mt-1">Tap another date with colored dots.</span>
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-[460px] pr-1">
              {selectedDayBookings.map((b) => (
                <div
                  key={b.id || b.bookingId}
                  onClick={() => onSelectBooking && onSelectBooking(b)}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#E87B2C] transition-all cursor-pointer bg-slate-50/50 dark:bg-slate-900/40 space-y-2 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] font-bold text-slate-400 block">
                        #{b.bookingId || b.id}
                      </span>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white mt-0.5">
                        {b.pickupLocation} → {b.destination}
                      </h4>
                    </div>
                    <span className="font-mono font-bold text-xs text-[#E87B2C]">
                      {formatINR(b.totalFare)}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-[#E87B2C]" />
                      <span>{b.travelTime}</span>
                      <span>•</span>
                      <span>{b.passengers} passengers</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>{b.customerName}</span>
                      {b.customerPhone !== "Not provided" && (
                        <>
                          <span>•</span>
                          <span className="font-mono">{b.customerPhone}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Car className="w-3 h-3 text-slate-400" />
                      <span>{b.selectedVehicle?.name}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-[10px]">
                    <span className="capitalize font-semibold text-emerald-600">
                      Status: {b.status}
                    </span>
                    <span className="text-slate-400 group-hover:text-[#E87B2C] font-semibold flex items-center gap-1">
                      View Dossier <Eye className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
