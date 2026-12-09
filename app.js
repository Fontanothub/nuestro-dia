import { CONFIG } from "./config.js";
import { S, $, $$, dayKey, today, daysAgo, partner, nameOf, toast, LS, applyColors, hooks } from "./js/core.js";
import { renderHoy, actions as hoyActions, bindHoy, partnerCounts, showNudge } from "./js/hoy.js";
import { renderMimos, actions as mimoActions, bindMimos, unseenMimos, receivedMimo } from "./js/mimos.js";
import { renderSuper, actions as superActions, bindSuper, pendingCount } from "./js/super.js";
import { renderGastos, actions as gastosActions, bindGastos } from "./js/gastos.js";
import { renderMas, actions as masActions, bindMas, refreshSub } from "./js/mas.js";
import { pat } from "./js/pet.js";
// supabase-js va dentro del repo (vendor/), así la app no depende de otro servidor para abrir.
const { createClient } = window.supabase;

const TABS = ["hoy", "mimos", "super", "gastos", "mas"];
const RENDER = { hoy: renderHoy, mimos: renderMimos, super: renderSuper, gastos: renderGastos, mas: renderMas };
const show = (id) => { window.__ndBooted = true; $("#rescue").hidden = true; ["#vSetup", "#vAuth", "#vJoin", "#vMain"].forEach((v) => ($(v).hidden = v !== id)); };
const setDate = () => ($("#date").textContent = new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }));

/* ---------- tema ---------- */
const savedTheme = LS.get("theme");
if (savedTheme === "light" || savedTheme === "dark") document.documentElement.dataset.theme = savedTheme;
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { applyColors(); });
setDate();

/* ---------- render que conserva lo que estás escribiendo ---------- */
function render() {
  if (!S.loaded) return;
  const panel = $(`#tab-${S.tab}`);
  const keep = {};
  $$("input[id], select[id], textarea[id]", panel).forEach((el) => {
    if (el.type === "file") return;
    keep[el.id] = el.type === "checkbox" ? { c: el.checked } : { v: el.value };
  });
  const open = {}; $$("details[id]", panel).forEach((d) => (open[d.id] = d.open));
  const f = document.activeElement, fid = panel.contains(f) && f.id ? f.id : null;
  const sel = fid && "selectionStart" in f ? [f.selectionStart, f.selectionEnd] : null;
  const scroller = $(".nbody", panel)?.scrollTop;

  try { RENDER[S.tab](); }
  catch (e) { console.error(e); window.__ndErr?.push("render " + S.tab + ": " + e.message); panel.innerHTML = `<div class="panel"><h2>Esta sección falló</h2><p>${String(e.message).replace(/[<>&]/g, "")}</p><button class="btn" onclick="ndRepair()">Reparar y recargar</button></div>`; return; }

  for (const [id, s] of Object.entries(keep)) {
    const el = panel.querySelector("#" + CSS.escape(id)); if (!el) continue;
    if ("c" in s) { if (el.dataset.act == null) el.checked = s.c; } else if (el.value !== s.v && !(el.tagName === "SELECT" && ![...el.options].some((o) => o.value === s.v))) el.value = s.v;
  }
  for (const [id, o] of Object.entries(open)) { const d = panel.querySelector("#" + CSS.escape(id)); if (d) d.open = o; }
  if (fid) { const el = panel.querySelector("#" + CSS.escape(fid)); if (el) { el.focus({ preventScroll: true }); if (sel) try { el.setSelectionRange(...sel); } catch {} } }
  if (scroller != null && $(".nbody", panel)) $(".nbody", panel).scrollTop = scroller;
  badges();
}
function badges() {
  const m = unseenMimos(), s = pendingCount();
  const bm = $("#badge-mimos"), bs = $("#badge-super");
  bm.hidden = !m || S.tab === "mimos"; bm.textContent = m;
  bs.hidden = !s; bs.textContent = s;
}
function setTab(t) {
  if (!TABS.includes(t)) t = "hoy";
  S.tab = t;
  $$(".tabpanel").forEach((p) => (p.hidden = p.id !== `tab-${t}`));
  $$(".tabbar button").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === t ? "page" : "false"));
  if (location.hash !== "#" + t) history.replaceState(null, "", "#" + t);
  window.scrollTo({ top: 0 });
  render();
}
hooks.render = render;

/* ---------- carga de datos ---------- */
const LOAD = {
  profiles: async () => { const r = await S.sb.from("profiles").select("user_id,nick,couple_id,color").eq("couple_id", S.profile.couple_id); if (!r.error) S.members = Object.fromEntries(r.data.map((x) => [x.user_id, x])); return r; },
  habits: async () => { const r = await S.sb.from("habits").select("*").order("sort"); if (!r.error) S.habits = r.data; return r; },
  taps: async () => {
    const r = await S.sb.from("taps").select("id,user_id,habit_id,day,at,amount").gte("day", dayKey(daysAgo(31))).order("at");
    if (!r.error) S.taps = r.data.concat([...S.pending.values()]); return r;
  },
  couples: async () => { const r = await S.sb.from("couples").select("id,code,settings").maybeSingle(); if (!r.error) S.couple = r.data; return r; },
  nudges: async () => { const r = await S.sb.from("nudges").select("*").eq("to_user", S.me).order("at", { ascending: false }).limit(1); if (!r.error) S.nudge = r.data[0] || null; return r; },
  pets: async () => { const r = await S.sb.from("pets").select("*").maybeSingle(); if (!r.error) S.pet = r.data; return r; },
  notes: async () => { const r = await S.sb.from("notes").select("*"); if (!r.error) S.notes = r.data; return r; },
  shop_items: async () => {
    const since = new Date(Date.now() - 14 * 864e5).toISOString();
    const r = await S.sb.from("shop_items").select("*").or(`done.eq.false,done_at.gte.${since}`); if (!r.error) S.shop = r.data; return r;
  },
  expenses: async () => { const r = await S.sb.from("expenses").select("*").order("spent_on", { ascending: false }).limit(2000); if (!r.error) S.expenses = r.data; return r; },
  mimos: async () => { const r = await S.sb.from("mimos").select("*").gte("at", new Date(Date.now() - 30 * 864e5).toISOString()).order("at"); if (!r.error) S.mimos = r.data; return r; },
  special_dates: async () => { const r = await S.sb.from("special_dates").select("*"); if (!r.error) S.dates = r.data; return r; },
  reminders: async () => { const r = await S.sb.from("reminders").select("*").eq("done", false); if (!r.error) S.reminders = r.data; return r; },
  reactions: async () => { const r = await S.sb.from("reactions").select("*").gte("day", dayKey(daysAgo(7))); if (!r.error) S.reactions = r.data; return r; },
  stats: async () => { const r = await S.sb.rpc("pet_stats"); if (!r.error) S.petStats = r.data; return r; },
};
async function loadAll() {
  const names = Object.keys(LOAD);
  const res = await Promise.all(names.map((t) => LOAD[t]().catch((error) => ({ error }))));
  const failed = names.filter((_, i) => res[i]?.error);
  failed.forEach((t, i) => console.error("load", t, res[names.indexOf(t)].error));
  // Sin lo básico no se puede mostrar nada; lo demás puede faltar y se reintenta luego.
  if (failed.some((t) => ["profiles", "habits", "taps", "couples"].includes(t))) throw res[names.indexOf(failed[0])].error;
  if (failed.length) toast("Algunas secciones no cargaron. Se reintentará solas.");
}

/* Recarga una tabla y avisa de lo nuevo que hizo la pareja. */
const queued = new Set(); let qT;
async function refresh(table) {
  if (table) queued.add(table); else Object.keys(LOAD).forEach((t) => queued.add(t));
  clearTimeout(qT);
  qT = setTimeout(async () => {
    const tables = [...queued]; queued.clear();
    if (tables.includes("taps") || tables.includes("mimos") || tables.includes("pets")) tables.push("stats");
    const p0 = partner(), before = p0 ? partnerCounts() : null;
    const seenMimo = Math.max(0, ...S.mimos.map((m) => Number(m.id) || 0));
    const seenReact = new Set(S.reactions.map((r) => `${r.id}:${r.emoji}`));
    try { await Promise.all([...new Set(tables)].filter((t) => LOAD[t]).map((t) => LOAD[t]())); } catch (e) { console.error(e); }
    const p = partner();
    if (tables.includes("taps") && p && before && p === p0) {
      const now = partnerCounts();
      for (const h of S.habits) if ((now[h.id] || 0) > (before[h.id] || 0)) {
        toast(`${nameOf(p)} registró ${h.name} (${now[h.id]}/${h.goal})`);
        requestAnimationFrame(() => document.querySelector(`.person[data-p="p"][data-h="${h.id}"]`)?.classList.add("bump"));
      }
    }
    if (tables.includes("mimos")) for (const m of S.mimos) if (Number(m.id) > seenMimo && m.to_user === S.me) receivedMimo(m);
    if (tables.includes("reactions")) for (const r of S.reactions) if (r.to_user === S.me && !seenReact.has(`${r.id}:${r.emoji}`) && r.from_user !== S.me) {
      const h = S.habits.find((x) => x.id === r.habit_id); toast(`${nameOf(r.from_user)} reaccionó ${r.emoji} a tu ${h?.name || "hábito"}`);
    }
    if (tables.includes("profiles")) applyColors();
    render(); if (S.tab === "hoy") showNudge();
  }, 200);
}
hooks.refresh = refresh;

function subscribe() {
  const cid = S.profile.couple_id;
  S.channel?.unsubscribe();
  let ch = S.sb.channel("couple-" + cid);
  for (const t of ["taps", "habits", "profiles", "pets", "notes", "shop_items", "expenses", "mimos", "special_dates", "reminders", "reactions"]) {
    ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t, filter: `couple_id=eq.${cid}` }, () => refresh(t));
  }
  ch = ch.on("postgres_changes", { event: "*", schema: "public", table: "couples", filter: `id=eq.${cid}` }, () => refresh("couples"));
  ch = ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "nudges", filter: `to_user=eq.${S.me}` }, () => refresh("nudges"));
  S.channel = ch.subscribe();
}

/* ---------- clics ---------- */
const ACTIONS = { ...hoyActions, ...mimoActions, ...superActions, ...gastosActions, ...masActions,
  pat: (b) => pat(b),
  goPet: () => { S.masTab = "mascota"; setTab("mas"); },
};
document.addEventListener("click", (e) => {
  const tb = e.target.closest(".tabbar button"); if (tb) { setTab(tb.dataset.tab); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const fn = ACTIONS[b.dataset.act]; if (fn) fn(b, e);
});
document.addEventListener("animationend", (e) => e.target.classList?.remove("bump", "shake", "wiggle"));
bindHoy(); bindMimos(); bindSuper(); bindGastos(); bindMas();
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.tab && S.loaded) setTab(e.data.tab); });

/* ---------- instalación ---------- */
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let deferredPrompt = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); deferredPrompt = e;
  const hint = $("#installHint");
  hint.innerHTML = `<b>Instala Nuestro Día</b><p>Tenla en tu pantalla de inicio como una app.</p><button class="btn" type="button" id="installBtn">Instalar</button>`;
  hint.hidden = false;
  $("#installBtn").onclick = async () => { deferredPrompt.prompt(); await deferredPrompt.userChoice; hint.hidden = true; };
});
function iosHint() {
  if (!isIOS || standalone || LS.get("iosHintClosed")) return;
  const hint = $("#installHint");
  hint.innerHTML = `<b>Instálala en tu iPhone</b><p>En Safari toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>. Ábrela desde el ícono para recibir notificaciones.</p><button class="link" type="button" id="iosClose">Entendido</button>`;
  hint.hidden = false;
  $("#iosClose").onclick = () => { hint.hidden = true; LS.set("iosHintClosed", "1"); };
}

/* ---------- cuenta y pareja ---------- */
let signup = false;
function setAuthMode() {
  $("#authTitle").textContent = signup ? "Crear cuenta" : "Entrar";
  $("#authBtn").textContent = signup ? "Crear cuenta" : "Entrar";
  $("#authToggle").textContent = signup ? "Ya tengo cuenta" : "¿Primera vez? Crear cuenta";
  $("#password").autocomplete = signup ? "new-password" : "current-password";
}
$("#authToggle").addEventListener("click", () => { signup = !signup; setAuthMode(); });
$("#vAuth").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("#email").value.trim(), password = $("#password").value, err = $("#authErr");
  err.hidden = true; $("#authBtn").disabled = true;
  const r = signup ? await S.sb.auth.signUp({ email, password }) : await S.sb.auth.signInWithPassword({ email, password });
  $("#authBtn").disabled = false;
  if (r.error) {
    err.textContent = /invalid login/i.test(r.error.message) ? "Correo o contraseña incorrectos." :
      /already registered/i.test(r.error.message) ? "Ese correo ya tiene cuenta. Toca “Ya tengo cuenta”." :
      /password/i.test(r.error.message) ? "La contraseña debe tener al menos 6 caracteres." : r.error.message;
    err.hidden = false; return;
  }
  if (!r.data.session) { err.textContent = "Te enviamos un correo para confirmar tu cuenta. Confírmala y vuelve a entrar."; err.hidden = false; signup = false; setAuthMode(); return; }
  S.me = r.data.session.user.id; loadProfile();
});
async function joinFlow(kind) {
  const nick = $("#nickJoin").value.trim(), err = $("#joinErr");
  err.hidden = true;
  if (!nick) { err.textContent = "Escribe tu nombre o apodo primero."; err.hidden = false; return; }
  const r = kind === "create"
    ? await S.sb.rpc("create_couple", { p_nick: nick })
    : await S.sb.rpc("join_couple", { p_code: $("#codeJoin").value, p_nick: nick });
  if (r.error) {
    err.textContent = /code_not_found/.test(r.error.message) ? "Ese código no existe. Revísalo con tu pareja." :
      /couple_full/.test(r.error.message) ? "Ese espacio ya tiene dos personas." : "Algo falló. Inténtalo de nuevo.";
    err.hidden = false; return;
  }
  loadProfile();
}
$("#createBtn").addEventListener("click", () => joinFlow("create"));
$("#joinBtn").addEventListener("click", () => joinFlow("join"));

async function loadProfile() {
  const { data, error } = await S.sb.from("profiles").select("*").eq("user_id", S.me).maybeSingle();
  if (error) { $("#status").hidden = false; $("#status").textContent = "No se pudo conectar. Revisa tu conexión."; return; }
  S.profile = data;
  if (!data?.couple_id) { $("#status").hidden = true; show("#vJoin"); return; }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz && data.tz !== tz) S.sb.from("profiles").update({ tz }).eq("user_id", S.me).then(() => {});
  try { await loadAll(); }
  catch (e) { console.error(e); $("#status").textContent = "No se pudieron cargar los datos. Revisa tu conexión."; return; }
  S.loaded = true;
  applyColors();
  $("#status").hidden = true; show("#vMain"); document.body.classList.add("in");
  setTab(location.hash.slice(1));
  subscribe(); iosHint(); refreshSub();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !S.loaded) return;
  if (today() !== S.day) { S.day = today(); setDate(); }
  refresh();
  if (S.channel?.state !== "joined") subscribe();
});
setInterval(() => { if (S.loaded && today() !== S.day) { S.day = today(); setDate(); render(); } }, 30000);
// Respaldo por si el tiempo real pierde algún evento.
setInterval(() => { if (S.loaded && document.visibilityState === "visible") refresh(); }, 45000);
addEventListener("hashchange", () => { const t = location.hash.slice(1); if (S.loaded && TABS.includes(t) && t !== S.tab) setTab(t); });

async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY) { $("#status").hidden = true; show("#vSetup"); return; }
  S.sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  const { data: { session } } = await S.sb.auth.getSession();
  if (!session) { $("#status").hidden = true; show("#vAuth"); return; }
  S.me = session.user.id; loadProfile();
}
start().catch((e) => { console.error(e); $("#status").textContent = "Algo falló al cargar. Cierra y vuelve a abrir la app."; });
