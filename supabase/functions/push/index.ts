// Nuestro Día · función de notificaciones (Supabase Edge Function, Deno)
// Con sesión:  "nudge" | "mimo" | "reaction" (avisan a la pareja) y "test" (a uno mismo).
// Con x-cron-secret: "reminders" (cada 5 min): horas de hábitos, insistencia, recordatorios y fechas especiales.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? "mailto:nuestro-dia@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Msg = { title: string; body: string; tag?: string; url?: string };

const MIMOS: Record<string, [string, string]> = {
  abrazo: ["🤗", "te mandó un abrazo"], beso: ["😘", "te mandó un beso"], extrano: ["🥺", "te extraña"],
  pienso: ["💭", "está pensando en ti"], maximo: ["🌟", "dice que eres lo máximo"], puedes: ["💪", "te manda ánimos: ¡tú puedes!"],
  cafecito: ["☕", "te invita un cafecito"], comemos: ["🍕", "pregunta: ¿comemos juntos?"], buendia: ["☀️", "te desea buenos días"],
  noches: ["🌙", "te desea buenas noches"], teamo: ["❤️", "te ama"], cosquillas: ["🫶", "te mandó un apapacho"],
};

async function sendTo(userId: string, msg: Msg) {
  const { data: subs } = await db.from("push_subs").select("*").eq("user_id", userId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(msg),
        { TTL: 60 * 60 * 6 },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      else console.error("push error", code, String(e));
    }
  }
  return sent;
}

async function userFrom(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  return data.user ?? null;
}
const nick = async (uid: string) => (await db.from("profiles").select("nick").eq("user_id", uid).maybeSingle()).data?.nick || "Tu pareja";
const recent = (iso: string) => Date.now() - new Date(iso).getTime() < 5 * 60e3;

function localParts(tz: string, now: Date): { day: string; minutes: number } {
  try {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
  } catch {
    return localParts("UTC", now);
  }
}
const addDays = (day: string, n: number) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Reclama un envío una sola vez (por persona, cosa, día y momento). */
async function claim(user_id: string, habit_id: string, day: string, slot: string) {
  const { data } = await db.from("reminder_log")
    .upsert({ user_id, habit_id, day, slot }, { onConflict: "user_id,habit_id,day,slot", ignoreDuplicates: true }).select();
  return !!data?.length;
}

async function reminders() {
  const now = new Date();
  let sent = 0;
  const { data: people } = await db.from("profiles").select("user_id,couple_id,tz").not("couple_id", "is", null);
  const tzOf = (uid: string) => people?.find((p) => p.user_id === uid)?.tz || "UTC";
  const members = (cid: string) => (people ?? []).filter((p) => p.couple_id === cid);

  // 1) Horas de hábitos (+ insistencia a los 30 y 60 min)
  const { data: habits } = await db.from("habits").select("*").neq("remind_at", "{}");
  for (const h of habits ?? []) {
    for (const u of members(h.couple_id).filter((p) => !h.for_user || h.for_user === p.user_id)) {
      const { day, minutes } = localParts(u.tz || "UTC", now);
      for (const slot of h.remind_at as string[]) {
        const m = /^(\d{2}):(\d{2})$/.exec(slot); if (!m) continue;
        const diff = minutes - (Number(m[1]) * 60 + Number(m[2]));
        const wave = diff >= 0 && diff < 15 ? 0 : h.insist && diff >= 30 && diff < 45 ? 1 : h.insist && diff >= 60 && diff < 75 ? 2 : -1;
        if (wave < 0) continue;
        if (!(await claim(u.user_id, h.id, day, `${slot}#${wave}`))) continue;
        const { data: rows } = await db.from("taps").select("amount").eq("user_id", u.user_id).eq("habit_id", h.id).eq("day", day);
        const n = (rows ?? []).reduce((a, r) => a + (r.amount || 1), 0);
        if (n >= h.goal) continue;
        const body = wave === 0
          ? (h.goal > 1 ? `Llevas ${n} de ${h.goal} hoy.` : "Todavía no lo registras hoy.")
          : wave === 1 ? "¿Ya? Todavía no aparece registrado 👀" : "Último aviso: no te olvides 🙏";
        sent += await sendTo(u.user_id, { title: wave ? `${h.name}: ¿ya?` : `Hora de: ${h.name}`, body, tag: `rem-${h.id}`, url: "./#hoy" });
      }
    }
  }

  // 2) Recordatorios propios
  const { data: rems } = await db.from("reminders").select("*").eq("done", false).lte("due_at", now.toISOString());
  for (const r of rems ?? []) {
    if (r.sent_at && new Date(r.sent_at) >= new Date(r.due_at)) continue;
    if (now.getTime() - new Date(r.due_at).getTime() > 6 * 3600e3 && r.repeat === "none") { // muy viejo: no molestar
      await db.from("reminders").update({ sent_at: now.toISOString() }).eq("id", r.id); continue;
    }
    const targets = r.for_user ? [r.for_user] : members(r.couple_id).map((p) => p.user_id);
    const from = r.created_by && targets.length === 1 && r.created_by !== targets[0] ? ` (de ${await nick(r.created_by)})` : "";
    for (const t of targets) sent += await sendTo(t, { title: "Recordatorio", body: r.text + from, tag: `r-${r.id}`, url: "./#hoy" });
    const patch: Record<string, unknown> = { sent_at: now.toISOString() };
    if (r.repeat !== "none") {
      const d = new Date(r.due_at);
      while (d <= now) {
        if (r.repeat === "daily") d.setUTCDate(d.getUTCDate() + 1);
        else if (r.repeat === "weekly") d.setUTCDate(d.getUTCDate() + 7);
        else d.setUTCMonth(d.getUTCMonth() + 1);
      }
      patch.due_at = d.toISOString();
    }
    await db.from("reminders").update(patch).eq("id", r.id);
  }

  // 3) Fechas especiales: aviso a las 9:00 el día anterior y el mismo día
  const { data: dates } = await db.from("special_dates").select("*");
  for (const d of dates ?? []) {
    for (const u of members(d.couple_id)) {
      const { day, minutes } = localParts(u.tz || "UTC", now);
      if (minutes < 9 * 60 || minutes >= 9 * 60 + 15) continue;
      const md = d.date.slice(5), tomorrow = addDays(day, 1);
      const isToday = d.yearly ? day.slice(5) === md : day === d.date;
      const isTomorrow = d.yearly ? tomorrow.slice(5) === md : tomorrow === d.date;
      if (!isToday && !isTomorrow) continue;
      if (!(await claim(u.user_id, d.id, day, isToday ? "date-0" : "date-1"))) continue;
      const e = d.kind === "anniversary" ? "💞" : d.kind === "birthday" ? "🎂" : d.kind === "plan" ? "✈️" : "📌";
      sent += await sendTo(u.user_id, { title: `${e} ${isToday ? "Hoy" : "Mañana"}: ${d.title}`, body: isToday ? "¡Que lo disfruten!" : "Para que lo tengan presente 💕", tag: `d-${d.id}`, url: "./#mimos" });
    }
  }

  const old = new Date(now.getTime() - 3 * 864e5).toISOString().slice(0, 10);
  await db.from("reminder_log").delete().lt("day", old);
  return { sent };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: { type?: string; id?: number } = {};
  try { body = await req.json(); } catch { /* vacío */ }

  if (body.type === "reminders") {
    if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "forbidden" }, 403);
    return json(await reminders());
  }

  const user = await userFrom(req);
  if (!user) return json({ error: "not_signed_in" }, 401);

  if (body.type === "test") {
    return json({ sent: await sendTo(user.id, { title: "Nuestro Día", body: "¡Las notificaciones funcionan!", tag: "test" }) });
  }

  if (body.type === "nudge" && body.id) {
    const { data: n } = await db.from("nudges").select("*").eq("id", body.id).maybeSingle();
    if (!n || n.from_user !== user.id || !recent(n.at)) return json({ error: "not_found" }, 404);
    const habit = n.habit_id ? (await db.from("habits").select("name").eq("id", n.habit_id).maybeSingle()).data : null;
    return json({ sent: await sendTo(n.to_user, {
      title: `${await nick(n.from_user)} te recuerda`, body: habit?.name ? `${habit.name} 💕` : "Tienes algo pendiente 💕",
      tag: `nudge-${n.habit_id ?? "x"}`, url: "./#hoy" }) });
  }

  if (body.type === "mimo" && body.id) {
    const { data: m } = await db.from("mimos").select("*").eq("id", body.id).maybeSingle();
    if (!m || m.from_user !== user.id || !recent(m.at)) return json({ error: "not_found" }, 404);
    const [e, txt] = MIMOS[m.kind] ?? ["💗", "te mandó un mimo"];
    return json({ sent: await sendTo(m.to_user, { title: `${e} ${await nick(m.from_user)}`, body: txt, tag: `mimo-${m.id}`, url: "./#mimos" }) });
  }

  if (body.type === "reaction" && body.id) {
    const { data: r } = await db.from("reactions").select("*").eq("id", body.id).maybeSingle();
    if (!r || r.from_user !== user.id || !recent(r.at)) return json({ error: "not_found" }, 404);
    const habit = (await db.from("habits").select("name").eq("id", r.habit_id).maybeSingle()).data;
    return json({ sent: await sendTo(r.to_user, {
      title: `${r.emoji} ${await nick(r.from_user)}`, body: `Reaccionó a tu ${habit?.name ?? "registro"}`,
      tag: `react-${r.habit_id}`, url: "./#hoy" }) });
  }

  return json({ error: "bad_request" }, 400);
});
