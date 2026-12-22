// GENERIERT aus planner-ui/views/kader.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, check, segmented, field, banner, emptyState, button, thBadge, environmentHint } from "./shell-c-ui.mjs?v=1.74.0";
import { can } from "./shell-permissions.mjs?v=1.74.0";
import { participants } from "./shell-plan-adapter.mjs?v=1.74.0";
import { draftBanner } from "./shell-c-save-status.mjs?v=1.74.0";
import { rosterPanel, ROSTER_COPY } from "./shell-c-roster-panel.mjs?v=1.74.0";
import { strategicPanel } from "./shell-c-strategic-panel.mjs?v=1.74.0";
import { manageSurface, bulkBar, sortControls, performanceChip, selectBox, orderButtons, MEMBER_COPY } from "./shell-c-member-tools.mjs?v=1.74.0";

// Cloud profiles mark left players; the existing app locks their switches, so does the shell.
const former = m => m.cocSyncState === "former";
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
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Kader" }), h("h1", { text: "Kader" }),
    h("p", { class: "pl-sub", text: state.members.length ? `${participants(state.members).length} von ${state.members.length} im Plan` : "Noch keine Spieler im Kader" })), h("div", { class: "pl-actions" }, ctx.helpButton("kader"))));
  page.append(...[environmentHint(ctx), draftBanner(ctx)].filter(Boolean));
  if (!editable) page.append(banner({ title: "Nur lesen", text: "Den Kader ändern Vize und Eigentümer.", tone: "info", iconName: "lock" }));
  const searchbar = h("div", { class: "pl-searchbar" },
    field({ label: "Spieler suchen", id: "kader-q", value: state.kader.query, placeholder: "Name oder Tag", key: "kader-q", onInput: v => ctx.set(s => ({ kader: { ...s.kader, query: v } })) }),
    h("div", { class: "pl-field" }, h("span", { class: "pl-label", text: "Anzeigen" }), segmented([{ value: "all", label: "Alle" }, { value: "in", label: "Dabei" }, { value: "out", label: "Nicht dabei" }, ...(tools ? [{ value: "fixed", label: "Fix" }] : [])], state.kader.filter, v => ctx.set(s => ({ kader: { ...s.kader, filter: v } })), { label: "Filter", key: "kader-f" })));
  const items = rows.map(m => h("div", { class: "pl-member" },
    h("span", { class: "pl-row-main pl-row-pick" }, selecting ? selectBox(ctx, m, selected.has(m.id)) : null, h("span", { class: "pl-row-text" }, h("span", { class: "pl-row-title", text: m.name }),
      h("span", { class: "pl-row-sub" }, thBadge(m.townHall), m.playerTag ? " · " + m.playerTag : null))),
    h("span", { class: "pl-ctl" }, m.fixed && m.participating ? chip("Fix", "gold") : null, orderButtons(ctx, m),
      m.note && editable && ctx.source.memberDetail ? button("Notiz", { variant: "quiet", key: "note:" + m.id, onClick: () => ctx.openMemberDetail(m.id), title: m.note }) : null,
      performanceChip(view, m.id),
      check("Dabei", m.participating, v => ctx.updateMember(m.id, { participating: v }), { disabled: !editable || former(m), key: "in:" + m.id, ariaLabel: `${m.name}: dabei` }),
      ctx.source.memberDetail ? button("Details", { variant: "quiet", key: "detail:" + m.id, onClick: () => ctx.openMemberDetail(m.id), title: `Details zu ${m.name}` }) : null,
      check("Fix", m.fixed, v => ctx.updateMember(m.id, { fixed: v }), { disabled: !editable || former(m), key: "fix:" + m.id, ariaLabel: `${m.name}: fix gesetzt` }))));
  const sync = rosterPanel(ctx);
  if (sync) page.append(sync);
  const strategic = strategicPanel(ctx, "kader"); // Intelligenter Planer (Beta): roster recommendations, only with the existing app's release lock
  if (strategic) page.append(strategic);
  const sorter = tools ? sortControls(ctx) : null;
  if (canAdd) page.append(manageSurface(ctx));
  page.append(surface({}, searchbar, sorter, view?.coverage ? h("p", { class: "pl-hint", role: "status", text: view.coverage }) : null));
  const selectToggle = selectionTools && state.members.length ? button(selecting ? "☑ Auswahl aktiv" : "☑ Mehrfachauswahl", { variant: selecting ? "primary" : "quiet", key: "m-select", title: selecting ? "Mehrfachauswahl verlassen" : "Mehrere Spieler auswählen",
    onClick: () => ctx.set(s => ({ kader: { ...s.kader, selecting: !s.kader.selecting, selected: [] } })) }) : null;
  if (selecting) page.append(bulkBar(ctx, rows.map(m => m.id)));
  page.append(surface({ flush: true, title: `${rows.length} Spieler`, actions: selectToggle }, rows.length ? list(items) : h("p", { class: "pl-muted pl-inset", text: state.members.length ? "Kein Spieler entspricht dem Filter." : "Noch keine Mitglieder. " + (!view?.cloud && selectionTools ? MEMBER_COPY.emptyLocal : view?.cloud && !view.viewer ? ROSTER_COPY.emptyLinked : "") })));
  return page;
}
