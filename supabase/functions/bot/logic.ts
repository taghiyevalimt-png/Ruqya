// The bot's rules without any outside module, so Node can test them (tests/push/bot.mts, tests/t/99-1207-bot-logic.js).
// 07.12: slots and the check of a booking share one rule (the database's trigger does not check the bot: it writes with
// the server key); readers come from the database by name; the server key is the new secret key when the project has it.

export const WD_AZ = ["", "bazar ertəsi", "çərşənbə axşamı", "çərşənbə", "cümə axşamı", "cümə", "şənbə", "bazar"];
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const toMin = (t: string) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
export const toHM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const isoDow = (s: string) => { const d = new Date(s + "T00:00:00Z").getUTCDay(); return d === 0 ? 7 : d; };
export const addDays = (s: string, n: number) => ymd(new Date(Date.parse(s + "T00:00:00Z") + n * 864e5));
/** Baku is UTC+4 all year (no summer time) */
export const bakuNow = (now = Date.now()) => new Date(now + 4 * 3600e3);
/** a real calendar day written YYYY-MM-DD (2026-02-30 is not) */
export const isDay = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(new Date(s + "T00:00:00Z")) === s;
export const isHM = (s: unknown) => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export type Reader = { id: string; price: number };
export type Appt = { reader_id: string; date: string; time: string; duration: number | null; status?: string };
export type Break = { reader_id: string | null; start_time: string; end_time: string; days: number[] | null; date_from: string | null; date_to: string | null; skip: string[] | null; mday: number | null };
export type Hours = { start: string; last_start: string; step: number };
export type Sched = Record<string, { days?: number[]; start?: string; last_start?: string }>;
export const SESSION = 90;

/** The bot's own list (name → price); the ids come from the table «readers» by name, so a renamed or archived
 *  specialist is never booked under an old id. The list itself may be replaced by bot_settings «readers» ({"İlkin":150,…}). */
export const READER_PRICES: Record<string, number> = { "İlkin": 150, "Əli": 130, "Loğman": 130, "Zeyd": 130, "Rizvan": 130 };
const norm = (s: string) => String(s || "").normalize("NFC").trim().toLocaleLowerCase("az");
export function resolveReaders(rows: Array<{ id: string; name: string; archived?: boolean | null }>, prices: Record<string, number>): Record<string, Reader> {
  const out: Record<string, Reader> = {};
  for (const name of Object.keys(prices)) {
    const r = rows.find((x) => !x.archived && norm(x.name) === norm(name));
    if (r) out[name] = { id: r.id, price: Number(prices[name]) || 0 };
  }
  return out;
}

/** Free 90-minute starts of one reader on one day: inside his hours, not over a booking (cancelled ones free the
 *  time) or a break, and not earlier than `notBefore` minutes on today. */
export function daySlots(o: { date: string; name: string; reader: Reader; appts: Appt[]; breaks: Break[]; hours: Hours; sched: Sched; today: string; nowMin: number; lead: number }): string[] {
  const { date: d, reader } = o, dow = isoDow(d), mday = Number(d.slice(8));
  const sc = o.sched[o.name] ?? {};
  if (sc.days && !sc.days.includes(dow)) return [];
  if (d < o.today) return [];
  const busy: [number, number][] = [];
  for (const x of o.appts) if (x.reader_id === reader.id && x.date === d && x.status !== "cancel") { const s = toMin(x.time); busy.push([s, s + (x.duration ?? SESSION)]); }
  for (const b of o.breaks) {
    if (b.reader_id && b.reader_id !== reader.id) continue;
    if (b.date_from && d < b.date_from) continue;
    if (b.date_to && d > b.date_to) continue;
    if (b.days && !b.days.includes(dow)) continue;
    if (b.mday && b.mday !== mday) continue;
    if (b.skip && b.skip.includes(d)) continue;
    busy.push([toMin(b.start_time), toMin(b.end_time)]);
  }
  const step = Math.max(5, Number(o.hours.step) || 30), out: string[] = [];
  for (let s = toMin(sc.start ?? o.hours.start); s <= toMin(sc.last_start ?? o.hours.last_start); s += step) {
    if (d === o.today && s < o.nowMin + o.lead) continue;
    if (s + SESSION > 24 * 60) continue;
    if (busy.some(([bs, be]) => bs < s + SESSION && be > s)) continue;
    out.push(toHM(s));
  }
  return out;
}

/** Why a booking may not be written (null = it may). `free` = the reader's free starts that day (no lead time: a time
 *  offered a few minutes ago can still be taken, but never one already past). */
export function bookingError(a: { reader?: string; date?: string; time?: string; name?: string }, readers: Record<string, Reader>, free: string[] | null, today: string): string | null {
  if (!a.reader || !readers[a.reader]) return "Naməlum oxuyan. Mümkün: " + Object.keys(readers).join(", ");
  if (!isDay(a.date)) return "Tarix YYYY-MM-DD şəklində və düzgün gün olmalıdır.";
  if ((a.date as string) < today) return "Bu gün keçib — get_free_slots ilə yeni vaxt təklif et.";
  if (!isHM(a.time)) return "Saat HH:MM şəklində olmalıdır.";
  if (!String(a.name ?? "").trim()) return "Müştərinin adını soruş.";
  if (!free || !free.includes(a.time as string)) return "Bu vaxt boş deyil və ya iş saatından kənardır — get_free_slots ilə başqa 2 vaxt təklif et.";
  return null;
}

/** The server key: the new secret key (SUPABASE_SECRET_KEYS, «default») when the project has it, else the legacy
 *  service_role key (Supabase ends the legacy keys at the end of 2026). */
export function serverKey(get: (k: string) => string | undefined): { key: string; legacy: boolean } {
  try {
    const m = JSON.parse(get("SUPABASE_SECRET_KEYS") || "{}");
    const k = m && (m["default"] || Object.values(m)[0]);
    if (typeof k === "string" && k) return { key: k, legacy: false };
  } catch (_) { /* not set or unreadable: the legacy key */ }
  return { key: get("SUPABASE_SERVICE_ROLE_KEY") || "", legacy: true };
}

/** fetch for supabase-js: a new key goes on «apikey» only (it is not a JWT); refused (401/403) while a legacy key
 *  exists, the same request is sent once more with the legacy key, so a key change never stops the bot. */
export function keyFetch(sk: { key: string; legacy: boolean }, legacy: string, base: typeof fetch = fetch): typeof fetch {
  return (async (input: any, init: any = {}) => {
    const h = new Headers(init.headers || {});
    if (!sk.legacy) { h.set("apikey", sk.key); if (h.get("Authorization") === "Bearer " + sk.key) h.delete("Authorization"); }
    const r = await base(input, { ...init, headers: h });
    if ((r.status === 401 || r.status === 403) && !sk.legacy && legacy) {
      try { await r.text(); } catch (_) { /* drained */ }
      const h2 = new Headers(init.headers || {}); h2.set("apikey", legacy); h2.set("Authorization", "Bearer " + legacy);
      return base(input, { ...init, headers: h2 });
    }
    return r;
  }) as typeof fetch;
}
