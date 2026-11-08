import { motion } from "framer-motion";
import {
  getStatusConfig,
  formatDate,
  formatTime,
  formatDateTime,
  parseDate,
  getDestinationImage,
  getVehicleInfo,
} from "./bookingUtils";

export default function NextTripHighlight({
  trip,
  onViewDetails,
  onDownloadTicket,
}) {
  if (!trip) return null;

  const statusMeta = getStatusConfig(trip.status);
  const imageSrc = getDestinationImage(trip);
  const vehicleMeta = getVehicleInfo(trip.vehicleName || trip.vehicleType, trip.vehicleId);

  const startCity = trip.startLocation || "Bangalore";
  const endCity =
    trip.destination ||
    (Array.isArray(trip.majorDestinations) && trip.majorDestinations[0]) ||
    "Outstation";

  const totalAmount = trip.totalFare || trip.totalAmount || trip.estimatedFare;

  const startDateRaw =
    trip.requestedStartDate ||
    trip.startDate ||
    trip.startDateTime;

  const endDateRaw =
    trip.requestedEndDate ||
    trip.endDate ||
    trip.endDateTime;

  const pickupTime =
    trip.time ||
    trip.tripTime ||
    (startDateRaw ? formatTime(startDateRaw) : "07:30 AM");

  const bookingDateRaw =
    trip.createdAt ||
    trip.confirmedAt ||
    trip.bookedAt;

  const hasDifferentEndDate = (() => {
    if (!endDateRaw) return false;
    const startD = parseDate(startDateRaw);
    const endD = parseDate(endDateRaw);
    if (!startD || !endD) return false;
    return (
      startD.getFullYear() !== endD.getFullYear() ||
      startD.getMonth() !== endD.getMonth() ||
      startD.getDate() !== endD.getDate()
    );
  })();

  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative overflow-hidden rounded-2xl border border-orange/25 bg-white dark:bg-[#0E1A29] p-5 sm:p-6 shadow-sm"
      aria-label="Your Next Trip"
    >
      <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        
        {/* Left Side: Badge + Thumbnail + Route & Info */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 min-w-0 w-full lg:w-auto">
          
          {/* Image Thumbnail (Clean view without text overlay) */}
          <div className="relative w-full sm:w-36 h-28 sm:h-28 rounded-xl overflow-hidden shrink-0 border border-[#E2E8F0] dark:border-[#1E2E42] shadow-xs">
            <img
              src={imageSrc}
              alt={endCity}
              onError={(e) => {
                e.target.src = "/tour-packages-hero.jpg";
              }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>

          {/* Details */}
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-orange text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                Your Next Trip
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusMeta.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
            </div>

            <h2 className="font-heading font-bold text-xl sm:text-2xl text-charcoal dark:text-white tracking-tight flex items-center gap-2 truncate">
              <span>{startCity}</span>
              <span className="text-orange">→</span>
              <span>{endCity}</span>
            </h2>

            {/* Travel Specs: Trip Dates & Booking Creation Timestamp */}
            <div className="space-y-1.5 text-xs">
              {/* Trip Dates */}
              <div className="flex flex-wrap items-center gap-y-1 gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-orange shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <strong className="text-charcoal dark:text-slate-200 font-semibold">
                    {formatDate(startDateRaw)}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                    ({formatTime(pickupTime)})
                  </span>
                </div>

                {hasDifferentEndDate && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-orange font-bold text-xs">→</span>
                    <strong className="text-charcoal dark:text-slate-200 font-semibold">
                      {formatDate(endDateRaw)}
                    </strong>
                    {trip.tripDays && trip.tripDays > 1 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E2E42]">
                        {trip.tripDays} Days
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-slate-400">
                  <span>•</span>
                  <span>{vehicleMeta.seats}</span>
                </div>
              </div>

              {/* Booking Date & Time */}
              {bookingDateRaw && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Booked on:</span>
                  <span className="font-semibold text-charcoal dark:text-slate-200 font-mono">
                    {formatDateTime(bookingDateRaw)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Fare & CTAs */}
        <div className="flex sm:flex-row lg:flex-col items-center sm:items-end justify-between w-full lg:w-auto pt-4 sm:pt-0 border-t lg:border-t-0 border-[#E2E8F0] dark:border-[#1E2E42] gap-4">
          {totalAmount && (
            <div className="text-left sm:text-right">
              <span className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block">
                Total Fare
              </span>
              <span className="font-extrabold text-xl sm:text-2xl text-orange font-mono">
                ₹{Number(totalAmount).toLocaleString("en-IN")}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetails(trip)}
              className="py-2.5 px-5 rounded-xl bg-orange hover:bg-orangeLight text-white font-bold text-xs transition-all shadow-md shadow-orange/25 cursor-pointer flex items-center gap-1.5"
            >
              <span>View Details</span>
              <span>→</span>
            </button>
          </div>
        </div>

      </div>
    </motion.section>
  );
}
