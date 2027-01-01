// 01.01.2027 (r8): a database as big as the real one — nine specialists, about twenty staff, 30–60 bookings a day, three-digit numbers,
// the agents' 200+ bookings a month, long names — for the checks of how things look. Same data on every run (own random numbers, fixed day).
const { seed, OWNER, AGENT, SPEC, R1, R2 } = require("./lib");
const DAY = "2027-01-20", CLOCK = DAY + "T09:10:00Z";   // a Wednesday, 13:10 in Baku
const SPECS = ["İlkin", "Əli", "Loğman", "Zeyd", "Rizvan", "Ruhanə", "Aqşin", "Tahir", "Dr. Günel"];
const AGENTS = ["Nurlana", "Asiya", "Nərmin", "Amina", "İlkin agent", "Tahirə", "Claude Agent", "Gülnarə", "Şəhriyar"];
const FIRST = ["Aynur", "Gülnarə", "Məhəmməd", "Əbülfəz", "Şəhriyar", "Nigar", "Ülviyyə", "Abdurrahman", "Xədicə", "Cavidan", "Elçin", "Zümrüd", "Səkinə", "Orxan", "Türkan", "Fatimə"];
const LAST = ["Məmmədova", "Əliyev", "Hacıbəyova", "Abdullayeva", "Şıxəliyev", "Qurbanov", "Hüseynzadə", "Cəfərova", "Rəsulzadə", "", "", "Ələkbərova"];
const uid = (p, n) => p + "0000000-0000-4000-8000-" + String(n).padStart(12, "0");
const plus = (n) => new Date(Date.parse(DAY + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function live() {
  let s = 20270101; const rnd = (n) => (s = (s * 48271) % 2147483647) % n;
  const db = seed(), at0 = "2026-11-01T08:00:00Z";
  db.readers = SPECS.map((name, i) => ({ id: i === 1 ? R1 : i === 0 ? R2 : uid("c", i), name, archived: false, created_at: "2026-11-01T00:00:0" + i + "Z", color: ["#4a7fc9", "#c9a24a", "#3f9d6b", "#b0563f", "#7b5cc4", "#c04f8a", "#2f97a3", "#8a8f3a", "#d07a2d"][i], price: 0, share: 0 }));
  db.staff = [{ id: OWNER, name: "Taleh", role: "admin", want: null, created_at: at0, hide_stats: false }, { id: uid("a", 90), name: "Menecer", role: "admin", want: null, created_at: at0, hide_stats: false }]
    .concat(AGENTS.map((name, i) => ({ id: i ? uid("a", i) : AGENT, name, role: "agent", want: null, created_at: at0, hide_stats: false })))
    .concat(SPECS.map((name, i) => ({ id: i === 1 ? SPEC : uid("d", i), name, role: "specialist", want: null, created_at: at0, hide_stats: false })));
  const ags = db.staff.filter((x) => x.role === "agent").map((x) => x.id), weight = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 6, 6, 7, 8];
  db.appts = []; let n = 0;
  for (let d = -75; d <= 24; d++) for (let r = 0; r < 9; r++) {
    let m = 600 + 30 * rnd(3); const cnt = d > 8 ? rnd(4) : 3 + rnd(5);
    for (let k = 0; k < cnt && m + 90 <= 1320; k++) {
      const dur = [60, 90, 90, 60, 120, 30][rnd(6)], q = rnd(20), st = q < 2 ? "cancel" : q === 2 ? "noshow" : "wait", pat = rnd(900);
      const sv = SPECS[r] === "Dr. Günel" ? "Dr.Günel" : r === 5 || r === 6 ? ["Hicama", "Masaj"][rnd(2)] : ["Ruqya", "Ruqya", "Ruqya", "Hicama", "Kombo", "Psixoloq"][rnd(6)];
      const w = Math.min(d, 0) - rnd(5), made = plus(w) + "T" + String(6 + rnd(3)).padStart(2, "0") + ":" + String(rnd(60)).padStart(2, "0") + ":00Z", by = rnd(25) === 0 ? [OWNER, SPEC, uid("d", r === 1 ? 0 : r)][rnd(3)] : ags[weight[rnd(19)]];
      db.appts.push({ id: uid("e", ++n), reader_id: db.readers[r].id, date: plus(d), time: String(m / 60 | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"), duration: dur, name: (FIRST[pat % 16] + " " + LAST[(pat / 16 | 0) % 12]).trim(), phone: rnd(60) ? "050 2" + String(10 + pat % 90) + " " + String(10 + (pat * 7) % 90) + " " + String(10 + (pat / 9 | 0) % 90) : "",
        price: 150, share: 0, status: st, note: rnd(7) ? "" : "Ağrıları var, ikinci dəfə gəlir; saat 14:00-dan əvvəl zəng etmək olmaz", settled: false, service: sv, confirmed: rnd(3) === 0, place: ["ofis", "ofis", "ofis", "onlayn", "unvan"][rnd(5)], follow: st === "wait" ? 0 : rnd(4), created_by: by, created_at: made, updated_at: made, ...(st === "wait" ? {} : { cancelled_by: ags[rnd(9)], cancelled_at: made }) });
      m += dur + 30 * rnd(3);
    }
  }
  for (let i = 0; i < 8; i++) db.appts.push({ ...db.appts[0], id: uid("f", i), reader_id: db.readers[i].id, date: plus(3 + i), time: "22:00", duration: 60, status: "hold", follow: 0, note: "", hold_until: plus(1) + "T12:00:00Z", name: "Rezerv " + FIRST[i], phone: "055 700 11 " + (20 + i), cancelled_by: null, cancelled_at: null });
  db.breaks = [{ id: uid("b", 1), title: "Namaz və nahar fasiləsi", start_time: "13:30", end_time: "14:00", reader_id: null, created_at: at0 }, { id: uid("b", 2), title: "Məzuniyyət", start_time: "10:00", end_time: "22:00", reader_id: uid("c", 7), date_from: plus(2), date_to: plus(6), created_at: at0 }, { id: uid("b", 3), title: "Dərs", start_time: "18:00", end_time: "19:30", reader_id: R1, days: [1, 3, 5], created_at: at0 }].map((b) => ({ days: null, date_from: null, date_to: null, skip: null, mday: null, ...b }));
  db.registrations = []; for (let i = 0; i < 260; i++) { const a = plus(-(i / 6 | 0)) + "T0" + (i % 9) + ":1" + (i % 6) + ":00Z"; db.registrations.push({ id: uid("9", i), phone: "0553" + String(100000 + i * 37), created_by: ags[i % 9], created_at: a }); }
  db.blocked_phones = [0, 1, 2].map((i) => ({ id: uid("8", i), phone: "050 777 88 0" + i, name: "Abdurrahman Hüseynzadə", note: "Üç dəfə gəlmədi, zənglərə cavab vermir", k: "05077788" + "0" + i, blocked_by: OWNER, created_at: at0 })).map((b) => ({ ...b, k: b.phone.replace(/\D/g, "").slice(-9) }));
  db.app_settings = [{ id: "svc_ban", value: { b: { [uid("c", 5)]: ["Ruqya"], [uid("c", 6)]: ["Ruqya"], [uid("c", 8)]: ["Ruqya"] } }, updated_at: at0 }, { id: "edit_grants", value: { g: { [AGENT]: [ags[1], ags[2], ags[3]], [ags[4]]: [AGENT] } }, updated_at: at0 }, { id: "brk_grants", value: { r: { [R1]: [AGENT, ags[1], ags[4], ags[6]] } }, updated_at: at0 }, { id: "reg_hide", value: {}, updated_at: at0 }];
  db.audit_log = []; for (let i = 0; i < 120; i++) { const a = db.appts[db.appts.length - 20 - i * 3]; db.audit_log.push({ id: i + 1, at: plus(-(i / 12 | 0)) + "T0" + (i % 9) + ":20:00Z", uid: a.created_by, op: ["INSERT", "UPDATE", "UPDATE"][i % 3], tbl: "appts", row_id: a.id, old: i % 3 ? { ...a, time: "10:00" } : null, new: { ...a } }); }
  for (let i = 0; i < 12; i++) { db.note_folders.push({ id: uid("7", i), owner: SPEC, name: ["Gözdəymə", "Sehr və cadu əleyhinə ayələr", "Vəsvəsə", "Mütəxəssislərarası məsləhətləşmələr"][i % 4] + (i > 3 ? " " + i : ""), created_at: at0, updated_at: at0 }); for (let k = 0; k < 9; k++) db.notes.push({ id: uid("6", i * 10 + k), owner: SPEC, folder_id: uid("7", i), title: ["Fələq surəsi", "Ayətəl-Kürsi və onun fəzilətləri haqqında qeyd", "Nas"][k % 3] + " " + k, body: "قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ\nDe: Sığınıram sübhün Rəbbinə, yaratdıqlarının şərindən", created_at: at0, updated_at: at0 }); }
  return db;
}
module.exports = { live, CLOCK, DAY, SPECS, AGENTS, FIRST, LAST };
