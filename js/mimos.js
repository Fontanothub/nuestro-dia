// Pestaña Mimos: cariñitos rápidos que llegan como notificación, y fechas especiales con cuenta regresiva.
import { S, $, esc, dayKey, today, parseDay, when, partner, nameOf, toast, buzz, rain, run, push, LS, hooks } from "./core.js";

export const MIMOS = {
  abrazo:   { e: "🤗", label: "Abrazo",        msg: "te mandó un abrazo" },
  beso:     { e: "😘", label: "Beso",          msg: "te mandó un beso" },
  extrano:  { e: "🥺", label: "Te extraño",    msg: "te extraña" },
  pienso:   { e: "💭", label: "Pienso en ti",  msg: "está pensando en ti" },
  maximo:   { e: "🌟", label: "Eres lo máximo", msg: "dice que eres lo máximo" },
  puedes:   { e: "💪", label: "¡Tú puedes!",   msg: "te manda ánimos: ¡tú puedes!" },
  cafecito: { e: "☕", label: "¿Cafecito?",    msg: "te invita un cafecito" },
  comemos:  { e: "🍕", label: "¿Comemos?",     msg: "pregunta: ¿comemos juntos?" },
  buendia:  { e: "☀️", label: "Buenos días",   msg: "te desea buenos días" },
  noches:   { e: "🌙", label: "Buenas noches", msg: "te desea buenas noches" },
  teamo:    { e: "❤️", label: "Te amo",        msg: "te ama" },
  cosquillas: { e: "🫶", label: "Apapacho",    msg: "te mandó un apapacho" },
};
const DKINDS = { anniversary: ["💞", "Aniversario"], birthday: ["🎂", "Cumpleaños"], plan: ["✈️", "Plan"], other: ["📌", "Otra fecha"] };

/* ---------- fechas ---------- */
export function nextOcc(d) {
  const base = parseDay(d.date), now = parseDay(today());
  if (!d.yearly) return base;
  const n = new Date(now.getFullYear(), base.getMonth(), base.getDate(), 12);
  if (n < now) n.setFullYear(n.getFullYear() + 1);
  return n;
}
export const daysUntil = (d) => Math.round((nextOcc(d) - parseDay(today())) / 864e5);
function years(d) { return nextOcc(d).getFullYear() - parseDay(d.date).getFullYear(); }
function dateLine(d) {
  const n = daysUntil(d), occ = nextOcc(d);
  const when = n === 0 ? "¡Hoy!" : n === 1 ? "Mañana" : n > 0 ? `Faltan ${n} días` : `Hace ${-n} días`;
  const yrs = d.yearly && d.kind !== "other" ? years(d) : 0;
  const extra = yrs > 0 ? (d.kind === "anniversary" ? ` · ${yrs} ${yrs === 1 ? "año" : "años"}` : d.kind === "birthday" ? ` · cumple ${yrs}` : "") : "";
  return { n, text: `${when}${extra}`, date: occ.toLocaleDateString("es", { weekday: "short", day: "numeric", month: "long", year: occ.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined }) };
}
export function datesBanner() {
  const soon = S.dates.filter((d) => { const n = daysUntil(d); return n >= 0 && n <= 1; }).sort((a, b) => daysUntil(a) - daysUntil(b));
  if (!soon.length) return "";
  return soon.map((d) => {
    const [e] = DKINDS[d.kind] || DKINDS.other, L = dateLine(d);
    return `<div class="dateban${L.n === 0 ? " today" : ""}"><span class="de">${e}</span><div><b>${L.n === 0 ? "Hoy" : "Mañana"}: ${esc(d.title)}</b><small>${esc(L.date)}${L.text.includes("·") ? " ·" + esc(L.text.split("·")[1]) : ""}</small></div></div>`;
  }).join("");
}
function together() {
  const a = S.dates.filter((d) => d.kind === "anniversary").sort((x, y) => x.date.localeCompare(y.date))[0];
  if (!a) return "";
  const days = Math.round((parseDay(today()) - parseDay(a.date)) / 864e5);
  if (days < 0) return "";
  return `<div class="together"><span>Llevan juntos</span><b>${days.toLocaleString("es")}</b><span>${days === 1 ? "día" : "días"} 💞</span></div>`;
}

/* ---------- render ---------- */
export const unseenMimos = () => {
  const seen = Number(LS.get("mimosSeen") || 0);
  return S.mimos.filter((m) => m.to_user === S.me && new Date(m.at).getTime() > seen).length;
};
export function renderMimos() {
  const p = partner(), t = today();
  const sentToday = S.mimos.filter((m) => m.from_user === S.me && dayKey(new Date(m.at)) === t).length;
  const gotToday = S.mimos.filter((m) => m.to_user === S.me && dayKey(new Date(m.at)) === t).length;
  const feed = [...S.mimos].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25).map((m) => {
    const k = MIMOS[m.kind] || { e: "💗", msg: "te mandó un mimo" }, mine = m.from_user === S.me;
    return `<li class="${mine ? "out" : "in"}"><span class="fe">${k.e}</span><span>${mine ? `Le mandaste: ${esc(k.label || "mimo")}` : `${esc(nameOf(m.from_user))} ${esc(k.msg)}`}</span><time>${esc(when(m.at))}</time></li>`;
  }).join("");
  const dates = [...S.dates].sort((a, b) => {
    const na = daysUntil(a), nb = daysUntil(b);
    return (na < 0) - (nb < 0) || (na < 0 ? nb - na : na - nb);
  }).map((d) => {
    const [e, kl] = DKINDS[d.kind] || DKINDS.other, L = dateLine(d), armed = S.ui.delArm === d.id;
    return `<li class="${L.n < 0 ? "past" : ""}"><span class="de">${e}</span><div class="dinfo"><b>${esc(d.title)}</b><small>${esc(kl)} · ${esc(L.date)}${d.yearly ? " · cada año" : ""}</small></div>
      <div class="dcount"><b>${L.n > 1 ? L.n : ""}</b><small>${esc(L.n > 1 ? "días" : L.text)}</small></div>
      <button class="del${armed ? " arm" : ""}" data-act="delDate" data-id="${d.id}" aria-label="Quitar ${esc(d.title)}">${armed ? "¿Borrar?" : "×"}</button></li>`;
  }).join("");

  $("#tab-mimos").innerHTML = `
    <header class="tabhead"><h2>Mimos</h2>${p ? `<p>Toca uno y le llega a ${esc(nameOf(p))} al instante.</p>` : "<p>Cuando tu pareja se una podrán mandarse mimos.</p>"}</header>
    ${together()}
    <div class="mimogrid">${Object.entries(MIMOS).map(([k, m]) =>
      `<button class="mimo" data-act="mimo" data-k="${k}" ${p ? "" : "disabled"}><span>${m.e}</span>${esc(m.label)}</button>`).join("")}</div>
    <div class="mimostats"><div><b>${sentToday}</b><span>enviados hoy</span></div><div><b>${gotToday}</b><span>recibidos hoy</span></div></div>
    ${feed ? `<section class="panel"><h3>Últimos mimos</h3><ul class="feed">${feed}</ul></section>` : ""}
    <section class="panel">
      <div class="row between"><h3>Fechas especiales</h3></div>
      ${dates ? `<ul class="dates">${dates}</ul>` : `<p>Agreguen su aniversario, cumpleaños o el próximo viaje para ver cuánto falta.</p>`}
      <form id="addDate" class="row end">
        <label class="field wide">¿Qué es?<input id="dTitle" maxlength="60" placeholder="Ej. Nuestro aniversario" required></label>
        <label class="field">Fecha<input id="dDate" type="date" required></label>
        <label class="field">Tipo<select id="dKind">
          <option value="anniversary">Aniversario</option><option value="birthday">Cumpleaños</option>
          <option value="plan" selected>Plan o viaje</option><option value="other">Otra</option></select></label>
        <label class="check"><input type="checkbox" id="dYearly"> Se repite cada año</label>
        <button class="btn" type="submit">Agregar</button>
      </form>
    </section>`;
  LS.set("mimosSeen", String(Date.now()));
}

/* ---------- acciones ---------- */
let lastMimo = 0;
async function sendMimo(k) {
  const p = partner(), m = MIMOS[k]; if (!p || !m) return;
  if (Date.now() - lastMimo < 1500) return;
  lastMimo = Date.now();
  buzz(25); rain(m.e, 10);
  const data = await run(S.sb.from("mimos").insert({ couple_id: S.profile.couple_id, to_user: p, kind: k }).select("*").single(), "No se pudo enviar el mimo.");
  if (!data) return;
  S.mimos.push(data); hooks.render();
  toast(`${m.e} Le llegó tu ${m.label.toLowerCase()} a ${nameOf(p)}`);
  push({ type: "mimo", id: data.id });
}
export function receivedMimo(m) {
  const k = MIMOS[m.kind] || { e: "💗", msg: "te mandó un mimo" };
  rain(k.e, 22); buzz([40, 60, 40]);
  toast(`${k.e} ${nameOf(m.from_user)} ${k.msg}`);
}

export const actions = {
  mimo: (b) => sendMimo(b.dataset.k),
  delDate: async (b) => {
    const id = b.dataset.id;
    if (S.ui.delArm === id) { S.ui.delArm = null; if (await run(S.sb.from("special_dates").delete().eq("id", id))) hooks.refresh("special_dates"); }
    else { S.ui.delArm = id; hooks.render(); setTimeout(() => { if (S.ui.delArm === id) { S.ui.delArm = null; hooks.render(); } }, 4000); }
  },
};
export function bindMimos() {
  document.addEventListener("change", (e) => {
    if (e.target.id === "dKind" && ["anniversary", "birthday"].includes(e.target.value)) $("#dYearly").checked = true;
  });
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "addDate") return;
    e.preventDefault();
    const title = $("#dTitle").value.trim(), date = $("#dDate").value;
    if (!title || !date) return;
    const row = { couple_id: S.profile.couple_id, title, date, kind: $("#dKind").value, yearly: $("#dYearly").checked };
    if (await run(S.sb.from("special_dates").insert(row), "No se pudo guardar la fecha.")) {
      $("#dTitle").value = ""; toast("Fecha guardada"); hooks.refresh("special_dates");
    }
  });
}
