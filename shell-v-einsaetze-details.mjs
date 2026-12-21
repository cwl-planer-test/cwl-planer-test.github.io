// GENERIERT aus planner-ui/views/einsaetze-details.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Einsätze details (native): filters, sort, 8★ goal, current CWL and day chips. All numbers and texts come from the existing app
// (source.summaryDetail = same model as the old view); unknown numbers stay "–", never 0.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, chip, meter, field, banner, emptyState, button } from "./shell-c-ui.mjs?v=1.74.0";

const num = v => (v == null ? "–" : v);
const FILTERS = [["all", "Alle Spieler"], ["zero", "Ohne geplanten Einsatz"], ["played", "Bereits gespielt"], ["future", "Noch geplant"]];
const SORTS = [["default", "Sortieren: Einsätze ↑"], ["open-desc", "Offene Einsätze ↓"], ["open-asc", "Offene Einsätze ↑"], ["stars-asc", "Abstand zu 8★ ↑"], ["stars-desc", "Abstand zu 8★ ↓"],
  ["hit-desc", "3★-Quote ↓"], ["avg-desc", "Ø Sterne ↓"], ["attacks-desc", "Ausgeführte Angriffe ↓"], ["name", "Name A–Z"]];
const GROUPS = [["all", "Alle Spieler"], ["rotation", "Rotierende Spieler"]];
const PROGRESS = [["all", "Alle Ziele"], ["target-open", "Ziel offen"], ["target-met", "Ziel erreicht"]];
const MEDALS = [["all", "Alle 8★"], ["open", "8 Sterne offen"], ["reached", "8 Sterne erreicht"]];
const DEFAULTS = { query: "", legacy: "all", group: "all", progress: "all", medal: "all", sort: "default", open: null };
export const detailOptions = e => ({ ...DEFAULTS, ...(e || {}) });
const dec2 = v => v.toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const select = (label, key, value, options, onChange) => h("label", { class: "pl-field pl-statsel" }, h("span", { text: label }),
  h("select", { class: "pl-select", "data-key": "ein-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
    options.map(([v, l]) => h("option", { value: v, selected: v === value ? "" : null, text: l }))));

export function renderEinsaetzeDetails(ctx) {
  const { state } = ctx, o = detailOptions(state.einsaetze);
  const page = h("div", { class: "pl-page" });
  const set = patch => ctx.set(s => ({ einsaetze: { ...detailOptions(s.einsaetze), ...patch } }));
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Einsätze" }), h("h1", { text: "Einsatzübersicht" }),
    h("p", { class: "pl-sub", text: "Filter, Sortierung und Einsatztage je Spieler." })), h("div", { class: "pl-actions" }, ctx.helpButton("einsaetze"))));
  page.append(h("div", { class: "pl-actions", style: "margin-bottom:10px" }, button("‹ Zurück zu Einsätzen", { variant: "quiet", key: "ein-back", onClick: () => ctx.navigate("einsaetze") })));
  if (!state.clan) { page.append(emptyState({ title: "Noch kein Clan", message: "Lade zuerst einen Clan über seinen Tag.", action: button("Clan wählen", { onClick: () => ctx.navigate("plan"), variant: "primary" }) })); return page; }
  const d = ctx.source.summaryDetail?.(o);
  if (!d) { page.append(emptyState({ title: "Gerade nicht verfügbar", message: "Die Einsatzübersicht konnte nicht gelesen werden. Bitte lade die Seite neu.", iconName: "alert" })); return page; }
  if (d.offseason) {
    page.append(surface({ title: "Aktuell keine CWL-Einsätze" }, h("p", { class: "pl-muted", text: "Die bisherige CWL ist vorbei oder es wird noch keine neue Liga geplant. Frühere Einsätze findest du im CWL-Archiv. Sobald die nächste CWL zur Planung bereitsteht, erscheint hier wieder die aktuelle Einsatzverteilung – auch vor dem ersten Kriegstag." }),
      h("div", { class: "pl-actions", style: "margin-top:12px" }, button("Letzte CWL im Archiv ansehen", { variant: "primary", key: "ein-archive", onClick: () => ctx.navigate("archiv") }))));
    return page;
  }
  const rot = d.rotation;
  page.append(surface({ title: "Einsatzverteilung", actions: chip(rot.badge, rot.kind === "ok" ? "good" : rot.kind === "warn" ? "gold" : "bad") }, h("p", { class: "pl-muted", role: "status", "data-key": "ein-rotation", text: rot.text })));
  if (d.banner) {
    const b = d.banner;
    page.append(h("div", { class: "pl-banner info", role: "status", "aria-live": "polite", "data-key": "ein-banner" }, h("div", {}, h("p", { text: b.text }),
      b.suggestion ? h("details", { class: "pl-medal-hint" }, h("summary", { text: b.suggestion.summary }), h("p", { text: b.suggestion.body })) : null)));
  }
  const active = o.query.trim() || (d.compactFilters ? (o.group !== "all" || o.progress !== "all" || o.medal !== "all" || o.sort !== "default") : o.legacy !== "all");
  const legacyList = FILTERS.map(([v, l]) => [v, v === "played" && d.cloud ? "Bereits angegriffen" : v === "future" && d.cloud ? "Noch offen/geplant" : l]);
  const tools = h("div", { class: "pl-statrow", "data-key": "ein-tools" },
    h("div", { class: "pl-statsearch pl-field" }, field({ label: "Spieler suchen", id: "ein-q", value: o.query, placeholder: "Name oder Tag", key: "ein-q", onInput: v => set({ query: v }) })),
    d.compactFilters ? [select("Spielergruppe", "group", o.group, GROUPS, v => set({ group: v })), select("Einsatzziel", "progress", o.progress, PROGRESS, v => set({ progress: v })),
      select("8-Sterne-Ziel", "medal", o.medal, MEDALS, v => set({ medal: v })), select("Sortierung", "sort", o.sort, SORTS, v => set({ sort: v }))]
      : select("Anzeigen", "legacy", o.legacy, legacyList, v => set({ legacy: v })));
  page.append(surface({ title: "Filter", actions: active ? button("Zurücksetzen", { variant: "quiet", key: "ein-reset", title: "Filter und Suche zurücksetzen", onClick: () => set({ query: "", legacy: "all", group: "all", progress: "all", medal: "all", sort: "default" }) }) : null },
    tools, h("p", { class: "pl-hint", role: "status", "aria-live": "polite", text: `${d.rows.length} von ${d.total} Spielern` })));
  page.append(h("p", { class: "pl-hint", "data-key": "ein-legend", text: d.legend }));
  if (!d.rows.length) { page.append(emptyState({ title: "Keine Spieler für diese Auswahl", message: "Suche oder Filter anpassen." })); return page; }
  const days = d.days;
  page.append(surface({ flush: true, title: `${d.rows.length} Spieler`, cls: "pl-sumlist" }, h("ul", { class: "pl-list" }, d.rows.map(r => {
    const open = o.open === r.id, label = `Einsatztage für ${r.name} ${open ? "schließen" : "anzeigen"}`;
    const meta = `${r.townHall ? `RH${r.townHall} · ` : ""}${r.fixed ? "Fix" : r.rotationLabel}${r.active ? ` · ${num(r.available)} von ${num(days)} Tagen verfügbar` : ""}`;
    const a11y = d.cloud ? `${num(r.played)} Angriffe ausgeführt, ${num(r.open)} offen, ${num(r.unknown)} ungeklärt` : `${num(r.count)} von ${num(days)} Kriegstagen eingeplant`;
    const insights = [];
    if (d.cloud) insights.push(h("span", { class: "pl-sum-cwl", text: (r.current?.executed ? `CWL bisher · 3★-Quote: ${r.current.hitRate} % (${r.current.threes}/${r.current.executed} AG) · Ø ${dec2(r.current.averageStars)} ★` : "CWL bisher · noch keine Angriffe belegt")
      + (r.unknown ? ` · ${r.unknown} beendete Tage ohne Angriffsbeleg` : "") + (r.missed ? ` · ${r.missed} bestätigte Ausfälle` : "") }));
    if (d.cloud && r.target) insights.push(h("span", { class: "pl-sum-target", text: r.target.status === "unknown" ? "Einsatzstand · Daten unklar" : `${r.target.source === "planned" ? "Im Plan: " : "Ziel: "}${num(r.played)}/${num(r.target.exact)} Einsätze · ${r.target.status === "reached" ? "erledigt" : "offen"}` }));
    if (r.goal) { insights.push(h("span", { class: "pl-sum-goal " + (r.goal.tone || ""), text: `CWL: ${r.goal.unknown ? "mind. " : ""}${num(r.goal.stars)}/8 ★ · ${r.goal.label}` }), h("span", { text: `${num(r.goal.attackCount)} Angriffe erfasst · ${num(r.goal.futureAttacks)} offen/geplant` })); }
    if (r.reserve) insights.push(h("span", { class: "pl-sum-reserve", title: "Ein vierter Einsatz erfordert bei einem festen Ziel eine Anpassung und einen manuellen Tausch", text: "Tag 7 als mögliche 8★-Reserve frei" }));
    return h("div", { class: "pl-sumrow", "data-key": "sum:" + r.id },
      h("button", { type: "button", class: "pl-sum-toggle", "aria-expanded": String(open), "aria-controls": open ? "ein-days-" + r.id : null, "aria-label": label, title: label, "data-key": "sum-toggle:" + r.id, onClick: () => set({ open: open ? null : r.id }) },
        h("b", { class: "pl-row-title", text: r.name }), h("span", { class: "pl-row-sub", text: meta })),
      h("div", { class: "pl-sum-numbers", "aria-label": `${a11y}, ${num(r.count)} gesamt` },
        h("span", { class: "pl-sum-played", title: d.cloud ? "CWL-Angriffe tatsächlich ausgeführt" : "Tatsächlich gespielt", text: `${d.cloud ? "Ausgeführt" : "Gespielt"} ${num(r.played)}` }),
        h("span", { class: "pl-sum-planned", title: d.cloud ? "Geplante Einsätze ohne bestätigten Angriff" : "Noch geplant", text: `${d.cloud ? "Offen" : "Geplant"} ${num(r.open)}` }),
        h("b", { class: "pl-sum-total", title: "Gesamt: dokumentierte Einsätze und aktuelle Planung", text: `${num(r.count)} gesamt` }),
        h("span", { class: "pl-sum-dev", title: "Abweichung vom Durchschnitt der Rotationsspieler", text: r.deviation })),
      h("div", { class: "pl-sum-bar", role: "img", "aria-label": a11y }, meter(Math.min(1, ((r.played ?? 0) + (r.open ?? 0)) / (days || 1))), h("small", { text: `${num(r.count)}/${num(days)}` })),
      insights.length ? h("div", { class: "pl-sum-insights", "aria-label": "Aktuelle CWL-Angriffe, 8-Sterne-Ziel und Reserve" }, insights) : null,
      open ? h("div", { class: "pl-sum-days", id: "ein-days-" + r.id }, r.chips.length ? r.chips.map(c => h("span", { class: "pl-sum-chip" + (c.played ? " played" : ""), title: c.title },
        `Tag ${c.day}${c.status}`, c.resultLabel ? h("small", { text: c.resultLabel }) : null)) : h("span", { class: "pl-muted", text: "Keine Einsätze geplant" })) : null);
  }))));
  return page;
}
