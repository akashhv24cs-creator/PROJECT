// Web itineraries use Indian calendar days regardless of the browser's timezone.
export function indiaToday(now = Date.now()) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 10);
}

function validDay(day) {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const timestamp = Date.parse(day);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(day);
}

export function webSchedule(start, end, time, now = Date.now()) {
  if (!validDay(start) || !validDay(end) || end < start) {
    return { error: "Please check the start and end dates." };
  }
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return { error: "Please select a valid pickup time." };
  }
  const startDateTime = new Date(start + "T" + time + ":00+05:30");
  if (startDateTime.getTime() <= now) {
    return { error: "Please choose a future pickup date and time (IST)." };
  }
  // Preserve the usual estimate. For late pickups use the last instant of
  // the selected day as a calendar boundary, without adding a billable day.
  const cutoff = start === end && time >= "20:00" ? "23:59:59.999" : "20:00:00";
  const endDateTime = new Date(end + "T" + cutoff + "+05:30");
  return { startDateTime, endDateTime };
}
