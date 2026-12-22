// GENERIERT aus planner-ui/components/plan-tools.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Plan page tools of the existing app, natively in the shell: reset / new CWL / archive, swap text, performance display per player,
// day view (all days / single day), CWL data refresh and "Auswahl erklärt" with the what-if simulation.
// Every number and text comes from the existing app (`source.planTools`, read models `getPlanTools` / `getWhy`); the shell only renders
// and calls the same functions as the buttons of the plan page. Refusals come back as {ok:false, reason}.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { button, surface, segmented, openDialog, chip } from "./shell-c-ui.mjs?v=1.74.0";
import { canPlanEdit } from "./shell-permissions.mjs?v=1.74.0";

const SILENT = new Set(["cancelled"]);
const say = (ctx, res) => { if (res && !res.ok && !SILENT.has(res.reason)) ctx.toast(res.message || ctx.commandMessage(res.reason)); return res; };
/** The legacy button labels start with a symbol ("↻ ", "🔄 "); the shell has its own icons. */
export const plainLabel = text => String(text ?? "").replace(/^[^\p{L}\p{N}]+/u, "");

/** Pure: the tools model of a state (what is offered), without DOM. */
export function planToolsModel(state, source) {
  const t = state.planTools, api = source?.planTools;
  if (!t || !api) return null;
  return {
    manage: t.manage.visible && canPlanEdit(state) ? { label: plainLabel(t.manage.label) } : null,
    metric: t.metric.enabled ? { value: t.metric.value, options: [{ value: "combined", label: "Kombi-Form" }, { value: "current-cwl", label: "CWL aktuell" }] } : null,
    dayView: t.dayView, liveRefresh: t.liveRefresh && !state.localProfile, apiLinked: t.apiLinked,
  };
}

/** Performance lines of one player in the lineup (same lines as the plan card of the existing app). null when the app gives none. */
/** "No data" lines that are word for word the same for every player of a day, so the day can say them once (class → label). */
export function sharedGaps(state, ids) {
  const shared = new Map();
  if (ids.length < 2) return shared;
  for (const line of state.planTools?.performance?.[ids[0]]?.lines || [])
    if (line.label.includes("–") && ids.every(id => state.planTools.performance[id]?.lines?.some(l => l.cls === line.cls && l.label === line.label))) shared.set(line.cls, line.label);
  return shared;
}

export function planPerformance(state, id, shared = null) {
  const p = state.planTools?.performance?.[id], lines = p?.lines?.filter(l => !shared?.has(l.cls));
  if (!lines?.length) return null;
  return h("span", { class: "pl-perf", "data-perf-id": id },
    lines.map(l => h("span", { class: "pl-perf-line", "data-line": l.cls, title: l.title, "aria-label": l.label + " · " + l.title, text: l.label })));
}

export function planToolsPanel(ctx) {
  const { state } = ctx, m = planToolsModel(state, ctx.source);
  if (!m) return null;
  const api = ctx.source.planTools, body = h("div", { class: "pl-stack pl-plan-tools" });
  if (m.metric) {
    const sel = h("select", { class: "pl-select", id: "plan-metric", "data-key": "plan-metric", "aria-label": "Leistungsanzeige im Plan" }, m.metric.options.map(o => h("option", { value: o.value, text: o.label })));
    sel.value = m.metric.value;
    sel.addEventListener("change", () => say(ctx, api.setMetric(sel.value)));
    body.append(h("div", { class: "pl-field" }, h("label", { for: "plan-metric", text: "Leistungsanzeige" }), sel));
  }
  body.append(h("div", { class: "pl-field" }, h("span", { class: "pl-label", text: "Tagesansicht" }),
    segmented([{ value: "single", label: "Einzeltag" }, { value: "all", label: "Alle Tage" }], m.dayView, v => say(ctx, api.setDayView(v)), { label: "Tagesansicht", key: "dayview", role: "group" })));
  const actions = h("div", { class: "pl-actions" });
  if (m.liveRefresh) {
    const btn = button("CWL-Daten aktualisieren", { iconName: "refresh", key: "live-refresh", onClick: async () => {
      const label = btn.querySelector("span"); btn.disabled = true; btn.setAttribute("aria-busy", "true"); label.textContent = "CWL wird geladen …";
      try { say(ctx, await api.refreshLive()); } finally { if (btn.isConnected) { btn.disabled = false; btn.removeAttribute("aria-busy"); label.textContent = "CWL-Daten aktualisieren"; } }
    } });
    actions.append(btn);
  }
  if (m.manage) actions.append(button(m.manage.label, { key: "plan-manage", onClick: async () => { say(ctx, await api.manage()); } }));
  if (actions.childNodes.length) body.append(actions);
  return surface({ title: "Plan-Werkzeuge" }, body);
}

/** "Wechseltext kopieren" (local plan) or "Plan-Rotation kopieren (ohne Clash)" (Clash-linked clan): same command and text as the existing button. */
export function copyChangesButton(ctx, day) {
  const { state } = ctx, api = ctx.source.planTools;
  if (!api || !state.planTools || day < 2) return null;
  return button(state.planTools.apiLinked ? "Plan-Rotation kopieren (ohne Clash)" : "Wechseltext kopieren", { iconName: "share", key: "copy-changes:" + day, onClick: () => say(ctx, api.copyChanges(day)) });
}

/** "Gesamtplan kopieren": the existing app's own text where there is one; a guest draft or preview uses the plain export. */
export function copyFullPlan(ctx, fallbackText) {
  const api = ctx.source.planTools;
  if (api?.copyFullPlan && ctx.state.planTools) return say(ctx, api.copyFullPlan());
  return ctx.copyText(fallbackText());
}

/** ⓘ of a day card. */
export function whyButton(ctx, day) {
  if (!ctx.source.planTools || !ctx.state.planTools) return null;
  return h("button", { class: "pl-icon-btn pl-why", type: "button", "data-key": "why:" + day, title: "Auswahl erklären", "aria-label": `Auswahl für Tag ${day} erklären`, text: "ⓘ", onClick: () => openWhyDialog(ctx, day) });
}

export function openWhyDialog(ctx, day) {
  const api = ctx.source.planTools, model = api?.why(day);
  if (!model) { ctx.toast("Diese Erklärung gibt es gerade nicht."); return; }
  const rows = model.rows.length
    ? h("ul", { class: "pl-list pl-why-rows" }, model.rows.map(r => h("li", { class: "pl-why-row" },
        h("div", { style: "min-width:0;flex:1" }, h("b", { text: r.name }),
          h("div", { class: "pl-muted", text: `${r.role} · ${r.before} zuvor · ${r.soon} spätere mögliche Tage${r.townHall ? ` · RH${r.townHall}` : ""} · ${r.weight}` })),
        chip(r.selected ? "Dabei" : "Draußen", r.selected ? "good" : "gold"))))
    : h("p", { class: "pl-muted", text: "Keine Spieler vorhanden." });
  const body = h("div", { class: "pl-stack" }, h("p", { class: "pl-muted", "data-key": "why-explanation", text: model.explanation }), rows);
  if (model.whatIf.available) {
    const people = model.whatIf.people, result = h("div", { class: "pl-stack pl-whatif-result", role: "status", "aria-live": "polite", "data-key": "whatif-result" });
    const player = h("select", { class: "pl-select", id: "whatif-player", "data-key": "whatif-player", "aria-label": "Spieler" }, people.map(p => h("option", { value: p.id, text: p.name })));
    const rule = h("select", { class: "pl-select", id: "whatif-rule", "data-key": "whatif-rule", "aria-label": "Testweise Tagesregel auswählen" }, [h("option", { value: "auto", text: "AUTO · Planer entscheidet" }), h("option", { value: "must", text: "MUSS · einsetzen" }), h("option", { value: "out", text: "RAUS · aussetzen" })]);
    const suggest = () => { const p = people.find(x => x.id === player.value); rule.value = p?.inLineup ? "out" : "must"; result.replaceChildren(); };
    const run = button("Auswirkungen berechnen", { key: "whatif-run", disabled: !people.length, onClick: () => {
      result.replaceChildren(...api.whyWhatIf(day, player.value, rule.value).map(i => i.kind === "heading" ? h("h4", { text: i.text }) : i.kind === "foot" ? h("p", { class: "pl-hint", text: i.text }) : h("p", { class: i.conflict ? "pl-whatif-conflict" : "pl-muted", text: i.text })));
    } });
    player.addEventListener("change", suggest); rule.addEventListener("change", () => result.replaceChildren()); suggest();
    body.append(h("details", { class: "pl-whatif", "data-key": "whatif" }, h("summary", {}, "Was wäre, wenn …? ", h("small", { class: "pl-hint", text: "Tagesregel unverbindlich testen" })),
      h("div", { class: "pl-stack", style: "margin-top:10px" },
        h("p", { class: "pl-hint", text: "Die Vorschau rechnet den gesamten CWL-Plan mit dem bisherigen fairen Planer neu. Sie speichert nichts und ändert keine Clash-Aufstellung." }),
        h("div", { class: "pl-field" }, h("label", { for: "whatif-player", text: "Spieler" }), player),
        h("div", { class: "pl-field" }, h("label", { for: "whatif-rule", text: "Tagesregel" }), rule), run, result)));
  }
  return openDialog({ title: model.title, body, wide: true });
}
