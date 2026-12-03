// Estado compartido y utilidades de Nuestro Día.
export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dayKey(new Date());
export const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
export const parseDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const hhmm = (iso) => new Date(iso).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
export const dayLabel = (iso) => {
  const k = dayKey(new Date(iso));
  if (k === today()) return "hoy";
  if (k === dayKey(daysAgo(1))) return "ayer";
  return new Date(iso).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" });
};
export const when = (iso) => `${dayLabel(iso)} ${hhmm(iso)}`;
export const LS = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

export const S = {
  sb: null, me: null, profile: null, couple: null, members: {},
  habits: [], taps: [], pending: new Map(), nudge: null, reactions: [],
  pet: null, petStats: null, notes: [], shop: [], expenses: [], mimos: [],
  dates: [], reminders: [],
  day: today(), loaded: false, tab: "hoy", masTab: "notas",
  ui: { delArm: null, gastosMonth: null, noteOpen: null },
};

export const partner = () => Object.keys(S.members).find((id) => id !== S.me) || null;
export const nameOf = (uid) => (uid && S.members[uid]?.nick) || (uid === S.me ? "Tú" : "Tu pareja");
export const settings = () => S.couple?.settings || {};

/* ---------- colores ---------- */
export const PALETTE = {
  azul: ["#2D63C8", "#79A6FF"], rosa: ["#D4467C", "#FF80AC"], morado: ["#7B4DD6", "#B597FF"],
  verde: ["#1E8F5E", "#5BD39A"], naranja: ["#CF5F17", "#FFA066"], turquesa: ["#0B8592", "#4FD1DD"],
  rojo: ["#C8323A", "#FF7A80"], dorado: ["#A67C00", "#F2C84B"],
};
export function isDark() {
  const t = document.documentElement.dataset.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
export function applyColors() {
  const p = partner();
  let mine = S.members[S.me]?.color || "azul";
  let theirs = (p && S.members[p]?.color) || (mine === "rosa" ? "azul" : "rosa");
  if (!PALETTE[mine]) mine = "azul";
  if (!PALETTE[theirs] || theirs === mine) theirs = mine === "rosa" ? "morado" : "rosa";
  const i = isDark() ? 1 : 0, r = document.documentElement.style;
  r.setProperty("--me", PALETTE[mine][i]);
  r.setProperty("--partner", PALETTE[theirs][i]);
}

/* ---------- avisos ---------- */
let toastT;
export function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200);
}
export const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };

export function rain(emoji, n = 18) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < n; i++) {
    const e = document.createElement("span");
    e.className = "rain"; e.textContent = emoji;
    e.style.left = Math.random() * 100 + "vw";
    e.style.animationDelay = Math.random() * 0.6 + "s";
    e.style.fontSize = 20 + Math.random() * 22 + "px";
    document.body.appendChild(e); setTimeout(() => e.remove(), 2600);
  }
}
export function burst(el) {
  for (let i = 0; i < 12; i++) {
    const b = document.createElement("span"); b.className = "burst";
    const a = (i / 12) * Math.PI * 2, r = 50 + Math.random() * 30;
    b.style.setProperty("--dx", Math.cos(a) * r + "px"); b.style.setProperty("--dy", Math.sin(a) * r + "px");
    el.appendChild(b); setTimeout(() => b.remove(), 750);
  }
}

/* ---------- red ---------- */
export async function run(q, errMsg = "No se pudo guardar. Revisa tu conexión.") {
  const { data, error } = await q;
  if (error) { console.error(error); toast(errMsg); return null; }
  return data ?? true;
}
export function push(body) { S.sb.functions.invoke("push", { body }).catch(() => {}); }

/* ---------- moneda ---------- */
export function money(n) {
  const c = settings().currency || { symbol: "$", decimals: 2 };
  const v = Number(n) || 0, d = c.decimals ?? 2;
  return `${v < 0 ? "−" : ""}${c.symbol}${Math.abs(v).toLocaleString("es", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}

/* ---------- re-render ---------- */
export const hooks = { render: () => {}, refresh: async () => {} };
