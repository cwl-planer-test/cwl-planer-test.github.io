// GENERIERT aus planner-ui/components/strategic-panel.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Intelligenter Planer (Beta) natively in the shell: roster recommendations on the Kader page, planning mode and daily strategy on the Plan page.
// Same controller and same display models as the existing view (cwl-strategic-pilot-controller.mjs / -model.mjs); context, preview, setting and publish
// go through the existing app's functions (source.strategic), so the release lock (staging flag or server grant), roles and all guards are the old ones.
// The panel is one persistent node (like the Clash comparison panel): inputs, open sections and the running preview survive page re-renders.
import { h, icon } from "./shell-dom.mjs?v=1.74.0";
import { banner, button } from "./shell-c-ui.mjs?v=1.74.0";
import { createStrategicController } from "./cwl-strategic-pilot-controller.mjs?v=1.74.0";
import { ANSWER_OPTIONS, FILTER_OPTIONS, FORMAT_SIZES, DAY_COUNTS, MODE_OPTIONS, decisionModel, dailyModel, rosterModel, rosterScenario } from "./cwl-strategic-pilot-model.mjs?v=1.74.0";

let slot = null;

const opt = ([value, label]) => h("option", { value, text: label });
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/** Which page shows the panel for a context: roster phase on Kader, daily phase on Plan. */
export const strategicPlace = c => (!c ? null : c.phase === "roster" ? "kader" : c.phase === "daily" ? "plan" : null);

function build(source, hooks) {
  const api = source.strategic, el = {};
  const select = (key, label, options) => { const s = h("select", { class: "pl-select", id: "strat-" + key, "data-key": "strat-" + key }, options); return [s, h("div", { class: "pl-field" }, h("label", { for: "strat-" + key, text: label }), s)]; };
  const root = h("details", { class: "pl-surface pl-strat", "data-key": "strategic", hidden: true });
  el.summary = h("summary", { "data-key": "strat-summary", text: "Intelligenter Planer · Beta" });
  el.subtitle = h("p", { class: "pl-muted", "data-key": "strat-subtitle" });
  // steps (roster workspace)
  el.stepbar = h("div", { class: "pl-seg", role: "group", "aria-label": "Kaderplanung Schritte", "data-key": "strat-steps", hidden: true });
  el.steps = new Map();
  for (const [key, text] of [["config", "1 · Konfiguration"], ["participation", "2 · Teilnahme"], ["result", "3 · Ergebnis"]]) {
    const b = h("button", { type: "button", "data-key": "strat-step:" + key, "aria-pressed": String(key === "config"), text });
    b.addEventListener("click", () => ctl.selectStep(key, true)); el.steps.set(key, b); el.stepbar.append(b);
  }
  // settings
  const [mode, modeField] = select("mode", "Leistungsmodus", MODE_OPTIONS.map(opt)); el.mode = mode;
  mode.addEventListener("change", () => { void ctl.setModeValue(mode.value); });
  el.modeNote = h("p", { class: "pl-hint", "data-key": "strat-mode-note" });
  el.autoStatus = h("p", { class: "pl-hint", role: "status", "data-key": "strat-auto-status" });
  el.auto = h("button", { type: "button", class: "pl-btn", id: "strat-auto", "data-key": "strat-auto", role: "switch" }); el.auto.addEventListener("click", () => { void ctl.toggleAuto(); });
  el.settingsStatus = h("p", { class: "pl-hint", role: "status", "data-key": "strat-settings-status", hidden: true });
  // roster draft
  const [format, formatField] = select("format", "CWL-Format", FORMAT_SIZES.map(n => opt([String(n), n + " gegen " + n]))); el.format = format;
  const [days, daysField] = select("days", "Angenommene Kriegstage", DAY_COUNTS.map(n => opt([String(n), n + " Tage"]))); el.days = days;
  format.addEventListener("change", () => ctl.setFormat(format.value)); days.addEventListener("change", () => ctl.setDays(days.value));
  el.search = h("input", { class: "pl-input", type: "search", id: "strat-search", name: "cwl_participation_filter_query", autocomplete: "off", placeholder: "Spieler suchen", "aria-label": "Teilnehmer suchen", "data-key": "strat-search", "data-1p-ignore": "", "data-lpignore": "true" });
  el.search.addEventListener("input", () => ctl.setSearch(el.search.value));
  el.counts = h("p", { class: "pl-hint", role: "status", "data-key": "strat-counts" });
  el.answers = h("div", { class: "pl-strat-answers", "data-key": "strat-answers" });
  el.participation = h("details", { class: "pl-strat-participation", "data-key": "strat-participation" }, h("summary", { text: "Teilnahme erfassen (optional)" }),
    h("p", { class: "pl-muted", text: "Übertrage bekannte Antworten aus eurer Abstimmung. Nicht beantwortete Spieler bleiben offen. Nur für diesen Entwurf." }), el.counts, h("div", { class: "pl-field" }, el.search), el.answers);
  el.draft = h("div", { class: "pl-stack", "data-key": "strat-draft" }, formatField, daysField, el.participation);
  el.countPreview = h("p", { class: "pl-hint", "data-key": "strat-count-preview", hidden: true });
  el.sharedLink = h("button", { type: "button", class: "pl-btn", "data-key": "strat-shared-members", text: "Mitgliedervorgaben bearbeiten", hidden: true });
  el.sharedLink.addEventListener("click", () => hooks.toMemberList());
  el.calc = h("button", { type: "button", class: "pl-btn primary", id: "strat-calc", "data-key": "strat-calc" }); el.calc.addEventListener("click", () => { void ctl.run(); });
  el.feedback = h("p", { class: "pl-hint", "data-key": "strat-feedback", hidden: true });
  el.controls = h("div", { class: "pl-stack pl-strat-controls", "data-key": "strat-controls" }, h("h3", { text: "Planungsmodus", "data-key": "strat-live-heading" }), el.autoStatus, el.auto, modeField, el.modeNote, el.settingsStatus, el.draft, el.countPreview, el.sharedLink, el.calc, el.feedback);
  // participation pane of the roster workspace: the same details node moves between the controls and this pane
  el.partPane = h("section", { class: "pl-stack", "data-key": "strat-part-pane", hidden: true }, h("h3", { text: "Teilnahme erfassen" }));
  // result
  el.status = h("p", { class: "pl-hint", role: "status", "data-key": "strat-status" });
  el.results = h("div", { class: "pl-stack", "data-key": "strat-results" });
  el.details = h("details", { class: "pl-strat-details", "data-key": "strat-details", hidden: true }, h("summary", { text: "Spielerdetails" }));
  el.rows = h("div", { class: "pl-stack", "data-key": "strat-rows" }); el.details.append(el.rows);
  el.resultPane = h("div", { class: "pl-stack", "data-key": "strat-result-pane" }, el.status, el.results, el.details);
  root.append(el.summary, h("div", { class: "pl-stack pl-strat-body" }, el.subtitle, el.stepbar, el.controls, el.partPane, el.resultPane));

  const state = { epoch: -1, focus: 0, shown: undefined, shownInterim: false, shownCtx: null, answersKey: null };
  const ctl = createStrategicController({
    getContext: () => api.context(), load: (...a) => api.load(...a), setMode: (...a) => api.setMode(...a), publish: (...a) => api.publish(...a),
    showMember: (id, c) => hooks.showMember(id, c), isOpen: () => root.open,
  });

  // ------------------------------------------------------------ blocks
  const line = (a, b) => h("div", { class: "pl-strat-line" }, h("span", { text: a }), h("b", { text: b }));
  const change = c => h("div", { class: "pl-strat-change" }, h("b", { text: "Tag " + c.day }), h("span", { class: "out", text: "↓ Raus: " + (c.removed.join(", ") || "–") }), h("span", { class: "in", text: "↑ Rein: " + (c.added.join(", ") || "–") }));
  function blocks(parent, list) {
    for (const b of list) {
      if (b.t === "h3" || b.t === "h4") parent.append(h(b.t, { text: b.text }));
      else if (b.t === "p") parent.append(h("p", { class: "pl-muted", text: b.text }));
      else if (b.t === "small") parent.append(h("small", { class: "pl-hint", text: b.text }));
      else if (b.t === "strong") parent.append(h("b", { text: b.text }));
      else if (b.t === "line") parent.append(line(b.a, b.b));
      else if (b.t === "change") parent.append(change(b));
      else if (b.t === "notice") parent.append(banner({ title: b.title, text: b.text, tone: b.kind === "warning" ? "" : "info", iconName: b.kind === "warning" ? "alert" : "check" }));
      else if (b.t === "overview") parent.append(h("div", { class: "pl-stack", "data-key": "strat-overview" }, h("p", { text: b.status }), h("small", { class: "pl-hint", text: b.data })));
      else if (b.t === "decision") decision(parent, b.model);
      else if (b.t === "section") { const s = h("section", { class: "pl-stack " + b.cls, "data-key": b.cls }); blocks(s, b.blocks); parent.append(s); }
      else if (b.t === "details") { const d = h("details", { class: "pl-strat-group", "data-key": "strat-group" }, h("summary", { text: b.summary })); blocks(d, b.blocks); parent.append(d); }
      else if (b.t === "cards") { const g = h("div", { class: "pl-strat-cards" }); for (const c of b.cards) { const card = h("div", { class: "pl-strat-card" }); blocks(card, c); g.append(card); } parent.append(g); }
      else if (b.t === "publish" && ctl.canPublish) {
        const apply = button(b.label, { variant: "primary", key: "strat-publish", onClick: () => { void ctl.publishResult(); } });
        parent.append(apply, h("p", { class: "pl-muted", text: b.note }));
      }
    }
  }
  function decision(parent, m) {
    const section = h("section", { class: "pl-stack pl-strat-decision", "data-key": "strat-decision" }, h("h4", { text: m.title }), h("p", { class: "pl-muted", text: m.intro }));
    blocks(section, m.repair);
    if (m.empty) { section.append(h("p", { class: "pl-muted", text: m.empty })); parent.append(section); return; }
    const host = h("div", { class: "pl-stack", "data-key": "strat-day-host" });
    const day = h("select", { class: "pl-select", id: "strat-day", "data-key": "strat-day" }, m.days.map(d => opt([d.value, d.label])));
    day.value = m.defaultDay;
    const draw = () => { host.replaceChildren(); blocks(host, m.blocksFor(day.value)); };
    day.addEventListener("change", draw);
    section.append(h("div", { class: "pl-field" }, h("label", { for: "strat-day", text: m.dayLabel }), day), host); draw(); parent.append(section);
  }
  function roster(s) {
    el.results.replaceChildren(); el.rows.replaceChildren(); el.details.hidden = true;
    const shared = Boolean(api.context()?.sharedParticipation), m = rosterModel(s, { shared });
    if (m.kind === "issues") {
      el.results.append(banner({ title: m.title, text: m.message, tone: "", iconName: "alert" }), h("p", { class: "pl-muted", text: m.formatText }), h("ul", { class: "pl-strat-issues" }, m.issues.map(i => h("li", { text: i }))), h("p", { class: "pl-muted", text: m.after }));
      return;
    }
    el.details.hidden = false;
    const choice = h("select", { class: "pl-select", "aria-label": "Kaderoption", "data-key": "strat-scenario" }, m.scenarios.map(sc => opt([sc.value, sc.label])));
    const filter = h("select", { class: "pl-select", "aria-label": "Spieler filtern", "data-key": "strat-filter" }, FILTER_OPTIONS.map(opt));
    const overview = h("div", { class: "pl-strat-metrics", "data-key": "strat-metrics" });
    const notes = h("div", { class: "pl-stack", "data-key": "strat-notes" }, m.notes.map(n => h("p", { class: "pl-muted", text: n })));
    el.results.append(h("h3", { text: m.heading }), h("p", { class: "pl-muted", "data-key": "strat-format-hint", text: m.formatText }), choice, overview);
    const selected = () => {
      const v = rosterScenario(s, { size: choice.value, filter: filter.value, shared: Boolean(api.context()?.sharedParticipation), workspace: true });
      overview.replaceChildren(); el.rows.replaceChildren(h("div", { class: "pl-field" }, filter));
      for (const b of v.overview) {
        if (b.t === "metric") overview.append(h("div", { class: "pl-strat-metric", "data-key": "strat-metric" }, h("small", { text: b.label }), h("b", { text: b.value })));
        else if (b.t === "hint" || b.t === "conditional") overview.append(h("p", { class: "pl-hint", "data-key": "strat-hint", text: b.text }));
        else if (b.t === "line") overview.append(line(b.a, b.b));
        else overview.append(h("p", { class: "pl-muted", text: b.text }));
      }
      const body = h("tbody");
      for (const x of v.rows) {
        const who = h("th", { scope: "row" },
          ctl.canJump ? h("button", { type: "button", class: "pl-link pl-strat-jump", "data-key": "strat-jump:" + x.id, "aria-label": x.name + " in Mitgliederliste anzeigen", text: x.name, onClick: () => { ctl.jump(x.id, () => {}); } }) : h("span", { text: x.name }),
          h("small", { class: "pl-hint", text: x.sub }), x.suitability ? h("small", { class: "pl-strat-suit", text: x.suitability }) : null);
        body.append(h("tr", { "data-change": String(x.changed), "data-key": "strat-row:" + x.id }, who, h("td", { text: x.standard }), h("td", { text: x.proposed })));
      }
      if (!v.rows.length) body.append(h("tr", {}, h("td", { colspan: "3", text: v.empty })));
      el.rows.append(h("table", { class: "pl-strat-table", "aria-label": v.tableLabel, "data-key": "strat-table" }, h("thead", {}, h("tr", {}, v.columns.map(c => h("th", { scope: "col", text: c })))), body), notes);
    };
    choice.addEventListener("change", selected); filter.addEventListener("change", () => { selected(); filter.focus({ preventScroll: true }); }); selected();
  }
  function daily(s, c) {
    el.results.replaceChildren(); el.rows.replaceChildren(); el.details.hidden = false;
    const d = dailyModel(s, c); blocks(el.results, d.blocks);
    const p = d.player, medalPane = h("section", { class: "pl-stack", "data-key": "strat-medals" }), targetPane = h("section", { class: "pl-stack", "data-key": "strat-targets" });
    const medals = h("button", { type: "button", class: "pl-btn", "data-key": "strat-tab:medals", text: "8-Sterne-Ziele" }), targets = h("button", { type: "button", class: "pl-btn", "data-key": "strat-tab:targets", text: "Angriffsziele" });
    const show = t => { medalPane.hidden = t; targetPane.hidden = !t; medals.setAttribute("aria-pressed", String(!t)); targets.setAttribute("aria-pressed", String(t)); };
    medals.addEventListener("click", () => show(false)); targets.addEventListener("click", () => show(true)); show(false);
    const grid = h("div", { class: "pl-strat-medal-grid" });
    medalPane.append(h("p", { class: "pl-muted", text: p.medalIntro }), grid);
    for (const m of p.medals) grid.append(h("div", { class: "pl-strat-medal" }, h("span", { text: m.name }), h("b", { text: m.stars }), m.note !== null ? h("small", { class: "pl-hint", text: m.note }) : null));
    if (p.targetsEmpty) targetPane.append(h("p", { class: "pl-muted", text: p.targetsEmpty }));
    blocks(targetPane, p.targets);
    el.rows.append(h("div", { class: "pl-seg", role: "group", "aria-label": "Berechnungsdetails" }, medals, targets), medalPane, targetPane);
  }
  function applyResult(s) {
    if (s.result === state.shown && s.interim === state.shownInterim && (!s.interim || s.resultCtx === state.shownCtx)) return;
    state.shown = s.result; state.shownInterim = s.interim; state.shownCtx = s.resultCtx;
    el.results.replaceChildren(); el.rows.replaceChildren();
    if (!s.result) { el.details.hidden = true; if (s.interim) decision(el.results, decisionModel({}, s.resultCtx)); return; }
    if (s.result.kind === "roster") roster(s.result); else daily(s.result, s.resultCtx);
  }
  function applyAnswers(s) {
    const list = s.draft.candidates, key = JSON.stringify(list.map(m => [m.id, m.label, m.tag]));
    if (key !== state.answersKey) {
      state.answersKey = key; el.answers.replaceChildren();
      for (const m of list) {
        const sel = h("select", { class: "pl-select", "aria-label": "Teilnahme " + m.name + " " + m.tag, "data-key": "strat-answer:" + m.id }, ANSWER_OPTIONS.map(opt));
        sel.addEventListener("change", () => ctl.setAnswer(m.id, sel.value));
        el.answers.append(h("div", { class: "pl-strat-answer" }, h("span", { text: m.label }), sel));
      }
      if (!list.length) el.answers.append(h("p", { class: "pl-muted", text: s.draft.empty }));
    }
    for (const sel of el.answers.querySelectorAll("select")) { const m = list.find(x => x.id === sel.dataset.key.slice("strat-answer:".length)); if (m && sel.value !== m.answer) sel.value = m.answer; sel.disabled = s.draft.disabled; }
  }
  function apply(s) {
    if (s.epoch !== state.epoch) { state.epoch = s.epoch; root.open = slot?.where === "plan"; el.details.open = false; el.participation.open = false; state.answersKey = null; el.answers.replaceChildren(); el.search.value = ""; }
    root.hidden = s.hidden;
    const st = s.steps;
    el.stepbar.hidden = !st.active; el.countPreview.hidden = !st.active; el.feedback.hidden = !st.active; el.sharedLink.hidden = st.sharedLinkHidden;
    el.steps.get("participation").hidden = st.participationHidden; setText(el.steps.get("config"), st.configLabel); setText(el.steps.get("result"), st.resultLabel);
    if (s.hidden) return;
    setText(el.summary, s.summary); setText(el.subtitle, s.subtitle);
    el.draft.hidden = !s.draft.visible; applyAnswers(s); setText(el.counts, s.draft.countsText);
    if (el.format.value !== s.draft.format) el.format.value = s.draft.format;
    if (el.days.value !== s.draft.days) el.days.value = s.draft.days;
    if (el.search.value !== s.draft.search) el.search.value = s.draft.search;
    el.format.disabled = el.days.disabled = el.search.disabled = s.draft.disabled;
    if (el.mode.value !== s.mode.value) el.mode.value = s.mode.value;
    el.mode.disabled = s.mode.disabled; setText(el.modeNote, s.mode.note);
    el.autoStatus.hidden = s.auto.hidden; el.autoStatus.dataset.active = String(s.auto.active); setText(el.autoStatus, s.auto.status);
    el.auto.hidden = s.auto.hidden; el.auto.setAttribute("aria-checked", String(s.auto.checked)); setText(el.auto, s.auto.label); el.auto.title = s.auto.title; el.auto.disabled = s.auto.disabled;
    el.settingsStatus.hidden = s.settingsStatus.hidden; setText(el.settingsStatus, s.settingsStatus.text);
    el.controls.querySelector('[data-key="strat-live-heading"]').hidden = st.active;
    setText(el.calc, s.button.text); el.calc.disabled = s.button.disabled; root.setAttribute("aria-busy", String(s.ariaBusy));
    setText(el.status, s.status.text); if (s.status.title) el.status.title = s.status.title; else el.status.removeAttribute("title");
    applyResult(s);
    const pb = el.results.querySelector('[data-key="strat-publish"]'); if (pb) pb.disabled = s.busy;
    if (st.active) {
      if (el.participation.parentElement !== el.partPane) el.partPane.append(el.participation);
      el.participation.open = true; el.details.open = true; root.dataset.step = st.current;
      el.controls.hidden = st.controlsHidden; el.partPane.hidden = st.participationPaneHidden; el.resultPane.hidden = st.resultPaneHidden;
      el.steps.get("result").disabled = st.resultDisabled;
      for (const [key, b] of el.steps) b.setAttribute("aria-pressed", String(key === st.current));
      setText(el.countPreview, st.countPreview); setText(el.feedback, st.feedback);
    } else {
      if (el.participation.parentElement !== el.draft) { el.draft.append(el.participation); el.participation.open = false; el.details.open = false; }
      delete root.dataset.step; el.controls.hidden = false; el.partPane.hidden = true; el.resultPane.hidden = false;
    }
    if (s.focus.seq !== state.focus) {
      state.focus = s.focus.seq;
      if (s.focus.step && root.open) { el.steps.get(s.focus.step)?.focus({ preventScroll: true }); el.stepbar.scrollIntoView?.({ block: "start", behavior: "auto" }); }
    }
  }
  ctl.subscribe(c => apply(ctl.snapshot(c)));
  const off = api.subscribe?.(() => { ctl.sync(); });
  return { source, root, ctl, el, where: null, ctx: null, destroy() { off?.(); ctl.destroy(); } };
}

/** The panel for the page `where` ("kader" | "plan"), or null when the existing app offers nothing there (no grant, other phase, no cloud clan, wrong role). */
export function strategicPanel(ctx, where) {
  const api = ctx.source.strategic;
  if (!api) return null;
  if (strategicPlace(api.context()) !== where) return null;
  if (!slot || slot.source !== ctx.source) {
    slot?.destroy();
    slot = build(ctx.source, {
      showMember: id => {
        const m = slot.ctx.state.members.find(x => x.id === id);
        if (!m?.playerTag) return;
        slot.ctx.set(s => ({ kader: { ...s.kader, query: m.playerTag, filter: "all" } }));
        slot.ctx.navigate("kader");
        queueMicrotask(() => document.querySelector('[data-key="kader-q"]')?.scrollIntoView?.({ block: "center" }));
      },
      toMemberList: () => document.querySelector('[data-key="kader-q"]')?.scrollIntoView?.({ block: "center" }),
    });
  }
  slot.ctx = ctx; slot.where = where;
  slot.ctl.setWorkspace(where === "kader" ? "roster" : "daily", { silent: true });
  slot.ctl.sync();
  if (where === "plan" && !slot.opened) { slot.opened = true; slot.root.open = true; }
  return slot.root;
}

/** Test and shutdown helper. */
export function resetStrategicPanel() { slot?.destroy(); slot = null; }
