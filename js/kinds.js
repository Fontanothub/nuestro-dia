// Tipos de hábito: unidad, cuánto suma cada toque y su dibujo.
const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  water: I('<path d="M6 3h12l-1.6 17.2a1 1 0 0 1-1 .8H8.6a1 1 0 0 1-1-.8z"/><path d="M6.6 10h10.8"/>'),
  pill: I('<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M9.2 7.9l5.6 8.2"/>'),
  vitamin: I('<circle cx="12" cy="12" r="7.5"/><path d="M8.5 12h7M12 8.5v7"/>'),
  exercise: I('<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>'),
  walk: I('<path d="M8 4.5c1.6 0 2.5 1.4 2.5 3.3S9.6 12 8 12 5.5 9.8 5.5 8 6.4 4.5 8 4.5zM16 10c1.6 0 2.5 1.4 2.5 3.3s-.9 4.2-2.5 4.2-2.5-2.2-2.5-4 .9-3.5 2.5-3.5z"/><path d="M6.5 15h3M14.5 20.5h3"/>'),
  sleep: I('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  fruit: I('<path d="M12 7c-4-2-8 0-8 5s3.5 9 6 9c1 0 1.3-.5 2-.5s1 .5 2 .5c2.5 0 6-4 6-9s-4-7-8-5z"/><path d="M12 7c0-2 1-3.5 3-4"/>'),
  read: I('<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1V19c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5V20"/>'),
  meditate: I('<circle cx="12" cy="5.5" r="2"/><path d="M12 8.5v5M6 19c2-3 4-4 6-4s4 1 6 4M4.5 13.5c2.5 0 4.5-1 7.5-1s5 1 7.5 1"/>'),
  skin: I('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  other: I('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'),
};

export const KINDS = {
  water:    { label: "Agua",            unit: ["vaso", "vasos"],         viz: "glass", goal: 8,  step: 1 },
  pill:     { label: "Pastilla",        unit: ["toma", "tomas"],         viz: "caps",  goal: 1,  step: 1, btn: "Me la tomé" },
  vitamin:  { label: "Vitamina",        unit: ["toma", "tomas"],         viz: "caps",  goal: 1,  step: 1, btn: "Me la tomé" },
  exercise: { label: "Ejercicio",       unit: ["min", "min"],            viz: "ring",  goal: 30, step: 10 },
  walk:     { label: "Caminar",         unit: ["min", "min"],            viz: "ring",  goal: 30, step: 10 },
  sleep:    { label: "Dormir",          unit: ["hora", "horas"],         viz: "ring",  goal: 8,  step: 1 },
  fruit:    { label: "Fruta y verdura", unit: ["porción", "porciones"],  viz: "dots",  goal: 5,  step: 1 },
  read:     { label: "Leer",            unit: ["página", "páginas"],     viz: "ring",  goal: 20, step: 5 },
  meditate: { label: "Meditar",         unit: ["min", "min"],            viz: "ring",  goal: 10, step: 5 },
  skin:     { label: "Skincare",        unit: ["vez", "veces"],          viz: "dots",  goal: 2,  step: 1 },
  other:    { label: "Otro",            unit: ["vez", "veces"],          viz: "ring",  goal: 1,  step: 1 },
};

export const kindOf = (h) => KINDS[h.kind] || KINDS.other;
export const unit = (h, n) => kindOf(h).unit[n === 1 ? 0 : 1];
export function tapLabel(h, done) {
  if (done) return `¡Listo! +${h.step || 1}`;
  const k = kindOf(h);
  if (k.btn) return k.btn;
  const s = h.step || 1;
  return `+${s} ${k.unit[s === 1 ? 0 : 1]}`;
}

/* ---------- dibujos ---------- */
function glass(frac, key) {
  const f = Math.max(0, Math.min(1, frac)), bot = 74, h = 66 * f;
  return `<svg class="glass" viewBox="0 0 60 80" aria-hidden="true">
    <defs><clipPath id="c${key}"><path d="M8 6 L52 6 L46 76 L14 76 Z"/></clipPath></defs>
    <path class="back" d="M8 6 L52 6 L46 76 L14 76 Z"/>
    <rect class="water" clip-path="url(#c${key})" x="0" y="${bot - h + 2}" width="60" height="${h + 2}"/>
    <rect class="shine" clip-path="url(#c${key})" x="16" y="12" width="4" height="54" rx="2"/>
    <path class="wall" d="M8 6 L52 6 L46 76 L14 76 Z" stroke-linejoin="round"/></svg>`;
}
export function ring(frac, icon = "") {
  const C = 2 * Math.PI * 30, f = Math.max(0, Math.min(1, frac));
  return `<div class="ringwrap"><svg class="ringviz" viewBox="0 0 76 76" aria-hidden="true"><circle class="trk" cx="38" cy="38" r="30"/>
    <circle class="bar" cx="38" cy="38" r="30" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}" transform="rotate(-90 38 38)"/></svg>
    ${icon ? `<span class="ringicon">${icon}</span>` : ""}</div>`;
}
function caps(n, goal) {
  if (goal > 6) return ring(n / goal, ICONS.pill);
  let s = ""; for (let i = 0; i < goal; i++) s += `<span class="cap${i < n ? " on" : ""}"></span>`;
  return `<div class="caps" aria-hidden="true">${s}</div>`;
}
function dots(h, n) {
  if (h.goal > 8) return ring(n / h.goal, ICONS[h.kind] || ICONS.other);
  let s = ""; for (let i = 0; i < h.goal; i++) s += `<span class="kdot${i < n ? " on" : ""}">${ICONS[h.kind] || ICONS.other}</span>`;
  return `<div class="kdots" aria-hidden="true">${s}</div>`;
}
export function viz(h, n, key) {
  const k = kindOf(h);
  if (k.viz === "glass") return glass(n / h.goal, key);
  if (k.viz === "caps") return caps(n, h.goal);
  if (k.viz === "dots") return dots(h, n);
  return ring(n / h.goal, ICONS[h.kind] || ICONS.other);
}
