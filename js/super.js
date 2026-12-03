// Pestaña Súper: lista compartida que se tacha en vivo y recuerda lo que ya compraron antes.
import { S, $, esc, when, nameOf, toast, buzz, run, hooks } from "./core.js";

export const pendingCount = () => S.shop.filter((i) => !i.done).length;

export function renderSuper() {
  const pend = S.shop.filter((i) => !i.done).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const done = S.shop.filter((i) => i.done).sort((a, b) => (b.done_at || "").localeCompare(a.done_at || ""));
  const names = [...new Set(S.shop.map((i) => i.name.trim()))].filter((n) => !pend.some((p) => p.name.toLowerCase() === n.toLowerCase()));
  const item = (i) => `<li class="${i.done ? "done" : ""}">
      <button class="chk" data-act="shopToggle" data-id="${i.id}" aria-label="${i.done ? "Desmarcar" : "Marcar"} ${esc(i.name)}"><span></span></button>
      <div class="sinfo"><b>${esc(i.name)}</b>${i.qty ? ` <span class="qty">${esc(i.qty)}</span>` : ""}
        <small>${i.done ? `lo compró ${esc(nameOf(i.done_by))} ${esc(when(i.done_at))}` : `lo agregó ${esc(nameOf(i.added_by))}`}</small></div>
      <button class="x" data-act="shopDel" data-id="${i.id}" aria-label="Quitar ${esc(i.name)}">×</button></li>`;
  $("#tab-super").innerHTML = `
    <header class="tabhead"><h2>Súper</h2><p>${pend.length ? `${pend.length} ${pend.length === 1 ? "cosa" : "cosas"} por comprar` : "Nada pendiente por ahora"}</p></header>
    <form id="addShop" class="addshop">
      <input id="sName" list="sHist" maxlength="60" placeholder="Agregar… (leche, pan, café)" autocomplete="off" required>
      <input id="sQty" maxlength="20" placeholder="Cant." aria-label="Cantidad">
      <button class="btn" type="submit" aria-label="Agregar">Agregar</button>
      <datalist id="sHist">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
    </form>
    ${pend.length ? `<ul class="shop">${pend.map(item).join("")}</ul>` : `<div class="empty"><strong>Lista vacía</strong>Lo que agreguen aquí lo ven los dos al instante.</div>`}
    ${done.length ? `<section class="panel"><div class="row between"><h3>Comprado</h3>
      <button class="btn soft sm" data-act="shopClear">Vaciar comprados</button></div>
      <ul class="shop">${done.slice(0, 30).map(item).join("")}</ul></section>` : ""}`;
}

async function toggle(id) {
  const i = S.shop.find((x) => x.id === id); if (!i) return;
  const patch = i.done ? { done: false, done_by: null, done_at: null } : { done: true, done_by: S.me, done_at: new Date().toISOString() };
  Object.assign(i, patch); buzz(10); hooks.render();
  if (!(await run(S.sb.from("shop_items").update(patch).eq("id", id)))) hooks.refresh("shop_items");
}
export const actions = {
  shopToggle: (b) => toggle(b.dataset.id),
  shopDel: async (b) => {
    S.shop = S.shop.filter((x) => x.id !== b.dataset.id); hooks.render();
    if (!(await run(S.sb.from("shop_items").delete().eq("id", b.dataset.id)))) hooks.refresh("shop_items");
  },
  shopClear: async () => {
    const ids = S.shop.filter((i) => i.done).map((i) => i.id); if (!ids.length) return;
    S.shop = S.shop.filter((i) => !i.done); hooks.render();
    if (await run(S.sb.from("shop_items").delete().in("id", ids))) toast("Listo, se vació lo comprado");
  },
};
export function bindSuper() {
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "addShop") return;
    e.preventDefault();
    const name = $("#sName").value.trim(), qty = $("#sQty").value.trim();
    if (!name) return;
    $("#sName").value = ""; $("#sQty").value = ""; $("#sName").focus();
    const data = await run(S.sb.from("shop_items").insert({ couple_id: S.profile.couple_id, name, qty }).select("*").single(), "No se pudo agregar.");
    if (data && !S.shop.some((x) => x.id === data.id)) { S.shop.push(data); hooks.render(); }
  });
}
