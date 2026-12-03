// Pestaña Hoy: mascota, avisos, hábitos de los dos, reacciones, semana y edición de hábitos.
import { S, $, esc, dayKey, today, daysAgo, hhmm, partner, nameOf, toast, buzz, burst, run, push, LS, hooks } from "./core.js";
import { KINDS, ICONS, kindOf, unit, tapLabel, viz } from "./kinds.js";
import { petCard } from "./pet.js";
import { datesBanner } from "./mimos.js";
import { reminderCard } from "./mas.js";

export const REACTIONS = ["❤️", "👏", "💪", "🔥", "😘"];
export const applies = (h, uid) => !h.for_user || h.for_user === uid;
export const tapsOf = (uid, day, hid) => S.taps.filter((t) => t.user_id === uid && t.day === day && t.habit_id === hid);
export const countFor = (uid, day, hid) => tapsOf(uid, day, hid).reduce((a, t) => a + (t.amount || 1), 0);
function countMap(uid, day) {
  const m = {};
  for (const t of S.taps) if (t.user_id === uid && t.day === day) m[t.habit_id] = (m[t.habit_id] || 0) + (t.amount || 1);
  return m;
}
export function progress(uid, day) {
  const m = countMap(uid, day); let got = 0, n = 0;
  for (const h of S.habits) if (applies(h, uid)) { n++; got += Math.min((m[h.id] || 0) / h.goal, 1); }
  return n ? got / n : 0;
}
export function streak() {
  if (!S.habits.length) return 0;
  const p = partner(), ok = (d) => progress(S.me, d) >= 1 && (!p || progress(p, d) >= 1);
  let n = 0, i = ok(today()) ? 0 : 1;
  for (; i < 31; i++) { if (ok(dayKey(daysAgo(i)))) n++; else break; }
  return n;
}
export const partnerCounts = () => { const p = partner(); return p ? countMap(p, S.day) : null; };

function ringSmall(frac, color, initial) {
  const C = 2 * Math.PI * 20, f = Math.max(0, Math.min(1, frac));
  return `<svg viewBox="0 0 46 46" width="46" height="46"><circle cx="23" cy="23" r="20" fill="none" stroke="var(--line)" stroke-width="4"/>
    <circle cx="23" cy="23" r="20" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}" transform="rotate(-90 23 23)" style="transition:stroke-dashoffset .4s"/></svg>
    <span class="ini" style="background:${color}">${esc(initial)}</span>`;
}

export function renderHoy() {
  const me = S.me, p = partner(), day = S.day;
  const who = (uid, cls, color) => {
    const pr = progress(uid, day), nm = nameOf(uid);
    return `<div class="who ${cls}"><div class="ring">${ringSmall(pr, color, (nm[0] || "?").toUpperCase())}</div>
      <div class="meta"><div class="nm">${esc(nm)}</div>
      <div class="pc">${S.habits.some((h) => applies(h, uid)) ? Math.round(pr * 100) + "% de hoy" : "Sin hábitos"}</div></div></div>`;
  };
  const st = streak();
  const habitsHtml = !S.habits.length
    ? `<div class="empty"><strong>Aún no hay hábitos</strong>Agrega el primero en “Editar hábitos”.</div>`
    : S.habits.map((h) => habitCard(h, me, p, day)).join("");

  let week = "";
  for (let i = 6; i >= 0; i--) {
    const d = daysAgo(i), k = dayKey(d);
    const dot = (uid, c) => { const f = progress(uid, k); return `<span class="dot ${c}${f >= 1 ? " full" : ""}" style="--f:${f.toFixed(3)}" title="${esc(nameOf(uid))}: ${Math.round(f * 100)}%"></span>`; };
    week += `<div class="wd${i === 0 ? " today" : ""}">${d.toLocaleDateString("es", { weekday: "narrow" })}${dot(me, "m")}${p ? dot(p, "p") : ""}</div>`;
  }

  $("#tab-hoy").innerHTML = `
    ${petCard()}
    ${datesBanner()}
    <div id="nudgeBanner" class="nudge" role="alert" hidden></div>
    ${reminderCard()}
    <section class="duo">${who(me, "mine", "var(--me)")}${p ? who(p, "theirs", "var(--partner)") : `<div class="who ghost">Tu pareja aparecerá aquí cuando se una</div>`}</section>
    ${st >= 1 ? `<div class="streakline">Racha juntos: <b>${st}</b> ${st === 1 ? "día" : "días"} cumpliendo todo</div>` : ""}
    ${p ? "" : `<div class="panel"><h2>Falta tu pareja</h2><p>Pídele que instale la app, cree su cuenta y escriba este código:</p>
      <div class="code">${esc(S.couple?.code || "——")}</div><button class="btn soft" type="button" data-act="copyCode">Copiar código y enlace</button></div>`}
    <div class="habits">${habitsHtml}</div>
    ${S.habits.length ? `<section class="week"><div class="row between"><h2>Últimos 7 días</h2>
      <div class="legend"><span style="--c:var(--me)">${esc(nameOf(me))}</span>${p ? `<span style="--c:var(--partner)">${esc(nameOf(p))}</span>` : ""}</div></div>
      <div class="weekgrid">${week}</div></section>` : ""}
    ${manageHtml(p)}`;
  showNudge();
}

function habitCard(h, me, p, day) {
  const people = [me, p].filter(Boolean).filter((u) => applies(h, u));
  if (!people.length) return "";
  const cols = people.map((u) => {
    const mine = u === me, list = tapsOf(u, day, h.id), n = countFor(u, day, h.id), done = n >= h.goal;
    const last = list.length ? `última a las ${hhmm(list[list.length - 1].at)}` : mine ? "" : "sin registros hoy";
    // reacciones
    const got = S.reactions.find((r) => r.to_user === u && r.habit_id === h.id && r.day === day);
    let actions, react = "";
    if (mine) {
      actions = `<button class="tapbtn${done ? " complete" : ""}" data-act="tap" data-h="${h.id}">${esc(tapLabel(h, done))}</button>
        ${list.length ? `<button class="link" data-act="undo" data-h="${h.id}">Deshacer</button>` : ""}`;
      if (got) react = `<div class="gotreact" title="${esc(nameOf(got.from_user))} reaccionó">${esc(nameOf(got.from_user))}: <span>${esc(got.emoji)}</span></div>`;
    } else {
      actions = done ? `<span class="done-tag">Cumplido</span>` : `<button class="nudgebtn" data-act="nudge" data-h="${h.id}">Recordarle</button>`;
      if (list.length) {
        const mineR = S.reactions.find((r) => r.from_user === me && r.habit_id === h.id && r.day === day);
        react = `<div class="reacts" role="group" aria-label="Reaccionar">${REACTIONS.map((e) =>
          `<button class="${mineR?.emoji === e ? "on" : ""}" data-act="react" data-h="${h.id}" data-e="${e}" aria-label="Reaccionar ${e}">${e}</button>`).join("")}</div>`;
      }
    }
    return `<div class="person ${mine ? "mine" : "theirs"}" data-p="${mine ? "me" : "p"}" data-h="${h.id}">
      <div class="plabel">${esc(mine ? "Tú" : nameOf(u))}</div>
      <div class="viz">${viz(h, n, h.id.slice(0, 8) + (mine ? "a" : "b"))}</div>
      <div class="count">${n}<small> / ${h.goal} ${unit(h, h.goal)}</small></div>
      <div class="last">${done && mine ? `<span class="done-tag">Cumplido</span>${last ? " · " : ""}` : ""}${last}</div>
      ${actions}${react}</div>`;
  }).join("");
  const meta = [`${h.goal} ${unit(h, h.goal)} al día`];
  if (h.for_user) meta.push(`solo ${esc(nameOf(h.for_user))}`);
  if (h.remind_at?.length) meta.push(`aviso ${h.remind_at.join(", ")}`);
  return `<article class="habit"><header><h3><span class="hicon">${ICONS[h.kind] || ICONS.other}</span>${esc(h.name)}</h3><span class="goal">${meta.join(" · ")}</span></header>
    <div class="cols n${people.length}">${cols}</div></article>`;
}

function manageHtml(p) {
  const items = S.habits.map((h) => `<div class="hitem">
    <div class="head"><span><b>${esc(h.name)}</b> <small>${h.goal} ${unit(h, h.goal)} · +${h.step || 1} por toque · ${h.for_user ? "solo " + esc(nameOf(h.for_user)) : "los dos"}</small></span>
    <button class="del${S.ui.delArm === h.id ? " arm" : ""}" data-act="delHabit" data-h="${h.id}" type="button">${S.ui.delArm === h.id ? "Toca para borrar" : "Quitar"}</button></div>
    <div class="times"><small>Recordar:</small>
      ${(h.remind_at || []).map((t) => `<span class="chip">${esc(t)}<button type="button" aria-label="Quitar ${esc(t)}" data-act="rmTime" data-h="${h.id}" data-t="${esc(t)}">×</button></span>`).join("")}
      <input type="time" id="t-${h.id}" aria-label="Nueva hora para ${esc(h.name)}">
      <button class="btn soft sm" type="button" data-act="addTime" data-h="${h.id}">Añadir</button>
      <label class="check"><input type="checkbox" data-act="insist" data-h="${h.id}" ${h.insist ? "checked" : ""}> Insistir si no lo registro</label>
    </div></div>`).join("") || `<p>Todavía no hay hábitos.</p>`;
  return `<details class="panel" id="manage" ${LS.get("manageOpen") === "1" ? "open" : ""}>
    <summary>Editar hábitos y recordatorios</summary>
    <div class="hlist">${items}</div>
    <form id="addHabit" class="row end">
      <label class="field">Tipo
        <select id="hType">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
      <label class="field wide">Nombre<input id="hName" maxlength="40" placeholder="Ej. Agua" required></label>
      <label class="field">Meta al día<input id="hGoal" type="number" min="1" max="1000" value="8" required></label>
      <label class="field">Suma por toque<input id="hStep" type="number" min="1" max="240" value="1" required></label>
      <label class="field">Para
        <select id="hFor"><option value="both">Los dos</option><option value="me">Solo yo</option><option value="partner" ${p ? "" : "disabled"}>Solo mi pareja</option></select></label>
      <label class="field">Recordar a las<input id="hTime" type="time"></label>
      <label class="check wide"><input type="checkbox" id="hInsist"> Insistir a los 30 y 60 minutos si no lo registro</label>
      <button class="btn" type="submit">Agregar</button>
    </form></details>`;
}

export function showNudge() {
  const n = S.nudge, B = $("#nudgeBanner"); if (!B) return;
  const seen = Number(LS.get("seenNudge") || 0), at = n ? new Date(n.at).getTime() : 0;
  if (!n || n.from_user === S.me || at <= seen || Date.now() - at > 36 * 3600e3) { B.hidden = true; return; }
  const h = S.habits.find((x) => x.id === n.habit_id);
  B.innerHTML = `<span>${esc(nameOf(n.from_user))} te recuerda: ${esc(h?.name || "tu hábito")} · ${hhmm(n.at)}</span>
    <span class="row"><button class="btn" data-act="nudgeDone" data-h="${h ? h.id : ""}">${h ? "Registrar ahora" : "Entendido"}</button>
    <button class="btn soft" data-act="nudgeClose">Cerrar</button></span>`;
  B.hidden = false;
  if (B.dataset.at !== String(at)) { B.dataset.at = String(at); B.classList.add("shake"); buzz([60, 40, 60]); }
}

/* ---------- acciones ---------- */
let tmpN = 0;
async function tap(hid) {
  const h = S.habits.find((x) => x.id === hid); if (!h) return;
  const before = countFor(S.me, S.day, hid), amount = h.step || 1;
  const tmp = { id: "tmp" + ++tmpN, user_id: S.me, habit_id: hid, day: S.day, at: new Date().toISOString(), amount };
  S.pending.set(tmp.id, tmp); S.taps.push(tmp);
  buzz(15); hooks.render();
  const n = before + amount;
  const card = document.querySelector(`.person[data-p="me"][data-h="${hid}"]`);
  if (card) {
    card.classList.add("bump");
    if (before < h.goal && n >= h.goal) { burst(card); buzz([30, 40, 30]); toast(`¡Meta de ${h.name} cumplida!`); }
  }
  if (before < h.goal && n >= h.goal && progress(S.me, S.day) >= 1) setTimeout(() => toast("¡Completaste todo lo de hoy!"), 1300);
  const { data, error } = await S.sb.from("taps").insert({ couple_id: S.profile.couple_id, habit_id: hid, day: tmp.day, amount })
    .select("id,user_id,habit_id,day,at,amount").single();
  S.pending.delete(tmp.id);
  const i = S.taps.indexOf(tmp);
  if (error) { if (i >= 0) S.taps.splice(i, 1); toast("No se pudo guardar. Revisa tu conexión."); }
  else if (i >= 0 && !S.taps.some((t) => t.id === data.id)) S.taps[i] = data;
  else if (i >= 0) S.taps.splice(i, 1);
  hooks.render();
}
async function undo(hid) {
  const list = tapsOf(S.me, S.day, hid).filter((t) => !String(t.id).startsWith("tmp"));
  const last = list[list.length - 1]; if (!last) return;
  S.taps = S.taps.filter((t) => t !== last); hooks.render();
  if (!(await run(S.sb.from("taps").delete().eq("id", last.id), "No se pudo deshacer."))) hooks.refresh();
}
let lastNudge = 0;
async function nudge(hid) {
  const p = partner(), h = S.habits.find((x) => x.id === hid); if (!p || !h) return;
  if (Date.now() - lastNudge < 30000) { toast("Ya le avisaste hace un momento."); return; }
  lastNudge = Date.now();
  const data = await run(S.sb.from("nudges").insert({ couple_id: S.profile.couple_id, to_user: p, habit_id: hid }).select("id").single(), "No se pudo enviar el recordatorio.");
  if (!data) { lastNudge = 0; return; }
  buzz(20); toast(`Le recordaste a ${nameOf(p)}: ${h.name}`);
  push({ type: "nudge", id: data.id });
}
async function react(hid, emoji) {
  const p = partner(); if (!p) return;
  const mine = S.reactions.find((r) => r.from_user === S.me && r.habit_id === hid && r.day === S.day);
  if (mine?.emoji === emoji) {
    S.reactions = S.reactions.filter((r) => r !== mine); hooks.render();
    await run(S.sb.from("reactions").delete().eq("id", mine.id));
    return;
  }
  const row = { couple_id: S.profile.couple_id, to_user: p, habit_id: hid, day: S.day, emoji, at: new Date().toISOString() };
  S.reactions = S.reactions.filter((r) => r !== mine).concat({ ...row, from_user: S.me, id: "tmp" });
  buzz(10); hooks.render();
  const data = await run(S.sb.from("reactions").upsert({ ...row, from_user: S.me }, { onConflict: "from_user,habit_id,day" }).select("id").single(), "No se pudo enviar la reacción.");
  if (data) push({ type: "reaction", id: data.id });
  hooks.refresh("reactions");
}
async function updateHabit(id, patch) {
  if (await run(S.sb.from("habits").update(patch).eq("id", id), "No se pudo guardar el cambio.")) hooks.refresh("habits");
}

export const actions = {
  tap: (b) => tap(b.dataset.h),
  undo: (b) => undo(b.dataset.h),
  nudge: (b) => nudge(b.dataset.h),
  react: (b) => react(b.dataset.h, b.dataset.e),
  nudgeDone: (b) => { LS.set("seenNudge", String(new Date(S.nudge?.at || Date.now()).getTime())); $("#nudgeBanner").hidden = true; if (b.dataset.h) tap(b.dataset.h); },
  nudgeClose: () => { LS.set("seenNudge", String(new Date(S.nudge?.at || Date.now()).getTime())); $("#nudgeBanner").hidden = true; },
  delHabit: async (b) => {
    const id = b.dataset.h;
    if (S.ui.delArm === id) { S.ui.delArm = null; if (await run(S.sb.from("habits").delete().eq("id", id), "No se pudo quitar.")) hooks.refresh("habits"); }
    else { S.ui.delArm = id; hooks.render(); setTimeout(() => { if (S.ui.delArm === id) { S.ui.delArm = null; hooks.render(); } }, 4000); }
  },
  addTime: (b) => {
    const h = S.habits.find((x) => x.id === b.dataset.h), v = $(`#t-${b.dataset.h}`).value;
    if (!h) return;
    if (!/^\d{2}:\d{2}$/.test(v)) { toast("Elige una hora primero."); return; }
    updateHabit(h.id, { remind_at: [...new Set([...(h.remind_at || []), v])].sort() });
    if (window.Notification?.permission !== "granted") toast("Activa las notificaciones en Más → Ajustes para recibir el aviso.");
  },
  rmTime: (b) => { const h = S.habits.find((x) => x.id === b.dataset.h); if (h) updateHabit(h.id, { remind_at: (h.remind_at || []).filter((t) => t !== b.dataset.t) }); },
  insist: (b) => updateHabit(b.dataset.h, { insist: b.checked }),
  copyCode: async () => {
    const txt = `Únete a Nuestro Día: ${location.href.split("#")[0]} · Código: ${S.couple?.code}`;
    try { await navigator.clipboard.writeText(txt); toast("Copiado"); } catch { toast(`Código: ${S.couple?.code}`); }
  },
};

export function bindHoy() {
  document.addEventListener("change", (e) => {
    if (e.target.id === "hType") {
      const k = KINDS[e.target.value]; $("#hGoal").value = k.goal; $("#hStep").value = k.step;
      if (!$("#hName").value || Object.values(KINDS).some((x) => x.label === $("#hName").value)) $("#hName").value = e.target.value === "other" ? "" : k.label;
    }
  });
  document.addEventListener("toggle", (e) => { if (e.target.id === "manage") LS.set("manageOpen", e.target.open ? "1" : "0"); }, true);
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "addHabit") return;
    e.preventDefault();
    const name = $("#hName").value.trim(); if (!name) return;
    const f = $("#hFor").value, time = $("#hTime").value;
    const row = {
      couple_id: S.profile.couple_id, name, kind: $("#hType").value,
      goal: Math.max(1, Math.min(1000, parseInt($("#hGoal").value, 10) || 1)),
      step: Math.max(1, Math.min(240, parseInt($("#hStep").value, 10) || 1)),
      for_user: f === "me" ? S.me : f === "partner" ? partner() : null,
      remind_at: /^\d{2}:\d{2}$/.test(time) ? [time] : [], insist: $("#hInsist").checked, sort: Date.now(),
    };
    if (await run(S.sb.from("habits").insert(row), "No se pudo agregar el hábito.")) { toast(`Agregado: ${name}`); hooks.refresh("habits"); }
  });
}
