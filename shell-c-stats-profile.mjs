// GENERIERT aus planner-ui/components/stats-profile.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Native player profile of the statistics (tabs Überblick, CW & CWL, Spielerform). The view model (profileView) is computed by the same
// functions as the old profile drawer; this file only draws it. Nothing is stored: the query lives in the dialog.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { openDialog, segmented, button, list, row, meter } from "./shell-c-ui.mjs?v=1.74.0";
import { statChart } from "./shell-c-stat-chart.mjs?v=1.74.0";
import { profileView, PROFILE_TABS, applyListChange } from "./shell-stats-model.mjs?v=1.74.0";

const select = (label, key, value, options, onChange) => h("label", { class: "pl-field pl-statsel" }, h("span", { text: label }),
  h("select", { class: "pl-select", "data-key": "profile-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
    options.map(([v, t]) => { const o = h("option", { value: String(v), text: t }); if (String(v) === String(value)) o.selected = true; return o; })));

/** getEvidence(): current evidence snapshot (re-read at every draw so a data refresh is followed); startTab: "overview" | "players" | "form". */
export function openStatsProfile({ getEvidence, tag, tab = "overview", query = {}, actions = null, rankedRow = null, deps = {} }) {
  const state = { tab, q: { ...query }, current: { busy: false, text: "" }, linked: { busy: false, text: "", model: null }, rr: { row: rankedRow, loading: !rankedRow && !!deps.rankedRow } };
  const body = h("div", { class: "pl-stack", "data-key": "stats-profile" });
  const dlg = openDialog({ title: "Spielerprofil", body, wide: true });
  const title = dlg.querySelector("#pl-dialog-title");
  function draw() {
    const ev = getEvidence();
    if (!ev) { body.replaceChildren(h("p", { text: "Statistik gerade nicht verfügbar." })); return; }
    const v = profileView(ev, tag, state.tab, state.q, state.rr);
    state.q = v.q;
    title.textContent = v.name;
    const change = (key, value) => { applyListChange(ev, state.q, key, value); draw(); };
    const form = state.tab === "form";
    const kids = [
      h("p", { class: "pl-sub", "data-key": "profile-sub", text: v.sub }),
      segmented(PROFILE_TABS.map(([value, label]) => ({ value, label })), state.tab, t => { state.tab = t; state.q.page = 1; draw(); }, { label: "Profilbereich", key: "profile-tab" }),
      v.hideControls ? null : h("div", { class: "pl-statrow" }, select("Zeitraum", "period", state.q.period, v.periods, x => change("period", x)),
        select("Kriegsart", "type", state.q.type, v.kinds, x => change("type", x))),
      v.kpis ? h("div", { class: "pl-kpis", "data-key": "profile-kpis" }, v.kpis.map(([label, value, subtext]) => h("div", { class: "pl-kpi" }, h("b", { text: value }), h("span", { text: label }), subtext ? h("span", { text: subtext }) : null))) : null,
    ];
    if (state.tab === "ranked") {
      kids.push(rankedBlock(v), button(v.rankedRow ? "Turnier & Kampflog ↗" : "Zur Ranked-Statistik ↗", { variant: "quiet", key: "profile-to-ranked", onClick: () => { dlg.close(); deps.openRanked?.(v.rankedRow); } }));
    } else if (state.tab === "trend") {
      const t = v.timeline;
      kids.push(h("div", { class: "pl-statrow" }, select("Kennzahl", "metric", state.q.metric, t.metrics, x => change("metric", x)), select("Gruppierung", "unit", state.q.unit, t.units, x => change("unit", x))),
        statChart(t.series, { metric: state.q.metric, title: "Leistungsverlauf", openWar: deps.openWar }),
        h("p", { class: "pl-hint", text: "Zeitraumbeginn in UTC · gestrichelt über Messlücken. Punkte zeigen die Stichprobe." }));
    } else     if (form) {
      kids.push(h("h3", { text: `Rollierender Formwert · ${v.days} Tage` }), statChart(v.curve, { height: 140, domain: 100 }), h("p", { class: "pl-hint", text: v.explain }),
        ...(v.basis.length ? v.basis.map(t => h("p", { class: "pl-hint", text: t })) : [h("p", { class: "pl-hint", text: "Keine vergleichbaren Angriffe." })]), h("p", { class: "pl-hint", text: v.foot }));
    } else {
      for (const n of v.notes) kids.push(h("p", { class: "pl-hint", text: n }));
      if (v.form) kids.push(button(v.form.label + " · " + v.form.value, { variant: "quiet", key: "profile-to-form", onClick: () => { state.tab = "form"; state.q.page = 1; draw(); } }));
      if (v.ranked) kids.push(rankedBlock(v));
      if (v.breakdown) kids.push(h("h3", { text: "Angriffe nach Rathauslevel" }), list(v.breakdown.map(b => row({ title: b.key, trail: h("span", { class: "pl-num" }, b.ratio + " · " + b.rate) }))));
      kids.push(h("h3", { text: state.tab === "overview" ? "Letzte Angriffe" : "Angriffshistorie" }),
        v.history.length ? list(v.history.map(x => row({ title: x.title, sub: x.sub, trail: h("b", { class: "pl-num", text: x.value }), key: "hit:" + x.warKey, onClick: deps.openWar ? () => deps.openWar(x.warKey) : null, chevron: !!deps.openWar }))) : h("p", { class: "pl-muted", text: "Keine dokumentierten Angriffe." }));
      if (state.tab === "players" && v.page.pages > 1) kids.push(h("div", { class: "pl-pager" }, h("small", { text: v.page.total + " Einträge" }),
        button("‹", { variant: "quiet", key: "profile-prev", disabled: v.page.page <= 1, onClick: () => { state.q.page = v.page.page - 1; draw(); }, title: "Vorige Seite" }), h("span", { text: v.page.page + " / " + v.page.pages }),
        button("›", { variant: "quiet", key: "profile-next", disabled: v.page.page >= v.page.pages, onClick: () => { state.q.page = v.page.page + 1; draw(); }, title: "Nächste Seite" })));
    }
    if (actions && ["overview", "form"].includes(state.tab)) kids.push(extras());
    body.replaceChildren(...kids.filter(Boolean));
  }
  // Ranked summary of the player (same texts as the old profile): table of attacks and defenses of the current or chosen tournament.
  const rankedBlock = v => {
    const m = v.ranked;
    if (m.text) return h("p", { class: "pl-muted", "data-key": "profile-ranked", text: m.text });
    return h("div", { class: "pl-stack", "data-key": "profile-ranked" }, h("h3", { text: m.title }), h("p", { class: "pl-hint", text: m.status }),
      h("table", { class: "pl-war-table" }, h("thead", {}, h("tr", {}, ["Bereich", "Anzahl", "3 ★", "Ø ★", "Ø %"].map(t => h("th", { text: t })))),
        h("tbody", {}, m.rows.map(r => h("tr", {}, h("th", { text: r.label }), h("td", { text: r.count }), h("td", { text: r.triple }), h("td", { text: r.stars }), h("td", { text: r.destruction }))))));
  };
  // "Aktuelles RH prüfen" and "Weitere berechtigte Clans": the same requests and texts as the buttons of the existing profile; results stay while the tab or filters change.
  const run = async (slot, load, after) => { if (slot.busy) return; slot.busy = true; slot.text = slot.wait; slot.model = null; draw(); let r = null; try { r = await load(); } catch { r = { ok: false, text: slot.fail }; } slot.busy = false; if (r === null) { slot.text = ""; } else after(r); if (dlg.isConnected) draw(); };
  const extras = () => {
    const c = state.current, l = state.linked;
    c.wait = "Aktuelles Spielerprofil wird geprüft …"; c.fail = "Aktuelles Profil nicht abrufbar. Bitte Anmeldung, Nachweise und API-Verfügbarkeit prüfen.";
    l.wait = "Berechtigte Clans werden geprüft …"; l.fail = "Weitere Clan-Daten derzeit nicht abrufbar. Bitte Anmeldung und Berechtigungen prüfen.";
    return h("div", { class: "pl-stack", "data-key": "profile-extras" },
      button("Aktuelles RH prüfen", { variant: "quiet", key: "profile-current", disabled: c.busy, onClick: () => run(c, () => actions.currentProfile(tag), r => { c.text = r.text; }) }),
      c.text ? h("p", { class: "pl-hint", role: "status", "data-key": "profile-current-result", text: c.text }) : null,
      button("Weitere berechtigte Clans", { variant: "quiet", key: "profile-linked", disabled: l.busy, onClick: () => run(l, () => actions.linkedClans(tag), r => { l.text = r.clans ? "" : r.text; l.model = r.clans ? r : null; }) }),
      l.text ? h("p", { class: "pl-hint", role: "status", "data-key": "profile-linked-result", text: l.text }) : null,
      l.model ? h("div", { class: "pl-stack", "data-key": "profile-linked-result" }, h("p", { class: "pl-hint", text: l.model.intro }),
        list(l.model.clans.map(x => row({ title: x.name + (x.tag ? " (" + x.tag + ")" : ""), sub: x.rest }))), h("p", { class: "pl-hint", text: l.model.note })) : null);
  };
  draw();
  if (state.rr.loading) deps.rankedRow(tag).then(row => { state.rr = { row, loading: false }; if (dlg.isConnected) draw(); }, () => { state.rr = { row: null, loading: false }; if (dlg.isConnected) draw(); });
  return { dialog: dlg, redraw: draw };
}
