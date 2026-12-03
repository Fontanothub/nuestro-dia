// Pestaña Gastos: total del mes por categoría y el balance de quién le debe a quién.
import { S, $, esc, today, parseDay, partner, nameOf, toast, run, money, hooks } from "./core.js";

export const CATS = {
  super: ["🛒", "Súper"], comida: ["🍽️", "Comida"], casa: ["🏠", "Casa"], servicios: ["💡", "Servicios"],
  salidas: ["🎉", "Salidas"], transporte: ["🚌", "Transporte"], salud: ["💊", "Salud"], mascota: ["🐾", "Mascota"],
  regalos: ["🎁", "Regalos"], viajes: ["✈️", "Viajes"], otros: ["📦", "Otros"],
};
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthName = (k) => { const [y, m] = k.split("-").map(Number); const t = new Date(y, m - 1, 1).toLocaleDateString("es", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
const shiftMonth = (k, n) => { const [y, m] = k.split("-").map(Number); return monthKey(new Date(y, m - 1 + n, 1)); };

/** Positivo: la pareja te debe a ti. Negativo: tú le debes. */
export function balance() {
  const p = partner(); if (!p) return 0;
  let b = 0;
  for (const e of S.expenses) {
    const amt = Number(e.amount);
    let owed = 0; // lo que el que NO pagó le debe al que pagó
    if (e.kind === "settle" || e.split === "other") owed = amt;
    else if (e.split === "half") owed = amt / 2;
    if (e.paid_by === S.me) b += owed; else if (e.paid_by === p) b -= owed;
  }
  return Math.round(b * 100) / 100;
}

export function renderGastos() {
  const p = partner(), mk = S.ui.gastosMonth || monthKey(new Date());
  const list = S.expenses.filter((e) => e.spent_on.slice(0, 7) === mk).sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at));
  const spend = list.filter((e) => e.kind === "expense");
  const total = spend.reduce((a, e) => a + Number(e.amount), 0);
  const byCat = {}; for (const e of spend) byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount);
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = cats[0]?.[1] || 1;
  const paid = (u) => spend.filter((e) => e.paid_by === u).reduce((a, e) => a + Number(e.amount), 0);
  const bal = balance();

  let balHtml;
  if (!p) balHtml = `<p>Cuando tu pareja se una verás aquí quién le debe a quién.</p>`;
  else if (Math.abs(bal) < 0.01) balHtml = `<div class="bal even"><b>Están a mano</b><span>Nadie le debe nada a nadie 🙌</span></div>`;
  else {
    const debtor = bal > 0 ? p : S.me, creditor = bal > 0 ? S.me : p;
    balHtml = `<div class="bal ${bal > 0 ? "plus" : "minus"}"><span>${esc(debtor === S.me ? "Tú le debes" : nameOf(debtor) + " te debe")}${debtor === S.me ? " a " + esc(nameOf(creditor)) : ""}</span>
      <b>${money(Math.abs(bal))}</b>
      <button class="btn soft sm" data-act="settle" data-from="${debtor}" data-amt="${Math.abs(bal)}">Marcar como saldado</button></div>`;
  }

  const rows = list.map((e) => {
    const [ic, cl] = e.kind === "settle" ? ["🤝", "Pago"] : CATS[e.category] || CATS.otros;
    const splitTxt = e.kind === "settle" ? `${nameOf(e.paid_by)} le pagó a ${nameOf(e.paid_by === S.me ? p : S.me)}`
      : `pagó ${nameOf(e.paid_by)} · ${e.split === "half" ? "mitad y mitad" : e.split === "payer" ? "solo de quien pagó" : "todo de " + nameOf(e.paid_by === S.me ? p : S.me)}`;
    const armed = S.ui.delArm === e.id;
    return `<li><span class="ce">${ic}</span><div class="einfo"><b>${esc(e.description || cl)}</b><small>${esc(parseDay(e.spent_on).toLocaleDateString("es", { day: "numeric", month: "short" }))} · ${esc(splitTxt)}</small></div>
      <b class="amt">${money(e.amount)}</b>
      <button class="del${armed ? " arm" : ""}" data-act="delExp" data-id="${e.id}" aria-label="Borrar">${armed ? "¿Borrar?" : "×"}</button></li>`;
  }).join("");

  $("#tab-gastos").innerHTML = `
    <header class="tabhead"><h2>Gastos</h2></header>
    <section class="panel">${balHtml}</section>
    <div class="monthnav"><button class="btn soft sm" data-act="month" data-n="-1" aria-label="Mes anterior">‹</button>
      <b>${esc(monthName(mk))}</b>
      <button class="btn soft sm" data-act="month" data-n="1" aria-label="Mes siguiente" ${mk >= monthKey(new Date()) ? "disabled" : ""}>›</button></div>
    <section class="panel">
      <div class="total"><span>Gastado en el mes</span><b>${money(total)}</b></div>
      ${p ? `<div class="paidby"><span style="--c:var(--me)">${esc(nameOf(S.me))} pagó <b>${money(paid(S.me))}</b></span><span style="--c:var(--partner)">${esc(nameOf(p))} pagó <b>${money(paid(p))}</b></span></div>` : ""}
      ${cats.length ? `<ul class="cats">${cats.map(([c, v]) => { const [ic, l] = CATS[c] || CATS.otros;
        return `<li><span>${ic} ${esc(l)}</span><span class="cbar"><i style="width:${(v / max) * 100}%"></i></span><b>${money(v)}</b></li>`; }).join("")}</ul>` : `<p>No hay gastos este mes.</p>`}
    </section>
    <details class="panel" id="addExpWrap">
      <summary>Agregar gasto</summary>
      <form id="addExp" class="row end">
        <label class="field">Monto<input id="eAmt" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="0" required></label>
        <label class="field wide">¿En qué?<input id="eDesc" maxlength="80" placeholder="Ej. Súper del sábado"></label>
        <label class="field">Categoría<select id="eCat">${Object.entries(CATS).map(([k, [ic, l]]) => `<option value="${k}">${ic} ${l}</option>`).join("")}</select></label>
        <label class="field">Pagó<select id="ePaid"><option value="me">${esc(nameOf(S.me))} (yo)</option>${p ? `<option value="partner">${esc(nameOf(p))}</option>` : ""}</select></label>
        <label class="field">Se divide<select id="eSplit"><option value="half">Mitad y mitad</option><option value="payer">Es solo de quien pagó</option>${p ? `<option value="other">Es todo del otro</option>` : ""}</select></label>
        <label class="field">Fecha<input id="eDate" type="date" value="${today()}" required></label>
        <button class="btn" type="submit">Guardar gasto</button>
      </form>
    </details>
    ${rows ? `<section class="panel"><h3>Movimientos</h3><ul class="exps">${rows}</ul></section>` : ""}`;
}

export const actions = {
  month: (b) => { const mk = S.ui.gastosMonth || monthKey(new Date()); S.ui.gastosMonth = shiftMonth(mk, Number(b.dataset.n)); hooks.render(); },
  settle: async (b) => {
    const from = b.dataset.from, amt = Number(b.dataset.amt);
    if (S.ui.delArm !== "settle") { S.ui.delArm = "settle"; b.textContent = `Toca otra vez para confirmar ${money(amt)}`; setTimeout(() => { if (S.ui.delArm === "settle") { S.ui.delArm = null; hooks.render(); } }, 4000); return; }
    S.ui.delArm = null;
    const row = { couple_id: S.profile.couple_id, kind: "settle", paid_by: from, amount: amt, description: "Saldar cuentas", category: "otros", split: "other", spent_on: today() };
    if (await run(S.sb.from("expenses").insert(row), "No se pudo registrar el pago.")) { toast("¡Cuentas saldadas! 🤝"); hooks.refresh("expenses"); }
  },
  delExp: async (b) => {
    const id = b.dataset.id;
    if (S.ui.delArm === id) { S.ui.delArm = null; S.expenses = S.expenses.filter((e) => e.id !== id); hooks.render(); await run(S.sb.from("expenses").delete().eq("id", id)); }
    else { S.ui.delArm = id; hooks.render(); setTimeout(() => { if (S.ui.delArm === id) { S.ui.delArm = null; hooks.render(); } }, 4000); }
  },
};
export function bindGastos() {
  document.addEventListener("change", (e) => {
    if (e.target.id === "eCat" && !$("#eDesc").value) $("#eDesc").placeholder = (CATS[e.target.value] || CATS.otros)[1];
  });
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "addExp") return;
    e.preventDefault();
    const amount = Math.round(parseFloat($("#eAmt").value.replace(",", ".")) * 100) / 100;
    if (!(amount > 0)) { toast("Escribe un monto mayor a cero."); return; }
    const p = partner();
    const row = {
      couple_id: S.profile.couple_id, kind: "expense", amount,
      paid_by: $("#ePaid").value === "partner" && p ? p : S.me,
      description: $("#eDesc").value.trim(), category: $("#eCat").value, split: $("#eSplit").value, spent_on: $("#eDate").value || today(),
    };
    if (await run(S.sb.from("expenses").insert(row), "No se pudo guardar el gasto.")) {
      $("#eAmt").value = ""; $("#eDesc").value = ""; toast(`Gasto guardado: ${money(amount)}`);
      S.ui.gastosMonth = row.spent_on.slice(0, 7); hooks.refresh("expenses");
    }
  });
}
