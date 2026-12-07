// The bot's rules (supabase/functions/bot/logic.ts) under Node: free slots, the check of a booking, readers by name,
// the server key. Prints one JSON line of results for tests/t/99-1207-bot-logic.js.
import { join } from "node:path"; import { pathToFileURL } from "node:url"; import { readFileSync } from "node:fs";
const here = new URL(".", import.meta.url).pathname, dir = join(here, "..", "..", "supabase", "functions", "bot");
const L: any = await import(pathToFileURL(join(dir, "logic.ts")).href);
const R = { "Əli": { id: "r1", price: 130 } };
const hours = { start: "09:00", last_start: "19:30", step: 30 };
const base = { name: "Əli", reader: R["Əli"], hours, sched: {}, today: "2026-12-07", nowMin: 8 * 60, lead: 0 };
const out: any = {};
// a break 13:00–14:00 every Monday, a booking 10:00 (90 min), a cancelled one at 16:00
const breaks = [{ reader_id: null, start_time: "13:00", end_time: "14:00", days: [1], date_from: null, date_to: null, skip: null, mday: null }];
const appts = [{ reader_id: "r1", date: "2026-12-08", time: "10:00", duration: 90, status: "wait" }, { reader_id: "r1", date: "2026-12-08", time: "16:00", duration: 90, status: "cancel" }];
const mon = L.daySlots({ ...base, date: "2026-12-07", appts: [], breaks });          // Monday (today, 08:00 now)
const tue = L.daySlots({ ...base, date: "2026-12-08", appts, breaks });              // Tuesday
out.breakBlocks = !mon.includes("12:00") && !mon.includes("13:30") && mon.includes("11:30") && mon.includes("14:00");
out.bookingBlocks = !tue.includes("09:00") && !tue.includes("11:00") && tue.includes("11:30") && tue.includes("08:30") === false;
out.cancelFrees = tue.includes("16:00");
out.pastDay = L.daySlots({ ...base, date: "2026-12-06", appts: [], breaks: [] }).length === 0;
out.lead = L.daySlots({ ...base, date: "2026-12-07", nowMin: 15 * 60 + 10, lead: 60, appts: [], breaks: [] })[0] === "16:30";
out.daysOff = L.daySlots({ ...base, date: "2026-12-07", sched: { "Əli": { days: [2, 3] } }, appts: [], breaks: [] }).length === 0;
out.lastStart = L.daySlots({ ...base, date: "2026-12-08", appts: [], breaks: [] }).slice(-1)[0] === "19:30";
// the check of a booking
const free = L.daySlots({ ...base, date: "2026-12-08", appts, breaks });
const e = (a: any, f = free) => L.bookingError({ reader: "Əli", date: "2026-12-08", time: "11:30", name: "Aysel", ...a }, R, f, "2026-12-07");
out.ok = e({}) === null;
out.busy = /boş deyil/.test(e({ time: "10:30" }) || "");
out.outside = /boş deyil/.test(e({ time: "07:00" }) || "") && /boş deyil/.test(e({ time: "21:00" }) || "");
out.past = /keçib/.test(e({ date: "2026-12-06" }) || "");
out.badDay = /YYYY-MM-DD/.test(e({ date: "2026-02-30" }) || "") && /YYYY-MM-DD/.test(e({ date: "8 dekabr" }) || "");
out.badTime = /HH:MM/.test(e({ time: "11.30" }) || "");
out.noName = /adını/.test(e({ name: "  " }) || "");
out.unknown = /Naməlum/.test(e({ reader: "Kimsə" }) || "");
out.noFree = /boş deyil/.test(e({}, null) || "");
// readers by name from the table: archived and missing ones are not booked; names compared without case and spaces
const rr = L.resolveReaders([{ id: "a", name: " əli ", archived: false }, { id: "b", name: "Zeyd", archived: true }, { id: "c", name: "İLKİN" }], { "Əli": 130, "Zeyd": 130, "İlkin": 150, "Rizvan": 130 });
out.readers = JSON.stringify(rr) === JSON.stringify({ "Əli": { id: "a", price: 130 }, "İlkin": { id: "c", price: 150 } });
// the server key
const envNew: any = { SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_x" }), SUPABASE_SERVICE_ROLE_KEY: "eyJlegacy" };
out.keyNew = JSON.stringify(L.serverKey((k: string) => envNew[k])) === JSON.stringify({ key: "sb_secret_x", legacy: false });
out.keyLegacy = JSON.stringify(L.serverKey((k: string) => ({ SUPABASE_SERVICE_ROLE_KEY: "eyJlegacy" } as any)[k])) === JSON.stringify({ key: "eyJlegacy", legacy: true });
out.keyBroken = L.serverKey((k: string) => ({ SUPABASE_SECRET_KEYS: "{bad", SUPABASE_SERVICE_ROLE_KEY: "eyJlegacy" } as any)[k]).legacy === true;
const seen: any[] = [];
const f1 = L.keyFetch({ key: "sb_secret_x", legacy: false }, "eyJlegacy", (async (_u: any, o: any) => { seen.push(Object.fromEntries(new Headers(o.headers))); return new Response("[]", { status: 200 }); }) as any);
await f1("https://x/rest/v1/appts", { headers: { apikey: "sb_secret_x", Authorization: "Bearer sb_secret_x" } });
out.newHeaders = seen[0].apikey === "sb_secret_x" && !seen[0].authorization;
const seen2: any[] = [];
const f2 = L.keyFetch({ key: "sb_secret_x", legacy: false }, "eyJlegacy", (async (_u: any, o: any) => { const h = Object.fromEntries(new Headers(o.headers)); seen2.push(h); return new Response("{}", { status: h.authorization ? 200 : 401 }); }) as any);
const r2 = await f2("https://x/rest/v1/appts", { method: "POST", body: "{}", headers: { apikey: "sb_secret_x", Authorization: "Bearer sb_secret_x" } });
out.fallback = r2.status === 200 && seen2.length === 2 && seen2[1].authorization === "Bearer eyJlegacy" && seen2[1].apikey === "eyJlegacy";
// index.ts uses these rules (and no longer builds its client from the legacy key alone or a fixed list of ids)
const src = readFileSync(join(dir, "index.ts"), "utf8");
out.wired = /bookingError\(/.test(src) && /daySlots\(/.test(src) && /createClient\(env\("SUPABASE_URL"\), SK\.key/.test(src) && !/"d33e1a57-/.test(src) && /keyFetch\(/.test(src);
console.log(JSON.stringify(out));
