// GENERIERT aus planner-ui/views/kader.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, chip, check, segmented, field, banner, emptyState, button, thBadge, environmentHint, lockedPanel } from "./shell-c-ui.mjs?v=1.74.0";
import { can } from "./shell-permissions.mjs?v=1.74.0";
import { participants } from "./shell-plan-adapter.mjs?v=1.74.0";
import { draftBanner, reviewPanel, reviewToggle } from "./shell-c-save-status.mjs?v=1.74.0";
import { rosterPanel, ROSTER_COPY } from "./shell-c-roster-panel.mjs?v=1.74.0";
import { strategicPanel, strategicAvailable } from "./shell-c-strategic-panel.mjs?v=1.74.0";
import { manageSurface, bulkBar, sortControls, performanceChip, selectBox, orderButtons, MEMBER_COPY } from "./shell-c-member-tools.mjs?v=1.74.0";

// Cloud profiles mark left players; the existing app locks their switches, so does the shell.
const former = m => m.cocSyncState === "former";
const RULE_TEXT = { must: "MUSS", out: "raus" };
/** Deviations from the automatic planning in one short line (day rules, target); empty for the normal case. */
export function planningNote(m, days = 7) {
  const rules = (m.statuses || []).slice(0, days).map((v, i) => RULE_TEXT[v] ? `T${i + 1} ${RULE_TEXT[v]}` : null).filter(Boolean);
  const target = m.targetDays && !m.fixed ? `Ziel ${Math.min(m.targetDays, days)} ${Math.min(m.targetDays, days) === 1 ? "Einsatz" : "Einsätze"}` : null;
  return [target, ...rules].filter(Boolean).join(" · ");
}
const count = (n, word) => n ? `${n} ${word}` : null;
/** One player: aligned columns on wide screens (.pl-kader-head names them), one compact row on phones. */
function memberRow(ctx, m, { view, editable, selecting, selected, sameName }) {
  const cloud = view?.cloud === true, left = cloud && former(m), fresh = cloud && m.cocSyncState === "new", note = planningNote(m, ctx.state.days);
  return h("div", { class: "pl-member", "data-member": m.id, "data-state": left ? "former" : fresh ? "new" : m.participating ? "in" : "out" },
    h("span", { class: "pl-m-name" }, selecting ? selectBox(ctx, m, selected.has(m.id)) : null, h("span", { class: "pl-row-title", text: m.name, title: m.playerTag || null }),
      fresh ? chip("Neu", "info") : null, left ? chip("Ausgetreten", "bad") : null, sameName ? h("span", { class: "pl-row-sub", text: m.playerTag || "gleicher Name" }) : null),
    h("span", { class: "pl-m-meta" }, thBadge(m.townHall), h("span", { class: "pl-m-form" }, performanceChip(view, m.id))),
    note || m.note ? h("span", { class: "pl-m-info" }, note ? h("span", { class: "pl-m-rules", text: note, title: note }) : null,
      m.note && ctx.source.memberDetail ? button(m.note, { variant: "quiet pl-m-note", key: "note:" + m.id, onClick: () => ctx.openMemberDetail(m.id), title: "Notiz: " + m.note }) : null) : null,
    h("span", { class: "pl-m-in" }, check("Dabei", m.participating, v => ctx.updateMember(m.id, { participating: v }), { disabled: !editable || former(m), key: "in:" + m.id, ariaLabel: `${m.name}: dabei` })),
    h("span", { class: "pl-m-fix" }, check("Fix", m.fixed, v => ctx.updateMember(m.id, { fixed: v }), { disabled: !editable || former(m), key: "fix:" + m.id, ariaLabel: `${m.name}: fix gesetzt` })),
    h("span", { class: "pl-m-act" }, orderButtons(ctx, m),
      ctx.source.memberDetail ? button("Details", { variant: "quiet", iconName: "chevron", key: "detail:" + m.id, onClick: () => ctx.openMemberDetail(m.id), title: `Details zu ${m.name}` }) : null));
}
export function renderKader(ctx) {
  const { state } = ctx;
  const page = h("div", { class: "pl-page" });
  if (!state.clan) return page.appendChild(emptyState({ title: "Noch kein Clan", message: "Lade zuerst einen Clan über seinen Tag.", action: button("Clan wählen", { onClick: () => ctx.navigate("plan"), variant: "primary" }) })) && page;
  const editable = can(state.role, "kaderEdit");
  const q = state.kader.query.trim().toLowerCase();
  const view = state.memberView, tools = ctx.source.members && view ? ctx.source.members : null, selectionTools = Boolean(tools) && editable, canAdd = Boolean(tools) && editable && !view.restricted;
  const rank = new Map((view?.order || []).map((id, i) => [id, i]));
  const ordered = rank.size ? [...state.members].sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9)) : state.members;
  const rows = ordered.filter(m => (!q || m.name.toLowerCase().includes(q) || m.playerTag.toLowerCase().includes(q)) &&
    (state.kader.filter === "all" || (state.kader.filter === "in" ? m.participating : state.kader.filter === "fixed" ? m.fixed : !m.participating)));
  const selecting = selectionTools && state.kader.selecting, selected = new Set(state.kader.selected);
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("h1", { text: "Kader" }),
    h("p", { class: "pl-sub", text: state.members.length ? [`${participants(state.members).length} von ${state.members.length} im Plan`, ...(view?.cloud ? [count(state.members.filter(m => m.cocSyncState === "new").length, "neu"), count(state.members.filter(former).length, "ausgetreten")] : [])].filter(Boolean).join(" · ") : "Noch keine Spieler im Kader" })), h("div", { class: "pl-actions" }, reviewToggle(ctx), ctx.helpButton("kader"))));
  page.append(...[environmentHint(ctx), draftBanner(ctx), reviewPanel(ctx)].filter(Boolean));
  // Two areas as on the members page of the existing app; the second one exists only with the existing app's release lock and phase.
  // Whoever is already there keeps the area with a reason while it is briefly unavailable, instead of being thrown back to the list.
  const planning = state.sub === "planung" && Boolean(ctx.source.strategic);
  if (planning || strategicAvailable(ctx)) {
    const areas = segmented([{ value: "list", label: "Mitgliederliste" }, { value: "planung", label: "Planungsmodus" }], planning ? "planung" : "list", v => ctx.navigate("kader", v === "planung" ? v : null), { label: "Bereich", key: "kader-area", role: "group" });
    areas.classList.add("pl-kader-areas"); page.append(areas);
    if (planning) { page.append(strategicPanel(ctx) || lockedPanel({ title: "Planungsmodus", reason: "Die Einstellungen stehen momentan nicht zur Verfügung. Prüfe deinen Zugriff oder warte auf bestätigte CWL-Daten. Der gespeicherte Plan bleibt unverändert." })); return page; }
  }
  if (!editable) page.append(banner({ title: "Nur lesen", text: "Den Kader ändern Vize und Eigentümer.", tone: "info", iconName: "lock" }));
  const names = new Map(); for (const m of state.members) { const k = m.name.trim().toLocaleLowerCase("de"); names.set(k, (names.get(k) || 0) + 1); }
  const manual = Boolean(tools?.move) && editable && view.sort === "manual", ordering = manual && state.kader.ordering === true;
  const items = rows.map(m => memberRow(ctx, m, { view, editable, selecting, selected, sameName: names.get(m.name.trim().toLocaleLowerCase("de")) > 1 }));
  const sync = rosterPanel(ctx);
  if (sync) page.append(sync);
  if (canAdd) page.append(manageSurface(ctx));
  if (selecting) page.append(bulkBar(ctx, rows.map(m => m.id)));
  const set = patch => ctx.set(s => ({ kader: { ...s.kader, ...patch } }));
  const toolbar = h("div", { class: "pl-toolbar", role: "group", "aria-label": "Liste filtern und sortieren" },
    field({ label: "Spieler suchen", id: "kader-q", value: state.kader.query, placeholder: "Spieler suchen (Name oder Tag)", key: "kader-q", onInput: v => set({ query: v }) }),
    segmented([{ value: "all", label: "Alle" }, { value: "in", label: "Dabei" }, { value: "out", label: "Nicht dabei" }, ...(tools ? [{ value: "fixed", label: "Fix" }] : [])], state.kader.filter, v => set({ filter: v }), { label: "Anzeigen", key: "kader-f" }),
    tools ? sortControls(ctx) : null,
    h("div", { class: "pl-toolbar-acts" },
      selectionTools && state.members.length ? button(selecting ? "☑ Auswahl aktiv" : "☑ Mehrfachauswahl", { variant: selecting ? "primary" : "", key: "m-select", title: selecting ? "Mehrfachauswahl verlassen" : "Mehrere Spieler auswählen", onClick: () => set({ selecting: !state.kader.selecting, selected: [] }) }) : null,
      manual && rows.length > 1 ? button(ordering ? "Reihenfolge fertig" : "Reihenfolge ändern", { variant: "pl-order-toggle" + (ordering ? " primary" : ""), key: "m-order", onClick: () => set({ ordering: !ordering }) }) : null));
  const filtered = q || state.kader.filter !== "all";
  // two heads: the second one is only shown where the list runs in two columns
  const head = () => h("div", { class: "pl-member pl-kader-head", "aria-hidden": "true" }, h("span", { class: "pl-m-name", text: "Spieler" }), h("span", { class: "pl-m-meta" }, h("span", { text: "RH", title: "Rathaus" }), h("span", { class: "pl-m-form", text: view?.metricOptions?.find(o => o.value === view.metric)?.label || "3★-Stärke" })),
    h("span", { class: "pl-m-info", text: "Vorgaben & Notiz" }), h("span", { class: "pl-m-in", text: "Dabei" }), h("span", { class: "pl-m-fix", text: "Fix" }), h("span", { class: "pl-m-act" }));
  page.append(surface({ flush: true, cls: "pl-kader" + (ordering ? " pl-ordering" : "") + (manual ? " pl-manual" : "") + (selecting ? " pl-kader-selecting" : "") }, toolbar,
    view?.coverage ? h("p", { class: "pl-hint pl-inset", role: "status", text: view.coverage }) : null,
    filtered ? h("p", { class: "pl-hint pl-inset", role: "status", "aria-live": "polite", "data-key": "kader-count", text: `${rows.length} von ${state.members.length} ${state.members.length === 1 ? "Spieler" : "Spielern"} angezeigt` }) : null,
    rows.length ? [h("div", { class: "pl-kader-heads" }, head(), head()), list(items, "pl-kader-list")]
      : h("p", { class: "pl-muted pl-inset", text: state.members.length ? "Kein Spieler entspricht dem Filter." : "Noch keine Mitglieder. " + (!view?.cloud && selectionTools ? MEMBER_COPY.emptyLocal : view?.cloud && !view.viewer ? ROSTER_COPY.emptyLinked : "") })));
  return page;
}
