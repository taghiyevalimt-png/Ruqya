// 07.12 (deep check): the WhatsApp bot (Edge Function «bot») lived only on the server, wrote bookings with the legacy
// service_role key (Supabase removes it in late 2026), kept the specialists' ids in its code, and booked any time the
// model asked for — the database trigger does not check writes made with the server key, so a booking could land on a
// break, outside a specialist's days or hours, or on a day already past. Now: the code is in supabase/functions/bot/;
// a booking must be one of the free slots by the same rule the bot offers; ids come from «readers» by name; the new
// secret key (apikey only) with the legacy key as a fallback.
const { execFileSync } = require("child_process"), path = require("path");
const { check } = require("../lib");
module.exports = async () => {
  const r = JSON.parse(execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(__dirname, "..", "push", "bot.mts")], { encoding: "utf8" }).trim().split("\n").pop());
  const want = { breakBlocks: "a break blocks its time (and the 90 minutes before it)", bookingBlocks: "a booking blocks its 90 minutes, nothing before the hours",
    cancelFrees: "a cancelled booking frees its time", pastDay: "no slots on a day already past", lead: "today: not earlier than an hour from now",
    daysOff: "no slots on the specialist's day off", lastStart: "the last start of the day is offered",
    ok: "a free slot is booked", busy: "a busy time is refused", outside: "a time outside the hours is refused", past: "a past day is refused",
    badDay: "an impossible or unreadable date is refused", badTime: "an unreadable time is refused", noName: "an empty name is refused",
    unknown: "an unknown specialist is refused", noFree: "no calendar read: refused, not booked blind",
    readers: "readers by name from the table: archived and missing ones are left out",
    keyNew: "the new secret key is used when the project has it", keyLegacy: "the legacy key without it", keyBroken: "an unreadable SUPABASE_SECRET_KEYS: the legacy key",
    newHeaders: "the new key goes on apikey only", fallback: "the new key refused: the same request once more with the legacy key",
    wired: "index.ts checks bookings with these rules and builds its client from the chosen key" };
  for (const k of Object.keys(want)) check(r[k] === true, want[k] + " (" + k + "): " + JSON.stringify(r));
};
