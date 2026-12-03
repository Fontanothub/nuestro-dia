// Mascota virtual: su ánimo depende de cómo van los dos hoy; crece con cada registro, mimo y caricia.
import { S, esc, partner, nameOf, dayKey, today, buzz, run, hooks } from "./core.js";
import { progress, countFor } from "./hoy.js";

export function level() {
  const st = S.petStats || { taps: 0, mimos: 0, pats: 0 };
  const xp = st.taps + st.mimos * 2 + Math.floor(st.pats / 3);
  const lv = 1 + Math.floor(Math.sqrt(xp / 8));
  const base = 8 * (lv - 1) ** 2, next = 8 * lv ** 2;
  return { lv, xp, frac: (xp - base) / (next - base), toNext: next - xp };
}

export function mood() {
  const h = new Date().getHours(), p = partner();
  const name = S.pet?.name || "Tu mascota";
  if (h >= 23 || h < 6) return { key: "sleep", label: "Durmiendo", say: "Zzz… mañana seguimos." };
  const mine = progress(S.me, S.day), theirs = p ? progress(p, S.day) : mine;
  const both = (mine + theirs) / 2;
  // ¿alguien va atrasado con el agua?
  const water = S.habits.find((x) => x.kind === "water");
  if (water && h >= 15) {
    for (const u of [S.me, p].filter(Boolean)) {
      if (countFor(u, S.day, water.id) < water.goal / 2) {
        return { key: "thirsty", label: "Con sed", say: `${u === S.me ? "¡Tú" : "¡" + nameOf(u)} vas muy atrás con el agua! 💧` };
      }
    }
  }
  if (both >= 1) return { key: "radiant", label: "Radiante", say: "¡Cumplieron todo hoy! Los quiero mucho ✨" };
  if (both >= 0.6) return { key: "happy", label: "Feliz", say: "¡Vamos bien! Ya casi." };
  if (both >= 0.3) return { key: "calm", label: "Tranquila", say: lagging(mine, theirs, p) || "Poco a poco, que todavía queda día." };
  if (h >= 18) return { key: "sad", label: "Triste", say: "Hoy casi no me han cuidado… 🥺" };
  const mimosToday = S.mimos.filter((m) => dayKey(new Date(m.at)) === today()).length;
  if (mimosToday) return { key: "calm", label: "Contenta", say: "Vi que se mandaron mimos 💕" };
  return { key: "hungry", label: "Con ganas de mimos", say: `${name} los espera. ¡A empezar el día!` };
}
function lagging(mine, theirs, p) {
  if (!p) return "";
  if (mine - theirs > 0.3) return `${nameOf(p)} va un poco atrás. ¿Le mandas un mimo?`;
  if (theirs - mine > 0.3) return `${nameOf(p)} te va ganando hoy 👀`;
  return "";
}

// Bulldog francés crema; la cara cambia con el ánimo.
const MOUTH = {
  radiant: `<path d="M-9 13q9 10 18 0z" fill="#3A2522"/><path d="M-4 16q4 7 8 0z" fill="#F08AA0"/>`,
  happy:   `<path d="M-8 13q8 7 16 0" stroke="#3A2522" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M-3 15q3 6 6 0z" fill="#F08AA0"/>`,
  calm:    `<path d="M-6 14q6 4 12 0" stroke="#3A2522" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  hungry:  `<ellipse cx="0" cy="16" rx="4" ry="3.6" fill="#3A2522"/>`,
  thirsty: `<path d="M-6 16q6 -3 12 0" stroke="#3A2522" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M-1 17q1 5 3 0z" fill="#F08AA0"/>`,
  sad:     `<path d="M-7 17q7 -6 14 0" stroke="#3A2522" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  sleep:   `<path d="M-4 14q4 2 8 0" stroke="#3A2522" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
};
function blob(m) {
  const k = m.key, closed = k === "sleep" || k === "radiant";
  const eye = (x) => closed
    ? `<path d="M${x - 6} -3q6 ${k === "sleep" ? 4 : -6} 12 0" stroke="#3A2522" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="-3" r="7.2" fill="#2A1C1A"/><circle cx="${x + 2.4}" cy="-5.6" r="2.4" fill="#fff"/><circle cx="${x - 2}" cy="-0.5" r="1" fill="#fff" opacity=".8"/>`;
  const brows = k === "sad" || k === "thirsty" ? `<path d="M-20 -10l8 -4M20 -10l-8 -4" stroke="#C9AE97" stroke-width="2" stroke-linecap="round"/>` : "";
  const paws = k === "radiant"
    ? `<g fill="#F3E6D8"><ellipse cx="-33" cy="18" rx="7" ry="9" transform="rotate(-25 -33 18)"/><ellipse cx="33" cy="18" rx="7" ry="9" transform="rotate(25 33 18)"/></g>
       <g fill="#F2B8C0"><circle cx="-34" cy="15" r="2.4"/><circle cx="34" cy="15" r="2.4"/></g>`
    : `<g fill="#EADBCB"><ellipse cx="-12" cy="45" rx="7" ry="4.5"/><ellipse cx="12" cy="45" rx="7" ry="4.5"/></g>`;
  return `<svg viewBox="-50 -52 100 104" class="blob" aria-hidden="true">
    <ellipse cx="0" cy="34" rx="25" ry="16" fill="#F3E6D8"/>
    <ellipse cx="0" cy="36" rx="15" ry="10" fill="#FBF4EC"/>
    ${paws}
    <path d="M-33 -10 Q-50 -40 -33 -51 Q-16 -46 -8 -22 Z" fill="#F3E6D8"/>
    <path d="M33 -10 Q50 -40 33 -51 Q16 -46 8 -22 Z" fill="#F3E6D8"/>
    <path d="M-30 -15 Q-42 -38 -32 -45 Q-20 -41 -14 -23 Z" fill="#F2B8C0"/>
    <path d="M30 -15 Q42 -38 32 -45 Q20 -41 14 -23 Z" fill="#F2B8C0"/>
    <ellipse cx="0" cy="2" rx="35" ry="29" fill="#F3E6D8"/>
    <path d="M-6 -24q6 4 12 0" stroke="#E3D0BD" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${brows}${eye(-14)}${eye(14)}
    <ellipse cx="0" cy="11" rx="16" ry="11" fill="#FBF4EC"/>
    <circle cx="-22" cy="9" r="5" fill="#F2B8C0" opacity=".6"/><circle cx="22" cy="9" r="5" fill="#F2B8C0" opacity=".6"/>
    <path d="M-5 4 Q0 1 5 4 Q5 9 0 10 Q-5 9 -5 4 Z" fill="#2A1C1A"/>
    <path d="M0 10v2" stroke="#3A2522" stroke-width="1.8" stroke-linecap="round"/>
    ${MOUTH[k] || MOUTH.calm}
    ${k === "sad" ? `<path d="M19 2q3.5 6 0 9q-3.5 -3 0 -9z" fill="#5AB4FF"/>` : ""}
    ${k === "thirsty" ? `<path d="M29 -14q3 5 0 7q-3 -2 0 -7z" fill="#5AB4FF"/>` : ""}
  </svg>`;
}

export function petCard() {
  const m = mood(), L = level(), name = S.pet?.name || "Sin nombre";
  const face = S.pet?.photo
    ? `<img class="petphoto m-${m.key}" alt="${esc(name)}" src="${S.pet.photo}">`
    : blob(m);
  return `<section class="pet m-${m.key}">
    <button class="petbody" data-act="pat" aria-label="Acariciar a ${esc(name)}">${face}${m.key === "sleep" ? `<span class="zzz">z<b>z</b><i>z</i></span>` : ""}</button>
    <div class="petinfo">
      <div class="petname"><b>${esc(name)}</b><span class="mood">${esc(m.label)}</span></div>
      <p class="say">${esc(m.say)}</p>
      <div class="lv"><span>Nivel ${L.lv}</span><span class="xpbar"><i style="width:${Math.round(L.frac * 100)}%"></i></span><small>${L.toNext} para el ${L.lv + 1}</small></div>
      ${!S.pet?.name ? `<button class="link left" data-act="goPet">Ponle nombre y foto</button>` : ""}
    </div></section>`;
}

let lastPat = 0;
export async function pat(el) {
  if (Date.now() - lastPat < 700) return;
  lastPat = Date.now();
  buzz(10);
  for (let i = 0; i < 5; i++) {
    const h = document.createElement("span"); h.className = "heart"; h.textContent = "💗";
    h.style.left = 20 + Math.random() * 60 + "%"; h.style.animationDelay = i * 0.08 + "s";
    el.appendChild(h); setTimeout(() => h.remove(), 1400);
  }
  el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle");
  const v = await run(S.sb.rpc("pat_pet"), "No se pudo acariciar.");
  if (v != null && S.petStats) { S.petStats.pats = v; }
}

/* ---------- foto: se reduce a 360px para guardarla ---------- */
export function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = 360, c = document.createElement("canvas"); c.width = c.height = s;
      const r = Math.min(img.width, img.height), sx = (img.width - r) / 2, sy = (img.height - r) / 2;
      c.getContext("2d").drawImage(img, sx, sy, r, r, 0, 0, s, s);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("img")); };
    img.src = url;
  });
}
export async function savePet(patch) {
  const row = { couple_id: S.profile.couple_id, ...patch, updated_at: new Date().toISOString() };
  const ok = await run(S.sb.from("pets").upsert(row, { onConflict: "couple_id" }), "No se pudo guardar la mascota.");
  if (ok) { S.pet = { ...(S.pet || {}), ...patch }; hooks.render(); }
  return ok;
}
