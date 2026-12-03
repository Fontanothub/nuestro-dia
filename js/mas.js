// Pestaña Más: notas compartidas, recordatorios, mascota, personalizar y ajustes.
import { S, $, esc, dayKey, today, when, hhmm, partner, nameOf, toast, run, settings, PALETTE, applyColors, LS, money, hooks } from "./core.js";
import { CONFIG } from "../config.js";
import { resizePhoto, savePet, level } from "./pet.js";

const SUB = { notas: "Notas", recordatorios: "Recordatorios", mascota: "Mascota", personalizar: "Personalizar", ajustes: "Ajustes" };
const REPEAT = { none: "Una vez", daily: "Cada día", weekly: "Cada semana", monthly: "Cada mes" };
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

/* ---------- recordatorios en Hoy ---------- */
const forMe = (r) => !r.for_user || r.for_user === S.me;
export function reminderCard() {
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const list = S.reminders.filter((r) => !r.done && forMe(r) && new Date(r.due_at) <= end)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
  if (!list.length) return "";
  return `<section class="panel remcard"><h3>Pendientes de hoy</h3><ul class="rems">${list.map(remItem).join("")}</ul></section>`;
}
function remItem(r) {
  const late = new Date(r.due_at) < new Date();
  const who = r.for_user ? (r.for_user === S.me ? "para ti" : "para " + nameOf(r.for_user)) : "para los dos";
  return `<li class="${late ? "late" : ""}"><button class="chk" data-act="remDone" data-id="${r.id}" aria-label="Hecho: ${esc(r.text)}"><span></span></button>
    <div class="rinfo"><b>${esc(r.text)}</b><small>${esc(when(r.due_at))} · ${esc(who)}${r.repeat !== "none" ? " · " + REPEAT[r.repeat].toLowerCase() : ""}${r.created_by && r.created_by !== S.me ? " · de " + esc(nameOf(r.created_by)) : ""}</small></div>
    <button class="x" data-act="remDel" data-id="${r.id}" aria-label="Borrar">×</button></li>`;
}

/* ---------- render ---------- */
export function renderMas() {
  const t = S.masTab;
  const nav = `<nav class="subnav" aria-label="Secciones">${Object.entries(SUB).map(([k, l]) =>
    `<button class="${k === t ? "on" : ""}" data-act="masTab" data-k="${k}">${l}</button>`).join("")}</nav>`;
  const body = { notas, recordatorios, mascota, personalizar, ajustes }[t]();
  $("#tab-mas").innerHTML = nav + body;
  if (t === "ajustes") pushStatus();
  if (t === "notas" && S.ui.noteOpen) { const ta = $("#nBody"); if (ta) autosize(ta); }
}

function notas() {
  const open = S.ui.noteOpen && S.notes.find((n) => n.id === S.ui.noteOpen);
  if (open) {
    return `<section class="panel noteed">
      <div class="row between"><button class="btn soft sm" data-act="noteClose">‹ Notas</button>
        <span class="row"><button class="btn soft sm" data-act="notePin" data-id="${open.id}">${open.pinned ? "Desfijar" : "Fijar arriba"}</button>
        <button class="btn soft sm danger${S.ui.delArm === open.id ? " arm" : ""}" data-act="noteDel" data-id="${open.id}">${S.ui.delArm === open.id ? "¿Borrar?" : "Borrar"}</button></span></div>
      <input id="nTitle" class="ntitle" maxlength="120" placeholder="Título" value="${esc(open.title)}">
      <textarea id="nBody" class="nbody" maxlength="20000" placeholder="Escribe aquí… (los dos pueden editar)">${esc(open.body)}</textarea>
      <small class="muted" id="nState">Editado por ${esc(nameOf(open.updated_by))} · ${esc(when(open.updated_at))}</small>
    </section>`;
  }
  const list = [...S.notes].sort((a, b) => (b.pinned - a.pinned) || b.updated_at.localeCompare(a.updated_at));
  return `<header class="tabhead"><h2>Notas</h2><p>Ideas, planes, pelis por ver… las editan los dos.</p></header>
    <button class="btn" data-act="noteNew">Nueva nota</button>
    ${list.length ? `<div class="notes">${list.map((n) => `<button class="notecard${n.pinned ? " pinned" : ""}" data-act="noteOpen" data-id="${n.id}">
      <b>${n.pinned ? "📌 " : ""}${esc(n.title || "Sin título")}</b><span>${esc(n.body.slice(0, 140) || "Vacía")}</span>
      <small>${esc(nameOf(n.updated_by))} · ${esc(when(n.updated_at))}</small></button>`).join("")}</div>`
      : `<div class="empty"><strong>Sin notas todavía</strong>Crea la primera: por ejemplo “Películas por ver”.</div>`}`;
}

function recordatorios() {
  const p = partner();
  const list = S.reminders.filter((r) => !r.done).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0);
  const local = `${dayKey(d)}T${String(d.getHours()).padStart(2, "0")}:00`;
  return `<header class="tabhead"><h2>Recordatorios</h2><p>Llegan como notificación a la hora que elijas.</p></header>
    <form id="addRem" class="panel row end">
      <label class="field wide">¿Qué hay que recordar?<input id="rText" maxlength="120" placeholder="Ej. Pagar la luz" required></label>
      <label class="field">Cuándo<input id="rWhen" type="datetime-local" value="${local}" required></label>
      <label class="field">Para<select id="rFor"><option value="me">Mí</option>${p ? `<option value="partner">${esc(nameOf(p))}</option><option value="both">Los dos</option>` : ""}</select></label>
      <label class="field">Repetir<select id="rRepeat">${Object.entries(REPEAT).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
      <button class="btn" type="submit">Guardar</button>
    </form>
    ${list.length ? `<section class="panel"><h3>Próximos</h3><ul class="rems">${list.map(remItem).join("")}</ul></section>`
      : `<div class="empty"><strong>Sin recordatorios</strong>Agrega uno arriba, para ti o para tu pareja.</div>`}
    ${window.Notification?.permission !== "granted" ? `<p class="muted">Para recibirlos, activa las notificaciones en Más → Ajustes.</p>` : ""}`;
}

function mascota() {
  const L = level(), st = S.petStats || { taps: 0, mimos: 0, pats: 0, days: 0 };
  return `<header class="tabhead"><h2>Mascota</h2><p>Es de los dos. Crece con cada registro, mimo y caricia.</p></header>
    <section class="panel petedit">
      <div class="petpreview">${S.pet?.photo ? `<img alt="" src="${S.pet.photo}">` : `<span>Sin foto</span>`}</div>
      <label class="btn soft" for="petFile">${S.pet?.photo ? "Cambiar foto" : "Subir foto"}</label>
      <input id="petFile" type="file" accept="image/*" hidden>
      ${S.pet?.photo ? `<button class="link" data-act="petPhotoRm">Quitar foto y usar el dibujo</button>` : ""}
      <form id="petName" class="row"><input id="pName" maxlength="24" placeholder="Nombre de la mascota" value="${esc(S.pet?.name || "")}"><button class="btn" type="submit">Guardar</button></form>
    </section>
    <section class="panel"><h3>Nivel ${L.lv}</h3>
      <ul class="stats"><li><b>${st.taps}</b><span>registros</span></li><li><b>${st.mimos}</b><span>mimos</span></li><li><b>${st.pats}</b><span>caricias</span></li><li><b>${st.days}</b><span>días activos</span></li></ul>
      <p>Le faltan ${L.toNext} puntos para subir de nivel. Cada registro da 1 punto, cada mimo 2 y cada 3 caricias 1.</p></section>`;
}

function personalizar() {
  const mine = S.members[S.me]?.color || "azul", p = partner(), cur = settings().currency || { symbol: "$", decimals: 2 };
  const theme = LS.get("theme") || "auto";
  const sym = ["$", "€", "S/", "Q", "Bs", "₡", "R$", "£"];
  return `<header class="tabhead"><h2>Personalizar</h2></header>
    <section class="panel"><h3>Tu color</h3><p>${p ? `${esc(nameOf(p))} también te verá con este color.` : "Así te verá tu pareja."}</p>
      <div class="swatches">${Object.entries(PALETTE).map(([k, [l, d]]) =>
        `<button class="sw${k === mine ? " on" : ""}" data-act="color" data-k="${k}" style="--l:${l};--d:${d}" aria-label="${k}"><span></span>${k}</button>`).join("")}</div></section>
    <section class="panel"><h3>Tema</h3><div class="seg">${[["auto", "Automático"], ["light", "Claro"], ["dark", "Oscuro"]].map(([k, l]) =>
      `<button class="${theme === k ? "on" : ""}" data-act="theme" data-k="${k}">${l}</button>`).join("")}</div><p>Se guarda en este teléfono.</p></section>
    <section class="panel"><h3>Moneda</h3>
      <div class="seg wrap">${sym.map((s) => `<button class="${cur.symbol === s ? "on" : ""}" data-act="currency" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <label class="check"><input type="checkbox" data-act="decimals" ${cur.decimals === 0 ? "" : "checked"}> Usar centavos</label>
      <p>Ejemplo: ${money(1234.5)}</p></section>`;
}

function ajustes() {
  return `<header class="tabhead"><h2>Ajustes</h2></header>
    <section class="panel">
      <div class="setrow"><div><b>Notificaciones</b><p id="pushState">—</p></div>
        <div class="row"><button class="btn" type="button" data-act="pushOn" id="pushBtn">Activar</button>
        <button class="btn soft" type="button" data-act="pushTest" id="pushTest" hidden>Probar</button></div></div>
      <form class="setrow" id="nickForm"><label class="field wide">Tu apodo<input id="nickEdit" maxlength="24" value="${esc(S.members[S.me]?.nick || "")}"></label>
        <button class="btn soft" type="submit">Guardar</button></form>
      <div class="setrow"><div><b>Código de pareja</b><p>${esc(S.couple?.code || "—")}</p></div>
        <button class="btn soft" type="button" data-act="logout">Cerrar sesión</button></div>
    </section>`;
}

function autosize(ta) { ta.style.height = "auto"; ta.style.height = Math.max(240, ta.scrollHeight + 4) + "px"; }

/* ---------- notificaciones ---------- */
const b64ToBytes = (b64) => {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
async function saveSub(sub) {
  const j = sub.toJSON();
  await S.sb.from("push_subs").upsert({ endpoint: j.endpoint, user_id: S.me, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" });
}
export async function pushStatus() {
  const st = $("#pushState"), btn = $("#pushBtn"), test = $("#pushTest");
  if (!st) return;
  test.hidden = true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    st.textContent = isIOS && !standalone ? "En iPhone primero instala la app: Compartir → Agregar a pantalla de inicio, y ábrela desde el ícono." : "Este navegador no permite notificaciones.";
    btn.hidden = true; return;
  }
  if (Notification.permission === "denied") { st.textContent = "Las bloqueaste. Actívalas en los ajustes del teléfono para esta app."; btn.hidden = true; return; }
  btn.hidden = false;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub && Notification.permission === "granted") {
    st.textContent = "Activadas en este dispositivo."; btn.textContent = "Reactivar"; test.hidden = false; saveSub(sub);
  } else { st.textContent = "Recibe recordatorios, mimos y avisos de tu pareja."; btn.textContent = "Activar"; }
}
// Mantiene la suscripción al día cada vez que se abre la app.
export async function refreshSub() {
  try {
    if (!("serviceWorker" in navigator) || window.Notification?.permission !== "granted") return;
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) saveSub(sub);
  } catch {}
}

/* ---------- acciones ---------- */
let noteT, noteSaving = Promise.resolve();
function queueNoteSave() {
  clearTimeout(noteT);
  const st = $("#nState"); if (st) st.textContent = "Guardando…";
  noteT = setTimeout(async () => {
    const id = S.ui.noteOpen, n = S.notes.find((x) => x.id === id); if (!n) return;
    const patch = { title: $("#nTitle").value, body: $("#nBody").value, updated_by: S.me, updated_at: new Date().toISOString() };
    Object.assign(n, patch);
    await noteSaving;
    noteSaving = run(S.sb.from("notes").update(patch).eq("id", id), "No se pudo guardar la nota.").then((ok) => {
      const s = $("#nState"); if (s && ok) s.textContent = `Guardado · ${hhmm(patch.updated_at)}`;
    });
  }, 600);
}
async function flushNote() { if (noteT) { clearTimeout(noteT); noteT = null; } await noteSaving; }

export const actions = {
  masTab: async (b) => { await flushNote(); S.masTab = b.dataset.k; S.ui.noteOpen = null; hooks.render(); },
  noteNew: async () => {
    const data = await run(S.sb.from("notes").insert({ couple_id: S.profile.couple_id, title: "", body: "" }).select("*").single());
    if (data) { S.notes.push(data); S.ui.noteOpen = data.id; hooks.render(); $("#nTitle")?.focus(); }
  },
  noteOpen: (b) => { S.ui.noteOpen = b.dataset.id; hooks.render(); },
  noteClose: async () => {
    const id = S.ui.noteOpen; await flushNote(); S.ui.noteOpen = null;
    const n = S.notes.find((x) => x.id === id);
    if (n && !n.title.trim() && !n.body.trim()) { S.notes = S.notes.filter((x) => x !== n); run(S.sb.from("notes").delete().eq("id", id)); }
    hooks.render();
  },
  notePin: async (b) => {
    const n = S.notes.find((x) => x.id === b.dataset.id); if (!n) return;
    n.pinned = !n.pinned; hooks.render(); await run(S.sb.from("notes").update({ pinned: n.pinned }).eq("id", n.id));
  },
  noteDel: async (b) => {
    const id = b.dataset.id;
    if (S.ui.delArm !== id) { S.ui.delArm = id; hooks.render(); setTimeout(() => { if (S.ui.delArm === id) { S.ui.delArm = null; hooks.render(); } }, 4000); return; }
    S.ui.delArm = null; clearTimeout(noteT); S.ui.noteOpen = null; S.notes = S.notes.filter((x) => x.id !== id); hooks.render();
    if (await run(S.sb.from("notes").delete().eq("id", id))) toast("Nota borrada");
  },
  remDone: async (b) => {
    const r = S.reminders.find((x) => x.id === b.dataset.id); if (!r) return;
    if (r.repeat !== "none" && new Date(r.due_at) > new Date()) { toast("Este se repite. Para quitarlo usa la ×."); return; }
    if (r.repeat !== "none") { // marcar hecho la vez de hoy: pasa a la siguiente
      const d = new Date(r.due_at), now = new Date();
      while (d <= now) { if (r.repeat === "daily") d.setDate(d.getDate() + 1); else if (r.repeat === "weekly") d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1); }
      r.due_at = d.toISOString(); hooks.render();
      await run(S.sb.from("reminders").update({ due_at: r.due_at }).eq("id", r.id));
    } else {
      r.done = true; hooks.render(); await run(S.sb.from("reminders").update({ done: true }).eq("id", r.id));
    }
    toast("¡Hecho!");
  },
  remDel: async (b) => {
    const id = b.dataset.id;
    if (S.ui.delArm !== id) { S.ui.delArm = id; b.textContent = "¿Borrar?"; b.classList.add("arm"); setTimeout(() => { if (S.ui.delArm === id) { S.ui.delArm = null; hooks.render(); } }, 4000); return; }
    S.ui.delArm = null; S.reminders = S.reminders.filter((x) => x.id !== id); hooks.render();
    await run(S.sb.from("reminders").delete().eq("id", id));
  },
  petPhotoRm: () => savePet({ photo: null }),
  color: async (b) => {
    const k = b.dataset.k; if (S.members[S.me]) S.members[S.me].color = k;
    applyColors(); hooks.render();
    await run(S.sb.from("profiles").update({ color: k }).eq("user_id", S.me));
  },
  theme: (b) => {
    const k = b.dataset.k; LS.set("theme", k);
    if (k === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = k;
    applyColors(); hooks.render();
  },
  currency: (b) => saveSettings({ currency: { ...(settings().currency || { decimals: 2 }), symbol: b.dataset.s } }),
  decimals: (b) => saveSettings({ currency: { ...(settings().currency || { symbol: "$" }), decimals: b.checked ? 2 : 0 } }),
  pushOn: async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { pushStatus(); return; }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(CONFIG.VAPID_PUBLIC_KEY) });
      await saveSub(sub); toast("Notificaciones activadas"); pushStatus();
    } catch (e) { console.error(e); toast("No se pudieron activar las notificaciones."); }
  },
  pushTest: async () => {
    const { data, error } = await S.sb.functions.invoke("push", { body: { type: "test" } });
    toast(error ? "El servidor no respondió." : data?.sent ? "Enviada. Debería llegar en unos segundos." : "No hay dispositivos registrados.");
  },
  logout: async () => { await S.sb.auth.signOut(); location.reload(); },
};
async function saveSettings(patch) {
  const next = { ...settings(), ...patch };
  S.couple.settings = next; hooks.render();
  await run(S.sb.from("couples").update({ settings: next }).eq("id", S.couple.id), "No se pudo guardar.");
}

export function bindMas() {
  document.addEventListener("input", (e) => {
    if (e.target.id === "nTitle" || e.target.id === "nBody") { queueNoteSave(); if (e.target.id === "nBody") autosize(e.target); }
  });
  document.addEventListener("change", async (e) => {
    if (e.target.id !== "petFile" || !e.target.files?.[0]) return;
    try { const photo = await resizePhoto(e.target.files[0]); if (await savePet({ photo })) toast("¡Foto lista!"); }
    catch { toast("No se pudo leer esa imagen. Prueba con otra."); }
  });
  document.addEventListener("submit", async (e) => {
    const id = e.target.id;
    if (!["addRem", "petName", "nickForm"].includes(id)) return;
    e.preventDefault();
    if (id === "addRem") {
      const text = $("#rText").value.trim(), w = $("#rWhen").value; if (!text || !w) return;
      const due = new Date(w); if (isNaN(due)) { toast("Revisa la fecha y hora."); return; }
      const f = $("#rFor").value, p = partner();
      const row = { couple_id: S.profile.couple_id, text, due_at: due.toISOString(), repeat: $("#rRepeat").value,
        for_user: f === "both" ? null : f === "partner" && p ? p : S.me };
      if (await run(S.sb.from("reminders").insert(row), "No se pudo guardar el recordatorio.")) {
        toast(`Te avisaremos ${due.toLocaleDateString("es", { weekday: "short", day: "numeric" })} a las ${hhmm(row.due_at)}`);
        $("#rText").value = ""; hooks.refresh("reminders");
      }
    } else if (id === "petName") {
      const name = $("#pName").value.trim().slice(0, 24);
      if (await savePet({ name })) toast(name ? `¡Hola, ${name}!` : "Guardado");
    } else if (id === "nickForm") {
      const nick = $("#nickEdit").value.trim().slice(0, 24); if (!nick) return;
      if (await run(S.sb.from("profiles").update({ nick }).eq("user_id", S.me))) { toast("Guardado"); hooks.refresh("profiles"); }
    }
  });
}
