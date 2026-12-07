// Raqi sales bot: WhatsApp Cloud API webhook (+ test route), Claude API, booking into Mərkəz (appts).
// Routes (function name "bot"):
//   GET  /bot/wa   — Meta webhook verification
//   POST /bot/wa   — Meta webhook events
//   POST /bot/test — dry run: {"from":"test1","text":"..."} with header x-bot-admin: BOT_ADMIN_TOKEN; returns the reply, sends nothing
//   GET  /bot/slots — free times (x-bot-admin), for a check by hand
// 07.12 (deep check): the code lives in the repository (it was only on the server); the new Supabase secret key with the
// legacy one as a fallback (legacy keys end in late 2026); a booking is checked against the same free-slot rule the bot
// offers (hours, the reader's days, breaks, bookings, not in the past) — the database trigger does not check writes made
// with the server key; the readers' ids come from the table «readers» by name. Rules and their tests: logic.ts.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { WD_AZ, ymd, toMin, isoDow, addDays, bakuNow, daySlots, bookingError, resolveReaders, serverKey, keyFetch, READER_PRICES, SESSION } from "./logic.ts";
import type { Reader, Hours, Sched } from "./logic.ts";

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const SK = serverKey((k) => Deno.env.get(k));
const db = createClient(env("SUPABASE_URL"), SK.key, { auth: { persistSession: false }, global: { fetch: keyFetch(SK, env("SUPABASE_SERVICE_ROLE_KEY")) } });

const AGENT_ID = "78fbe945-d9a4-40ec-ac92-1c5c00266546"; // staff "Claude Agent"

async function setting(id: string): Promise<string | null> {
  const { data } = await db.from("bot_settings").select("value").eq("id", id).maybeSingle();
  return data?.value ?? null;
}
// non-secret config: env var first, else bot_settings row with the same name
const cfgCache: Record<string, string> = {};
async function cfg(k: string, d = ""): Promise<string> {
  if (env(k)) return env(k);
  if (!(k in cfgCache)) cfgCache[k] = (await setting(k)) ?? "";
  return cfgCache[k] || d;
}

// the readers the bot books: names and prices from bot_settings «readers» (else the built-in list), ids from the table
let rdCache: { at: number; v: Record<string, Reader> } | null = null;
async function readers(): Promise<Record<string, Reader>> {
  if (rdCache && Date.now() - rdCache.at < 5 * 60e3) return rdCache.v;
  let prices = READER_PRICES;
  try { const s = await setting("readers"); if (s) { const p = JSON.parse(s); if (p && typeof p === "object" && Object.keys(p).length) prices = p; } } catch (_) { /* the built-in list */ }
  const { data, error } = await db.from("readers").select("id,name,archived");
  if (error) throw new Error("readers: " + error.message);
  const v = resolveReaders(data ?? [], prices);
  rdCache = { at: Date.now(), v };
  return v;
}

async function calendar(ids: string[], from: string, to: string) {
  const [ap, br, hs, sc] = await Promise.all([
    db.from("appts").select("reader_id,date,time,duration,status").in("reader_id", ids).gte("date", from).lte("date", to).neq("status", "cancel"),
    db.from("breaks").select("reader_id,start_time,end_time,days,date_from,date_to,skip,mday"),
    setting("hours"), setting("readers_schedule"),
  ]);
  if (ap.error) throw new Error("appts: " + ap.error.message);
  if (br.error) throw new Error("breaks: " + br.error.message);
  const hours: Hours = JSON.parse(hs ?? '{"start":"09:00","last_start":"19:30","step":30}');
  const sched: Sched = JSON.parse(sc ?? "{}");
  return { appts: ap.data ?? [], breaks: br.data ?? [], hours, sched };
}

// ---------- tools ----------
async function getFreeSlots(a: { date_from: string; date_to?: string; readers?: string[]; part_of_day?: string }) {
  const R = await readers();
  const n = bakuNow(), today = ymd(n), nowMin = toMin(n.toISOString().slice(11, 16));
  const from = !a.date_from || a.date_from < today ? today : a.date_from;
  let to = a.date_to && a.date_to >= from ? a.date_to : from;
  if (to > addDays(from, 13)) to = addDays(from, 13);
  const names = (a.readers?.length ? a.readers : Object.keys(R)).filter((x) => R[x]);
  if (!names.length) return { result: "Oxuyan tapılmadı." };
  const c = await calendar(names.map((x) => R[x].id), from, to);
  const out: Record<string, Record<string, string[]>> = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const name of names) {
      const free = daySlots({ date: d, name, reader: R[name], ...c, today, nowMin, lead: 60 })   // offered: not earlier than 1 h from now
        .filter((t) => !(a.part_of_day === "morning" && toMin(t) >= 13 * 60) && !(a.part_of_day === "evening" && toMin(t) < 15 * 60));
      if (free.length) (out[`${d} (${WD_AZ[isoDow(d)]})`] ??= {})[`${name} ${R[name].price}₼`] = free.slice(0, 8);
    }
  }
  return Object.keys(out).length ? out : { result: "Bu aralıqda boş vaxt yoxdur — başqa tarixləri yoxla." };
}

async function bookAppointment(conv: Conv, a: { reader: string; date: string; time: string; name: string; place: string; note?: string; phone?: string }) {
  const R = await readers();
  const n = bakuNow(), today = ymd(n);
  let free: string[] | null = null;
  const r = R[a.reader];
  if (r && typeof a.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.date)) {
    const c = await calendar([r.id], a.date, a.date);
    free = daySlots({ date: a.date, name: a.reader, reader: r, ...c, today, nowMin: toMin(n.toISOString().slice(11, 16)), lead: 0 });
  }
  const bad = bookingError(a, R, free, today);
  if (bad) return { ok: false, error: bad };
  if (conv.channel === "test") { // dry run: never touch the real calendar
    await db.from("bot_messages").insert({ conv_id: conv.id, dir: "note", text: `TEST-BOOK ${a.reader} ${a.date} ${a.time} ${a.place}` });
    return { ok: true, booked: { reader: a.reader, date: a.date, weekday: WD_AZ[isoDow(a.date)], time: a.time, price: r.price, place: a.place } };
  }
  const phone = conv.channel === "wa" ? "+" + conv.external_id : (a.phone ?? "");
  if (!phone) return { ok: false, error: "Telefon nömrəsi lazımdır — müştəridən WhatsApp nömrəsini soruş." };
  const p9 = phone.replace(/\D/g, "").slice(-9);
  const { data: ex } = await db.from("appts").select("date,time,status,phone").gte("date", today).neq("status", "cancel").ilike("phone", `%${p9.slice(-7)}%`);
  const dup = (ex ?? []).find((x) => (x.phone ?? "").replace(/\D/g, "").endsWith(p9));
  if (dup) return { ok: false, error: `Bu nömrəyə artıq qəbul var: ${dup.date} ${dup.time}. Dublikat etmə, escalate_to_human çağır.` };
  const place = ["ofis", "onlayn", "unvan"].includes(a.place) ? a.place : "ofis";
  const note = `Bot · ${conv.channel === "wa" ? "WhatsApp" : conv.channel} · ${r.price}₼${a.note ? " · " + a.note : ""}`.slice(0, 300);
  const { error } = await db.from("appts").insert({
    reader_id: r.id, date: a.date, time: a.time, duration: SESSION, name: a.name.trim().slice(0, 80), phone,
    price: 0, status: "wait", note, place, service: "Ruqya", created_by: AGENT_ID,
  });
  if (error) return { ok: false, error: /tutulub|23505/.test(error.message + error.code) ? "Bu saat artıq tutulub — get_free_slots ilə başqa 2 vaxt təklif et." : error.message };
  await db.from("bot_messages").insert({ conv_id: conv.id, dir: "note", text: `BOOKED ${a.reader} ${a.date} ${a.time} ${place}` });
  return { ok: true, booked: { reader: a.reader, date: a.date, weekday: WD_AZ[isoDow(a.date)], time: a.time, price: r.price, place } };
}

async function escalate(conv: Conv, a: { reason: string; urgent?: boolean }) {
  await db.from("bot_conversations").update({ needs_human: true, human_note: String(a.reason ?? "").slice(0, 500) }).eq("id", conv.id);
  await db.from("bot_messages").insert({ conv_id: conv.id, dir: "note", text: `ESCALATE${a.urgent ? " URGENT" : ""}: ${a.reason}` });
  const owner = await cfg("OWNER_WA");
  if (owner && conv.channel === "wa") {
    await waSend(owner, `${a.urgent ? "🚨 " : ""}Bot: müştəri +${conv.external_id} (${conv.name ?? ""}) — ${a.reason}`).catch(() => {});
  }
  return { ok: true };
}

const tools = (names: string[]) => [
  {
    name: "get_free_slots",
    description: "Mərkəz təqvimindən boş seans vaxtlarını qaytarır (90 dəq). Tarixləri YYYY-MM-DD yaz. Ən çox 14 gün.",
    input_schema: {
      type: "object",
      properties: {
        date_from: { type: "string" }, date_to: { type: "string" },
        readers: { type: "array", items: { type: "string", enum: names } },
        part_of_day: { type: "string", enum: ["morning", "evening", "any"] },
      },
      required: ["date_from"],
    },
  },
  {
    name: "book_appointment",
    description: "Müştərini təqvimə yazır. Yalnız müştəri konkret gün, saat, oxuyan və qiymətə açıq razılıq verəndən sonra çağır.",
    input_schema: {
      type: "object",
      properties: {
        reader: { type: "string", enum: names },
        date: { type: "string" }, time: { type: "string", description: "HH:MM" },
        name: { type: "string" }, place: { type: "string", enum: ["ofis", "onlayn"] },
        note: { type: "string", description: "qısa: ölkə, neçə nəfər; diaqnoz yazma" },
        phone: { type: "string", description: "yalnız WhatsApp olmayan kanal üçün" },
      },
      required: ["reader", "date", "time", "name", "place"],
    },
  },
  {
    name: "escalate_to_human",
    description: "Söhbəti canlı əməkdaşa ötürür (təhlükə, uşaq, şikayət, ləğv/köçürmə, hicama/masaj, əmin olmadığın hal).",
    input_schema: { type: "object", properties: { reason: { type: "string" }, urgent: { type: "boolean" } }, required: ["reason"] },
  },
];

// ---------- conversation ----------
type Conv = { id: string; channel: string; external_id: string; name: string | null; paused: boolean };

async function getConv(channel: string, ext: string, name?: string): Promise<Conv> {
  await db.from("bot_conversations").upsert({ channel, external_id: ext }, { onConflict: "channel,external_id", ignoreDuplicates: true });
  const { data: c, error } = await db.from("bot_conversations").select().eq("channel", channel).eq("external_id", ext).single();
  if (error || !c) throw new Error("conv: " + (error?.message ?? "missing"));
  if (name && !c.name) await db.from("bot_conversations").update({ name }).eq("id", c.id);
  return { ...c, name: c.name ?? name ?? null };
}

async function claude(system: string, messages: unknown[], names: string[]) {
  const key = env("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set (Edge Function secret)");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: await cfg("ANTHROPIC_MODEL", "claude-sonnet-5-5"), max_tokens: 1024, system, tools: tools(names), messages }),
  });
  if (!r.ok) throw new Error("Claude API " + r.status + ": " + (await r.text()).slice(0, 300));
  return await r.json();
}

async function think(conv: Conv): Promise<string> {
  const { data: hist } = await db.from("bot_messages").select("dir,text").eq("conv_id", conv.id).neq("dir", "note").order("at", { ascending: false }).limit(40);
  const msgs: { role: string; content: any }[] = [];
  for (const m of (hist ?? []).reverse()) {
    const role = m.dir === "in" ? "user" : "assistant";
    if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += "\n" + m.text;
    else msgs.push({ role, content: m.text });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length) return "";
  const names = Object.keys(await readers());
  const n = bakuNow(), today = ymd(n);
  const system = ((await setting("system_prompt")) ?? "")
    .replace("{channel}", conv.channel === "wa" ? "WhatsApp (номер клиента известен)" : conv.channel)
    .replace("{today}", today).replace("{weekday}", WD_AZ[isoDow(today)]).replace("{now}", n.toISOString().slice(11, 16))
    + (conv.name ? `\nИмя клиента в профиле: ${conv.name}.` : "");
  for (let step = 0; step < 6; step++) {
    const res = await claude(system, msgs, names);
    msgs.push({ role: "assistant", content: res.content });
    const uses = res.content.filter((b: any) => b.type === "tool_use");
    if (res.stop_reason !== "tool_use" || !uses.length) {
      return res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n").trim();
    }
    const results: unknown[] = [];
    for (const u of uses) {
      let out: unknown;
      try {
        out = u.name === "get_free_slots" ? await getFreeSlots(u.input)
          : u.name === "book_appointment" ? await bookAppointment(conv, u.input)
          : u.name === "escalate_to_human" ? await escalate(conv, u.input) : { error: "unknown tool" };
      } catch (e) { out = { error: String(e) }; }
      results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out) });
    }
    msgs.push({ role: "user", content: results });
  }
  return "";
}

// ---------- WhatsApp ----------
async function waSend(to: string, body: string) {
  const r = await fetch(`https://graph.facebook.com/${await cfg("WA_GRAPH_VERSION", "v23.0")}/${await cfg("WA_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WA_TOKEN")}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: body.slice(0, 4000) } }),
  });
  if (!r.ok) throw new Error("WA send " + r.status + ": " + (await r.text()).slice(0, 300));
  return (await r.json())?.messages?.[0]?.id as string | undefined;
}
async function waRead(id: string) {
  await fetch(`https://graph.facebook.com/${await cfg("WA_GRAPH_VERSION", "v23.0")}/${await cfg("WA_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WA_TOKEN")}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: id }),
  }).catch(() => {});
}

// equal-time comparison of two strings (the webhook signature, the admin token)
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

async function verifySig(req: Request, raw: string) {
  const secret = env("WA_APP_SECRET");
  if (!secret) return false; // never accept unsigned webhooks
  const sig = req.headers.get("x-hub-signature-256") ?? "";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  return same(sig, "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join(""));
}

function waText(m: Record<string, any>): string {
  switch (m.type) {
    case "text": return m.text?.body ?? "";
    case "button": return m.button?.text ?? "";
    case "interactive": return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
    case "audio": return "[müştəri səsli mesaj göndərdi — dinləmək mümkün deyil]";
    case "image": return "[şəkil göndərdi]" + (m.image?.caption ? " " + m.image.caption : "");
    case "video": return "[video göndərdi]" + (m.video?.caption ? " " + m.video.caption : "");
    case "location": return "[konum göndərdi]";
    default: return `[${m.type} göndərdi]`;
  }
}

async function handleWa(m: Record<string, any>, name?: string) {
  const conv = await getConv("wa", m.from, name);
  const ins = await db.from("bot_messages").insert({ conv_id: conv.id, dir: "in", text: waText(m), ext_id: "wa:" + m.id, meta: { type: m.type } }).select("id").single();
  if (ins.error) return; // duplicate delivery
  await db.from("bot_conversations").update({ last_in_at: new Date().toISOString() }).eq("id", conv.id);
  await waRead(m.id);
  if (conv.paused || (await setting("enabled")) !== "true") return;
  await new Promise((r) => setTimeout(r, 8000)); // let the client finish a burst of messages
  const { data: last } = await db.from("bot_messages").select("id").eq("conv_id", conv.id).eq("dir", "in").order("id", { ascending: false }).limit(1).single();
  if (last?.id !== ins.data.id) return; // a newer message will answer
  const reply = await think(conv);
  for (const part of reply.split(/\n-{3,}\n/).map((s) => s.trim()).filter(Boolean)) {
    const id = await waSend(m.from, part);
    await db.from("bot_messages").insert({ conv_id: conv.id, dir: "out", text: part, ext_id: id ? "wa:" + id : null });
  }
  await db.from("bot_conversations").update({ last_out_at: new Date().toISOString() }).eq("id", conv.id);
}

// ---------- HTTP ----------
async function isAdmin(req: Request) {
  const t = await cfg("BOT_ADMIN_TOKEN");
  return !!t && same(req.headers.get("x-bot-admin") ?? "", t);
}
Deno.serve(async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^.*\/bot/, "") || "/";
  try {
    if (route === "/wa" && req.method === "GET") {
      const vt = await cfg("WA_VERIFY_TOKEN");
      if (vt && url.searchParams.get("hub.mode") === "subscribe" && same(url.searchParams.get("hub.verify_token") ?? "", vt)) {
        return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
      }
      return new Response("forbidden", { status: 403 });
    }
    if (route === "/wa" && req.method === "POST") {
      const raw = await req.text();
      if (!(await verifySig(req, raw))) return new Response("bad signature", { status: 401 });
      const body = JSON.parse(raw);
      const jobs: Promise<void>[] = [];
      for (const e of body.entry ?? []) for (const ch of e.changes ?? []) {
        const v = ch.value ?? {};
        const names: Record<string, string> = {};
        for (const c of v.contacts ?? []) names[c.wa_id] = c.profile?.name;
        for (const m of v.messages ?? []) jobs.push(handleWa(m, names[m.from]).catch((err) => console.error("handleWa", err)));
      }
      EdgeRuntime.waitUntil(Promise.all(jobs));
      return new Response("ok");
    }
    if (route === "/test" && req.method === "POST") {
      if (!(await isAdmin(req))) return new Response("forbidden", { status: 403 });
      const { from = "demo", text = "", name } = await req.json();
      const conv = await getConv("test", String(from), name);
      if (text) await db.from("bot_messages").insert({ conv_id: conv.id, dir: "in", text });
      const reply = await think(conv);
      if (reply) await db.from("bot_messages").insert({ conv_id: conv.id, dir: "out", text: reply });
      return Response.json({ reply });
    }
    if (route === "/slots" && req.method === "GET") {
      if (!(await isAdmin(req))) return new Response("forbidden", { status: 403 });
      return Response.json(await getFreeSlots({ date_from: url.searchParams.get("from") ?? ymd(bakuNow()), date_to: url.searchParams.get("to") ?? undefined }));
    }
    return new Response("raqi bot ok", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
