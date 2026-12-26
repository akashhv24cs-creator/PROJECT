import assert from "node:assert/strict";
import { indiaToday, webSchedule } from "../functions/webSchedule.mjs";
import { checkoutScheduleMismatch } from "../src/utils/checkoutSchedule.js";

const now = Date.parse("2030-01-01T18:00:00+05:30");
const day = "2030-01-01";
assert.equal(indiaToday(Date.parse("2029-12-31T18:30:00Z")), day);
for (const time of ["", "24:00", "06:60", "invalid", "17:59", "18:00"]) {
  assert.ok(webSchedule(day, day, time, now).error, time);
}
for (const [start, end] of [["2030-02-30", "2030-03-02"], [day, "2029-12-31"], [day, ""]]) {
  assert.ok(webSchedule(start, end, "19:00", now).error);
}
for (let minute = 0; minute < 1440; minute++) {
  const time = new Date(minute * 60000).toISOString().slice(11, 16);
  const trip = webSchedule(day, day, time, now - 86400000);
  assert.equal(trip.startDateTime.getTime(), Date.parse(day + "T00:00:00+05:30") + minute * 60000);
  assert.ok(trip.endDateTime > trip.startDateTime);
  assert.equal(indiaToday(trip.endDateTime.getTime()), day);
}
assert.equal(webSchedule(day, "2030-01-02", "21:30", now).endDateTime.toISOString(), "2030-01-02T14:30:00.000Z");
const saved = { startDate: day, endDate: day, tripDays: 1, tripTime: "20:00" };
assert.equal(checkoutScheduleMismatch(saved, saved), false);
assert.equal(checkoutScheduleMismatch(saved, { ...saved, tripTime: "21:00" }), true);
console.log("Web schedule checks passed, including all 1,440 pickup minutes.");
