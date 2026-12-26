// Booking documents store calendar dates either as date strings or ISO timestamps.
function day(value) {
  return typeof value === "string" ? value.match(/^\d{4}-\d{2}-\d{2}(?=$|T)/)?.[0] : undefined;
}

export function checkoutScheduleMismatch(booking, selection) {
  if (!booking) return false;
  const start = day(booking.requestedStartDate || booking.startDate);
  const end = day(booking.requestedEndDate || booking.endDate);
  const selectedStart = day(selection?.requestedStartDate || selection?.startDate);
  const selectedEnd = day(selection?.requestedEndDate || selection?.endDate);
  if ((selectedStart && selectedStart !== start) || (selectedEnd && selectedEnd !== end)) return true;
  const selectedTime = selection?.tripTime || selection?.time;
  const savedTime = booking.tripTime || booking.time;
  if (selectedTime && savedTime && selectedTime !== savedTime) return true;
  if (!start || !end) return false;
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  return days < 1 || (booking.tripDays != null && Number(booking.tripDays) !== days);
}
