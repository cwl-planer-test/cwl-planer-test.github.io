// GENERIERT aus planner-ui/views/einsaetze.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Einsätze: one page with fairness, 8★ goal, search, filters, sort and one aligned row per player (tap: day chips). All numbers and texts come
// from the existing app (source.summaryDetail = same model as the old view); unknown numbers stay "–", never 0. A source without that model
// (preview) gets the same rows from the shell's own plan.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, chip, field, emptyState, button, lockedPanel, pill, donePill } from "./shell-c-ui.mjs?v=1.74.0";
import { planModel, rosterEmptyState } from "./shell-v-plan.mjs?v=1.74.0";
import { participants } from "./shell-plan-adapter.mjs?v=1.74.0";

const num = v => (v == null ? "–" : v);
const FILTERS = [["all", "Alle Spieler"], ["zero", "Ohne geplanten Einsatz"], ["played", "Bereits gespielt"], ["future", "Noch geplant"]];
const SORTS = [["default", "Sortieren: Einsätze ↑"], ["open-desc", "Offene Einsätze ↓"], ["open-asc", "Offene Einsätze ↑"], ["stars-asc", "Abstand zu 8★ ↑"], ["stars-desc", "Abstand zu 8★ ↓"],
  ["hit-desc", "3★-Quote ↓"], ["avg-desc", "Ø Sterne ↓"], ["attacks-desc", "Ausgeführte Angriffe ↓"], ["name", "Name A–Z"]];
const GROUPS = [["all", "Alle Spieler"], ["rotation", "Rotierende Spieler"]];
const PROGRESS = [["all", "Alle Ziele"], ["target-open", "Ziel offen"], ["target-met", "Ziel erreicht"]];
const MEDALS = [["all", "Alle 8★"], ["open", "8 Sterne offen"], ["reached", "8 Sterne erreicht"]];
const DEFAULTS = { query: "", legacy: "all", group: "all", progress: "all", medal: "all", sort: "default", open: null, filters: false, unfolded: [] };
const detailOptions = e => ({ ...DEFAULTS, ...(e || {}) });
const dec2 = v => v.toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const select = (label, key, value, options, onChange) => h("label", { class: "pl-field" }, h("span", { class: "pl-label", text: label }),
  h("select", { class: "pl-select", "data-key": "ein-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
    options.map(([v, l]) => h("option", { value: v, selected: v === value ? "" : null, text: l }))));

/** Rows from the shell's own plan, in the shape of summaryDetail. Every planned day of a locked lineup counts as played. */
function planDetail(state, plan, o) {
  const days = state.days ?? 7, q = o.query.trim().toLowerCase();
  const all = participants(state.members).map(m => {
    const chips = plan.days.filter(d => d.lineup.includes(m.id)).map(d => ({ day: d.day, played: d.locked === true, status: d.locked ? " · gespielt" : "", resultLabel: "", title: d.locked ? "Tatsächlich gespielt" : "Geplant" }));
    const played = chips.filter(c => c.played).length;
    return { id: m.id, name: m.name, townHall: m.townHall, fixed: m.fixed === true, rotationLabel: "Rotation", active: false, available: null, deviation: "", played, open: chips.length - played, count: chips.length, unknown: 0, missed: 0, current: null, target: null, goal: null, reserve: false, chips };
  });
  // Fixed players play every day by design and are excluded from the fairness spread.
  const totals = all.filter(r => !r.fixed).map(r => r.count), min = totals.length ? Math.min(...totals) : 0, max = totals.length ? Math.max(...totals) : 0, spread = max - min;
  const keep = { all: () => true, zero: r => !r.count, played: r => r.played > 0, future: r => r.open > 0 }[o.legacy] || (() => true);
  return { cloud: false, compactFilters: false, offseason: false, banner: null, days, total: all.length, rows: all.filter(r => keep(r) && (!q || r.name.toLowerCase().includes(q))),
    rotation: { badge: spread <= 1 ? "sehr fair" : spread === 2 ? "okay" : "ungleich", kind: spread <= 1 ? "ok" : "warn", text: `Einsätze: ${min}–${max} pro Rotationsspieler · Unterschied: ${spread}` },
    legend: "Grün = bereits gespielt · Gold = noch geplant · Grau = kein Einsatz. Gesamt zählt beide zusammen." };
}

/** Green = played or attacked, gold = still open, rest = no planned day (same colours as the legend). Unknown numbers draw nothing. */
const splitBar = (r, days, label) => {
  const width = v => `width:${Math.max(0, Math.min(1, (v ?? 0) / (days || 1))) * 100}%`;
  return h("div", { class: "pl-sum-bar" }, h("span", { class: "pl-split-bar", role: "img", "aria-label": label }, h("i", { class: "done", style: width(r.played) }), h("i", { style: width(r.open) })), h("small", { "aria-hidden": "true", text: `${num(r.count)}/${num(days)}` }), h("span", { class: "pl-sum-daysof", "aria-hidden": "true" }, h("b", { text: num(r.count) }), ` von ${num(days)}`, h("span", { class: "pl-word", text: " Tagen" })));
};
const cwlLine = r => (r.current?.executed ? `CWL bisher · 3★-Quote: ${r.current.hitRate} % (${r.current.threes}/${r.current.executed} AG) · Ø ${dec2(r.current.averageStars)} ★` : "CWL bisher · noch keine Angriffe belegt")
  + (r.unknown ? ` · ${r.unknown} beendete Tage ohne Angriffsbeleg` : "") + (r.missed ? ` · ${r.missed} bestätigte Ausfälle` : "");

/** What an open tile says in full about this CWL, in short for the compact phone tile. null = nothing known yet for this player. */
function shortFacts(r) {
  const facts = [r.current?.executed ? h("span", { title: "3★-Quote in dieser CWL", text: `3★ ${r.current.hitRate} %` }) : null,
    r.missed ? h("span", { class: "bad", text: `${r.missed} ${r.missed === 1 ? "Ausfall" : "Ausfälle"}` }) : null, r.unknown ? h("span", { class: "warn", text: `${r.unknown} ungeklärt` }) : null,
    r.goal ? h("span", { class: "goal " + (r.goal.tone || ""), title: r.goal.label, text: `${r.goal.unknown ? "mind. " : ""}${num(r.goal.stars)}/8 ★` }) : null].filter(Boolean);
  return facts.length ? facts : null;
}

/** Folded text whose open state lives in the shell state: new data must not close what someone is reading. */
function fold(o, set, key, summary, content) {
  const open = o.unfolded.includes(key);
  return h("details", { class: "pl-medal-hint", "data-key": key, open: open ? "" : null },
    h("summary", { text: summary, onClick: e => { e.preventDefault(); set({ unfolded: open ? o.unfolded.filter(k => k !== key) : [...o.unfolded, key] }); } }), content);
}

/** First sentence of the fairness text always, the planner's notes about single players folded: they can be many lines long.
 *  A plan with a conflict has no notes, its reason stays in sight. */
function rotationText(rot, foldNotes) {
  const { text } = rot;
  const cut = rot.kind === "err" ? null : /^(Einsätze: .*?Unterschied: \d+(?: \(Verfügbarkeit nicht berücksichtigt\))?) · (.+)$/s.exec(text);
  const box = h("div", { class: "pl-ein-rotation", role: "status", "data-key": "ein-rotation" }, h("span", { text: cut ? cut[1] : text }));
  if (cut) box.append(foldNotes("ein-notes", "Hinweise des Planers", h("p", { text: cut[2] })));
  return box;
}

export function renderEinsaetze(ctx) {
  const { state } = ctx, o = detailOptions(state.einsaetze);
  const page = h("div", { class: "pl-page" });
  const set = patch => ctx.set(s => ({ einsaetze: { ...detailOptions(s.einsaetze), ...patch } }));
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Einsätze" }), h("h1", { text: "Einsatzverteilung" }),
    h("p", { class: "pl-sub", text: "Wie oft jeder Spieler spielt und noch eingeplant ist." })), h("div", { class: "pl-actions" }, ctx.helpButton("einsaetze"))));
  if (!state.clan) { page.append(emptyState({ title: "Noch kein Clan", message: "Lade zuerst einen Clan über seinen Tag.", action: button("Clan wählen", { onClick: () => ctx.navigate("plan"), variant: "primary" }) })); return page; }
  const plan = planModel(state), own = ctx.source.summaryDetail;
  const d = own ? own(o) : plan.status === "ok" ? planDetail(state, plan, o) : null;
  if (!d?.offseason && plan.status === "error" && !participants(state.members).length && !(state.playedDays || []).length) { page.append(rosterEmptyState(ctx, "Sobald Spieler im Kader stehen, siehst du hier, wie oft jeder spielt.", "die Verteilung")); return page; }
  if (!d && !own) { page.append(lockedPanel({ title: "Noch keine Verteilung", reason: plan.status === "error" ? "Planung nicht vollständig – bitte Vorgaben prüfen." + (plan.message ? " " + plan.message : "") : "Die Verteilung erscheint, sobald die offizielle CWL-Größe bestätigt ist." })); return page; }
  if (!d) { page.append(emptyState({ title: "Gerade nicht verfügbar", message: "Die Einsatzübersicht konnte nicht gelesen werden. Bitte lade die Seite neu.", iconName: "alert" })); return page; }
  if (d.offseason) {
    page.append(surface({ title: "Aktuell keine CWL-Einsätze" }, h("p", { class: "pl-muted", text: "Die bisherige CWL ist vorbei oder es wird noch keine neue Liga geplant. Frühere Einsätze findest du im CWL-Archiv. Sobald die nächste CWL zur Planung bereitsteht, erscheint hier wieder die aktuelle Einsatzverteilung – auch vor dem ersten Kriegstag." }),
      h("div", { class: "pl-actions", style: "margin-top:12px" }, button("Letzte CWL im Archiv ansehen", { variant: "primary", key: "ein-archive", onClick: () => ctx.navigate("archiv") }))));
    return page;
  }
  const unfold = (...a) => fold(o, set, ...a);
  const filtered = d.compactFilters ? (o.group !== "all" || o.progress !== "all" || o.medal !== "all" || o.sort !== "default") : o.legacy !== "all", active = filtered || Boolean(o.query.trim());
  const legacyList = FILTERS.map(([v, l]) => [v, v === "played" && d.cloud ? "Bereits angegriffen" : v === "future" && d.cloud ? "Noch offen/geplant" : l]);
  const rot = d.rotation, selects = d.compactFilters
    ? [select("Spielergruppe", "group", o.group, GROUPS, v => set({ group: v })), select("Einsatzziel", "progress", o.progress, PROGRESS, v => set({ progress: v })), select("8-Sterne-Ziel", "medal", o.medal, MEDALS, v => set({ medal: v })), select("Sortierung", "sort", o.sort, SORTS, v => set({ sort: v }))]
    : [select("Anzeigen", "legacy", o.legacy, legacyList, v => set({ legacy: v }))];
  const card = surface({ flush: true, cls: "pl-sumlist" },
    h("div", { class: "pl-ein-lead" }, h("span", { "data-key": "ein-badge" }, chip(rot.badge, rot.kind === "ok" ? "good" : rot.kind === "warn" ? "gold" : "bad")), rotationText(rot, unfold)),
    d.banner ? h("div", { class: "pl-ein-goal", role: "status", "aria-live": "polite", "data-key": "ein-banner" }, h("p", { text: d.banner.text }),
      d.banner.suggestion ? unfold("ein-suggestion", d.banner.suggestion.summary, h("p", { text: d.banner.suggestion.body })) : null) : null,
    h("div", { class: "pl-toolbar pl-ein-tools" + (o.filters ? " open" : ""), "data-key": "ein-tools" },
      field({ label: "Spieler suchen", id: "ein-q", value: o.query, placeholder: "Spieler suchen", key: "ein-q", onInput: v => set({ query: v }) }),
      h("div", { class: "pl-toolbar-acts" }, button(filtered ? "Filter aktiv" : "Filter", { key: "ein-filters", onClick: () => set({ filters: !o.filters }) }),
        active ? button("Zurücksetzen", { variant: "quiet", key: "ein-reset", title: "Filter und Suche zurücksetzen", onClick: () => set({ query: "", legacy: "all", group: "all", progress: "all", medal: "all", sort: "default" }) }) : null),
      h("div", { class: "pl-sortbar" }, selects)));
  card.querySelector('[data-key="ein-filters"]').setAttribute("aria-expanded", String(o.filters));
  const tapHint = state.compactTiles ? h("span", { class: "pl-tap-hint", text: "Antippen zeigt mehr" }) : null;
  // A line that is the same for every shown player reads once above the list.
  const common = d.cloud && d.rows.length > 1 && d.rows.every(r => cwlLine(r) === cwlLine(d.rows[0])) ? cwlLine(d.rows[0]) : null;
  card.append(h("div", { class: "pl-hint pl-ein-legend" }, h("b", { role: "status", "aria-live": "polite", text: `${d.rows.length} von ${d.total} Spielern` }), common ? [" · ", h("span", { "data-key": "ein-common", text: common })] : null,
    tapHint, unfold("ein-colors", "Farben erklärt", h("span", { "data-key": "ein-legend", text: d.legend }))));
  page.append(card);
  if (!d.rows.length) { card.append(emptyState({ title: "Keine Spieler für diese Auswahl", message: "Suche oder Filter anpassen." })); return page; }
  const days = d.days, anyFacts = state.compactTiles && d.cloud && d.rows.some(shortFacts);
  card.append(h("div", { class: "pl-sum-rows pl-tiles" }, d.rows.map(r => {
    const open = o.open === r.id, label = `Einsatztage für ${r.name} ${open ? "schließen" : "anzeigen"}`;
    const rh = r.townHall ? `RH ${r.townHall}` : "", meta = `${rh ? " · " : ""}${r.fixed ? "Fix" : r.rotationLabel}${r.active ? ` · ${num(r.available)} von ${num(days)} Tagen verfügbar` : ""}`;
    const a11y = d.cloud ? `${num(r.played)} Angriffe ausgeführt, ${num(r.open)} offen, ${num(r.unknown)} ungeklärt` : `${num(r.count)} von ${num(days)} Kriegstagen eingeplant`;
    const insights = [];
    if (d.cloud && !common) insights.push(h("span", { class: "pl-sum-cwl" }, cwlLine(r).split(" · ").flatMap((t, i) => [i ? h("span", { class: "pl-sr", text: " · " }) : null, h(i && (r.current?.executed || r.missed) ? "b" : "span", { class: /bestätigte Ausfälle/.test(t) ? "bad" : null, text: t })])));
    if (d.cloud && r.target) insights.push(h("span", { class: "pl-sum-target", text: r.target.status === "unknown" ? "Einsatzstand · Daten unklar" : `${r.target.source === "planned" ? "Im Plan: " : "Ziel: "}${num(r.played)}/${num(r.target.exact)} Einsätze · ${r.target.status === "reached" ? "erledigt" : "offen"}` }));
    if (r.goal) { insights.push(h("span", { class: "pl-sum-goal " + (r.goal.tone || ""), text: `CWL: ${r.goal.unknown ? "mind. " : ""}${num(r.goal.stars)}/8 ★ · ${r.goal.label}` }), h("span", { text: `${num(r.goal.attackCount)} Angriffe erfasst · ${num(r.goal.futureAttacks)} offen/geplant` })); }
    if (r.reserve) insights.push(h("span", { class: "pl-sum-reserve", title: "Ein vierter Einsatz erfordert bei einem festen Ziel eine Anpassung und einen manuellen Tausch", text: "Tag 7 als mögliche 8★-Reserve frei" }));
    return h("div", { class: "pl-tile pl-sumrow" + (state.compactTiles ? " pl-tile-fold" : "") + (open ? " open" : ""), "data-key": "sum:" + r.id },
      h("button", { type: "button", class: "pl-sum-toggle", "aria-expanded": String(open), "aria-controls": open ? "ein-days-" + r.id : null, "aria-label": label, title: label, "data-key": "sum-toggle:" + r.id, onClick: () => set({ open: open ? null : r.id }) },
        h("b", { class: "pl-row-title", text: r.name }), h("span", { class: "pl-row-sub" }, rh, h("span", { class: "pl-sum-meta", text: meta }))),
      h("div", { class: "pl-sum-numbers", "aria-label": `${a11y}, ${num(r.count)} gesamt` },
        pill(donePill(`${d.cloud ? "Ausgeführt" : "Gespielt"} ${num(r.played)}`), r.played > 0 ? "good" : null, { class: "pl-sum-played", title: d.cloud ? "CWL-Angriffe tatsächlich ausgeführt" : "Tatsächlich gespielt" }),
        pill(`${d.cloud ? "Offen" : "Geplant"} ${num(r.open)}`, r.open > 0 ? "gold" : null, { class: "pl-sum-planned", title: d.cloud ? "Geplante Einsätze ohne bestätigten Angriff" : "Noch geplant" }),
        pill(`${num(r.count)} gesamt`, null, { class: "pl-sum-total", title: "Gesamt: dokumentierte Einsätze und aktuelle Planung" })),
      h("span", { class: "pl-sum-dev" + (/\d/.test(r.deviation) ? " pl-sr" : r.active ? "" : " paused"), title: "Abweichung vom Durchschnitt der Rotationsspieler", text: r.deviation }),
      splitBar(r, days, a11y),
      anyFacts && !open ? h("div", { class: "pl-sum-facts" }, shortFacts(r) || h("span", { text: r.unclear ? "Daten unklar" : "noch kein Angriff" })) : null,
      insights.length ? h("div", { class: "pl-sum-insights", "aria-label": "Aktuelle CWL-Angriffe, 8-Sterne-Ziel und Reserve" }, insights) : null,
      open ? h("div", { class: "pl-sum-days", id: "ein-days-" + r.id }, r.chips.length ? r.chips.map(c => h("span", { class: "pl-sum-chip" + (c.played ? " played" : ""), title: c.title },
        `Tag ${c.day}${c.status}`, c.resultLabel ? h("small", { text: c.resultLabel }) : null)) : h("span", { class: "pl-muted", text: "Keine Einsätze geplant" })) : null);
  })));
  return page;
}
