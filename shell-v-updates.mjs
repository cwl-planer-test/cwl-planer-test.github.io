// GENERIERT aus planner-ui/views/updates.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Update-Verlauf (Mehr): the public release history of the existing app, one data source (cloud-release-history.mjs).
// Loaded only when this view is opened, never at app start. Nothing is shortened: all releases and the early milestones stay.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, field, button, emptyState } from "./shell-c-ui.mjs?v=1.74.0";

const norm = v => String(v ?? "").toLocaleLowerCase("de");
/** Same search as the existing history: title, description, version and date. Pure. */
export function filterHistory(data, query) {
  const q = norm(String(query ?? "").trim());
  const matches = e => !q || [e.title, e.description || "", e.version, e.date].some(v => norm(v).includes(q));
  return { found: data.releaseHistory.filter(matches), early: data.earlyMilestones.filter(matches), query: q };
}
export const formatHistoryDate = iso => new Intl.DateTimeFormat("de-AT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));
export const countText = (data, r) => r.query ? `${r.found.length + r.early.length} passende Einträge`
  : `${data.releaseHistory.length} veröffentlichte Versionen und ${data.earlyMilestones.length} frühere Entwicklungsstände`;

let cache = null, pending = null;
const openDays = new Set();
/** Lazy: the module is fetched on first view only; a failed load can be retried by opening the view again. */
export function loadHistory() {
  if (cache) return Promise.resolve(cache);
  pending ??= import("./cloud-release-history.mjs?v=1.74.0").then(m => (cache = m), e => { pending = null; throw e; });
  return pending;
}
export const resetHistoryCache = () => { cache = null; pending = null; openDays.clear(); };

const entry = (item, withText = true) => h("li", { class: "pl-upd-entry" },
  h("div", { class: "pl-upd-head" }, h("span", { class: "pl-chip gold", text: item.version }), h("strong", { text: item.title })),
  withText && item.description ? h("p", { class: "pl-muted", text: item.description }) : null);

export function renderUpdates(ctx) {
  const { state } = ctx;
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "CWL Planer" }), h("h1", { text: "Update-Verlauf" }),
    h("p", { class: "pl-sub", text: "Was ist neu? Alle Änderungen – von den ersten Versionen bis heute." }))));
  const u = state.updates;
  if (!cache) {
    if (u.status === "error") { page.append(emptyState({ title: "Verlauf nicht geladen", message: "Der Verlauf konnte nicht geladen werden. Bitte versuche es erneut, sobald du online bist.", iconName: "alert",
      action: button("Erneut laden", { variant: "primary", key: "upd-retry", onClick: () => { ctx.set(s => ({ updates: { ...s.updates, status: "loading" } })); load(ctx); } }) })); return page; }
    page.append(h("p", { class: "pl-muted", role: "status", "data-key": "upd-loading", text: "Update-Verlauf wird geladen …" }));
    if (u.status !== "loading") { ctx.set(s => ({ updates: { ...s.updates, status: "loading" } }), "silent"); load(ctx); }
    return page;
  }
  const r = filterHistory(cache, u.query);
  page.append(surface({}, field({ label: "Update suchen", id: "upd-q", type: "search", value: u.query, placeholder: "Zum Beispiel: Statistik, Einsätze, v1.16 …", key: "upd-q",
    onInput: v => ctx.set(s => ({ updates: { ...s.updates, query: v } })) }), h("p", { class: "pl-muted", role: "status", "aria-live": "polite", "data-key": "upd-count", text: countText(cache, r) })));
  if (!r.found.length && !r.early.length) { page.append(h("p", { class: "pl-muted", "data-key": "upd-empty", text: "Keine passenden Updates gefunden. Versuche ein anderes Stichwort." })); return page; }
  const groups = cache.groupReleasesByDate(r.found);
  groups.forEach((g, i) => {
    const d = h("details", { class: "pl-upd-day", "data-key": "upd-day:" + g.date });
    d.open = Boolean(r.query) || openDays.has(g.date) || (!openDays.size && i === 0);
    d.addEventListener("toggle", () => { if (r.query) return; if (d.open) openDays.add(g.date); else openDays.delete(g.date); });
    d.append(h("summary", {}, h("span", { text: formatHistoryDate(g.date) }), h("span", { class: "pl-muted", text: ` · ${g.items.length} ${g.items.length === 1 ? "Update" : "Updates"}` })), h("ol", { class: "pl-upd-list" }, g.items.map(it => entry(it))));
    page.append(d);
  });
  if (r.early.length) {
    const d = h("details", { class: "pl-upd-day", "data-key": "upd-early" });
    d.open = Boolean(r.query);
    d.append(h("summary", {}, h("span", { text: "Die ersten Entwicklungsstände · bis 29. Oktober 2026" }), h("span", { class: "pl-muted", text: ` · ${r.early.length} Meilensteine` })),
      h("p", { class: "pl-muted", text: "Vor der einheitlichen Versionsnummerierung wurden diese Entwicklungsstände anders bezeichnet. Die genauen Einzeldaten sind nicht vollständig dokumentiert." }),
      h("ol", { class: "pl-upd-list" }, r.early.map(it => entry(it, false))));
    page.append(d);
  }
  page.append(h("p", { class: "pl-muted", text: "Die Datumsangaben beziehen sich auf die veröffentlichten Versionen. Bei den ersten Entwicklungsständen sind nicht alle einzelnen Veröffentlichungsdaten erhalten." }));
  return page;
}
function load(ctx) { loadHistory().then(() => ctx.set(s => ({ updates: { ...s.updates, status: "ready" } })), () => ctx.set(s => ({ updates: { ...s.updates, status: "error" } }))); }
