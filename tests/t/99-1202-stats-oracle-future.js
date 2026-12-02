// 02.12 (future errors): the statistics against the independent calculation of the owner's rules (99-1123-stats-oracle)
// at the moments where the calendar is hardest — Baku midnight of 31.12.2026 → 01.01.2027 (the January month starts on
// that Friday), Thursday → Friday in the first week of 2027, the end of the January month (4 → 5 February 2027), the leap
// day 29.02.2028 and the first Friday of March 2028; and on a phone set to a far time zone. The same 700 bookings and 120 sales, moved in time by whole weeks.
const { run } = require("./99-1123-stats-oracle");
module.exports = async () => {
  await run(63, ["2026-12-31T19:59:00Z", "2026-12-31T20:01:00Z", "2027-01-07T20:10:00Z", "2027-02-04T19:50:00Z", "2027-02-04T20:10:00Z"]);
  await run(455, ["2028-02-28T20:10:00Z", "2028-03-02T19:50:00Z", "2028-03-02T20:10:00Z"]);
  // 02.12 evening: a phone set to another time zone (a trip; UTC+14 and UTC−8) counts by Baku days all the same
  await run(63, ["2026-12-31T19:59:00Z", "2027-02-04T20:10:00Z"], "Pacific/Kiritimati");
  await run(63, ["2026-12-31T20:01:00Z"], "America/Los_Angeles");
};
