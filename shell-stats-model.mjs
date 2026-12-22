// GENERIERT aus planner-ui/stats-model.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Statistics for the app shell: the model comes from the existing statistics module (window.CWLCloudStats.getModel, same reconciled and
// authorized rows as the old panels); every number below is computed by the SAME functions as the old panels (createEvidence, overviewModel).
import { createEvidence, overviewModel, statFormat, listModel, rowNote, periodOptions, baseQuery, historyQuery, thresholds, paginate, archiveFor, compareFor, applyQueryChange, compareActions, switchCompareMode, timelineModel, rankedSummaryModel, selectHistoryMode } from "./cwl-stats-workspace.mjs?v=1.74.0";

export const { fmt, pct, stars, date, miss, delta, typeName } = statFormat;
export { baseQuery, historyQuery, periodOptions, selectHistoryMode, compareActions, switchCompareMode };

/** One evidence snapshot per data version (the evidence memoizes its own queries). Never reused across clans or versions. */
export function createEvidenceCache() {
  let key = null, value = null;
  return (model, now) => {
    const k = JSON.stringify([model.clanId, model.version, model.memberTags, model.memberProfiles.length, Math.floor(now / 60000)]);
    if (k !== key) {
      key = k;
      value = createEvidence({ wars: model.wars, attacks: model.attacks, missedEvents: model.missedEvents, groups: model.groups, conflicts: model.conflicts,
        clanTag: model.clanTag, clanName: model.clanName, memberTags: model.memberTags, memberProfiles: model.memberProfiles, now });
    }
    return value;
  };
}

/** The ONE evidence snapshot of the shell (statistics page, profile and war dialogs read the same data version). */
export const sharedEvidence = createEvidenceCache();

/** Plain view model of the overview tab; unknown stays null/"–", never 0. */
export function overviewView(evidence) {
  const m = overviewModel(evidence);
  const tile = (s, label, unit) => ({ label, unit, hitRate: s.hitRate, attacks: s.attacks, averageStars: s.averageStars, wars: s.wars });
  return {
    tiles: [tile(m.summaries[0], "Clankriege", "Kriege"), tile(m.summaries[1], "CWL", "Kriegstage")],
    series: m.series,
    // Where a focus entry leads: Ranked rows to the Ranked tab of the profile, form to its form, otherwise the overview.
    focus: m.focus.map(({ p, label, value }) => ({ tag: p.tag, name: p.name, label, value, entry: p.row ? "ranked" : label.startsWith("Form") ? "form" : "overview" })),
  };
}

export const playerPageSize = width => (width <= 620 ? 6 : width <= 1024 ? 8 : 10);
export const PLAYER_KINDS = Object.freeze({ players: [["all", "Alle"], ["normal", "CW"], ["cwl", "CWL"]], form: [["all", "CW + CWL"], ["cwl", "CWL"]] });
/** Fresh query state of the two player lists (same defaults as the old panels). */
export const playerQueries = () => ({ players: baseQuery(), form: { ...baseQuery(), sort: "formIndex", membership: "current" }, history: historyQuery(),
  compare: { ...baseQuery(), mode: "duel", match: "same" }, compareMemory: {} });

/** Plain view model of "CW & CWL" (form=false) and "Spielerform" (form=true): the old panel's list logic (listModel) with the old texts. */
export function playersView(evidence, q, form, pageSize) {
  const m = listModel(evidence, q, form, pageSize);
  const kpis = form
    ? [["Ø Formwert", m.main.length ? fmt(m.main.reduce((n, p) => n + p.formIndex, 0) / m.main.length) : "–"], ["Mit Rang", m.main.length + " / " + m.rows.length], ["Gute Basis", String(m.main.filter((p) => p.attacks >= m.good).length)]]
    : [["Angriffe", String(m.count)], ["Dreierquote", m.count ? pct(Math.round((100 * m.triples) / m.count)) : "–"], ["Ø Sterne", m.count ? stars(m.total / m.count) : "–"]];
  const rows = m.page.rows.map((p, i) => {
    const thin = form ? !p.qualified : p.attacks > 0 && p.attacks < 6;
    const hist = !form && p.th && !evidence.current.get(p.tag)?.townHall;
    const n = (q.page - 1) * pageSize + i;
    return {
      tag: p.tag, name: p.name, th: p.th ?? null, former: !!p.former, thin, note: rowNote(p, form, thin),
      rank: form && !thin ? n + 1 : null,
      sub: (p.th ? "RH " + p.th : "RH –") + (p.former ? " · ehem." : "") + (hist ? " · hist." : ""),
      meter: form ? p.formIndex : p.hitRate,
      cells: form
        ? [["Relevante AG", String(p.attacks)], ["Form", fmt(p.formIndex) + (p.formProvisional ? "*" : "")], ["Trend", delta(p.delta)]]
        : [["AG", String(p.attacks)], ["Dreier", String(p.threes)], ["3★", pct(p.hitRate)], ["Ø ★", stars(p.averageStars)], ["Ø %", fmt(p.destruction)], ["Verpasst", String(miss(p))]],
      trend: form ? (p.delta > 0 ? "up" : p.delta < 0 ? "down" : "neutral") : null,
    };
  });
  const empty = form ? { title: "Noch keine bewertbaren Spieler", text: `Mindestens ${m.min} gleichwertige AG und bestätigte Zuverlässigkeit erforderlich.` } : { title: "Keine passenden Leistungsdaten.", text: "" };
  return { form, kpis, rows, criteria: m.criteria, halls: m.halls, page: { page: m.page.page, pages: m.page.pages, total: m.main.length }, info: m.info, empty, periods: periodOptions(evidence, form), thresholds: thresholds[q.period] || [] };
}

/** A control of the list changed: same rules as the old panel (limit clamp, a single CWL run implies CWL, a new sort starts descending, back to page 1). */
export function applyListChange(evidence, q, key, value) {
  applyQueryChange(evidence, q, key, value); // the shared rules of old panel and shell (limit clamp, run implies CWL, league cascade, sort, page 1)
  if (key === "type" && value !== "cwl" && evidence.runs.some(r => r.id === q.period)) q.period = "30"; // a single CWL run only fits the war kind CWL
  return q;
}
export const clearListFilters = (q, form) => Object.assign(q, { membership: form ? "current" : "", th: "", match: "" });
export const filterActive = (q, form) => Boolean(q.match || q.th || q.membership !== (form ? "current" : ""));

export const PROFILE_TABS = Object.freeze([["overview", "Überblick"], ["players", "CW & CWL"], ["form", "Spielerform"], ["ranked", "Ranked"], ["trend", "Verlauf"]]);
/** Plain view model of one player profile (same selections and texts as the old profile drawer, tabs Überblick / CW & CWL / Spielerform). */
export function profileView(evidence, tag, tab, query = {}, ranked = { row: null, loading: false }) {
  const q = { ...baseQuery(), ...query, page: Number(query.page) || 1 };
  if (tab === "form" && !thresholds[q.period]) q.period = "30";
  const form = tab === "form", days = ["30", "90", "180"].includes(q.period) ? q.period : "30";
  const member = evidence.current.get(tag);
  const noStats = tab === "ranked";
  const f = noStats ? null : evidence.ranking(days, form ? q.type : "all").find(p => p.tag === tag);
  const p = form || noStats ? null : evidence.performance(q).rows.find(r => r.tag === tag);
  const hits = p?.hits || [];
  const rs = ranked.row?.summary;
  const name = member?.name || p?.name || f?.name || rs?.name || tag;
  const out = {
    tag, tab, q, days, name,
    sub: `${tag} · RH ${member?.townHall || p?.th || rs?.townHallLevel || "–"} · ${evidence.members.has(tag) ? "Im Clan" : evidence.members.size ? "Ehemalig" : "Status offen"}`,
    kinds: PLAYER_KINDS[form ? "form" : "players"], periods: form ? periodOptions(evidence, true) : periodOptions(evidence, false),
  };
  out.hideControls = tab === "ranked";
  if (tab === "ranked") { out.ranked = rankedSummaryModel(ranked.row, ranked.loading); out.rankedRow = ranked.row; return out; }
  if (tab === "trend") { out.timeline = timelineModel(evidence, q, tag); return out; }
  if (form) {
    out.kpis = [[f?.formProvisional ? "Vorläufig" : "Formwert", fmt(f?.formIndex), f?.qualified ? "Trend " + delta(f.delta) : "Ohne Rang"], ["Leistung", fmt(f?.performanceIndex), fmt(f?.attacks) + " relevante AG"],
      ["Zuverlässigkeit", pct(f?.reliability), f?.reliabilityProvisional ? "Vorläufig" : f?.reliabilityComplete ? "Bestätigt" : "Offen"]];
    out.curve = [{ label: "Form", values: evidence.curve(+q.period, q.type, tag), unit: "" }];
    out.explain = `65 % Angriffsleistung gegen gleiches RH und 35 % Zuverlässigkeit. Die Wilson-Untergrenze bewertet kurze Serien vorsichtig. Unter ${thresholds[days][0]} relevanten Angriffen bleibt der Wert ohne Rang.`;
    out.basis = (f?.rhBasis || []).map(b => `RH ${b.townHall} gegen RH ${b.townHall} · ${b.attacks} AG`);
    out.foot = `${fmt(f?.performed)} ausgeführt · ${fmt(f?.missedKnown)} bestätigt verpasst · ${fmt(f?.excludedUnknownRH)} ohne RH-Zuordnung`;
    return out;
  }
  out.kpis = [["Angriffe", fmt(p?.attacks), typeName(q.type)], ["Dreierquote", pct(p?.hitRate), fmt(p?.threes) + " Dreier"], ["Ø Sterne", stars(p?.averageStars), pct(p?.destruction) + " Zerstörung"], ["Verpasst", String(miss(p)), ""]];
  out.notes = [p && !p.missedComplete ? "Offene Slots – nur bestätigte Ausfälle zählen. Sie gelten für alle Gegner-RH." : "", p && p.desSamples < p.attacks ? `Zerstörung für ${p.desSamples} von ${p.attacks} Angriffen bekannt.` : "", p && p.attacks < 6 ? "Wenige Angriffe – Quote nur bedingt aussagekräftig." : ""].filter(Boolean);
  if (tab === "overview") { out.form = { label: (f?.formProvisional ? "Vorläufige Form" : "Form") + " · " + days + " Tage", value: fmt(f?.formIndex) + " · Trend " + delta(f?.delta) }; out.ranked = rankedSummaryModel(ranked.row, ranked.loading); }
  else {
    const breakdown = new Map();
    for (const a of hits) {
      const key = a.attacker_th && a.defender_th ? "RH " + a.attacker_th + " gegen RH " + a.defender_th : "Zuordnung fehlt";
      const b = breakdown.get(key) || [0, 0];
      b[0]++; if (a.stars === 3) b[1]++; breakdown.set(key, b);
    }
    out.breakdown = [...breakdown].map(([key, [n, t]]) => ({ key, ratio: t + "/" + n, rate: pct(100 * t / n) }));
  }
  const page = paginate(hits, q.page, tab === "overview" ? 4 : 10);
  out.page = { page: page.page, pages: page.pages, total: hits.length };
  out.history = page.rows.map(a => {
    const w = evidence.lookup.get(a.war_key);
    return { warKey: a.war_key, title: `${typeName(w.war_type)} · ${date(w.started_at)}`, sub: `${w.opponent_name} · RH ${a.attacker_th || "–"} → ${a.defender_th || "–"}`, value: `${a.stars} ★　${pct(a.destruction)}` };
  });
  return out;
}

/** Plain view model of "Verlauf & Kriegsarchiv" (q = the history query): the curve (mode curve) or the archive list (mode archive); same models as the old page. */
export function historyView(evidence, q, pageSize) {
  const out = { mode: q.mode, modes: [["curve", "Verlauf"], ["archive", "Kriegsarchiv"]], q };
  if (q.mode === "curve") return { ...out, kinds: PLAYER_KINDS.players, periods: periodOptions(evidence, false), timeline: timelineModel(evidence, q) };
  return { ...out, ...archiveFor(() => pageSize).historyList(evidence, q) };
}
/** War report dialog and CWL season dialog: same models as the old dialogs. */
export const reportView = (evidence, detail, pageSize) => archiveFor(() => pageSize).reportModel(evidence, detail);
export const seasonView = (evidence, runId, pageSize) => archiveFor(() => pageSize).seasonModel(evidence.archive.runs.find(r => r.id === runId));

/** Plain view model of "Vergleich" (q = the compare query, normalized in place like the old page does). rank = {state: "ready"|"loading"|"failed", rows} for the Ranked duel. */
export function compareView(evidence, q, rank, pageSize) {
  const ranked = q.mode === "rank";
  if (ranked && rank?.state !== "ready") return { mode: q.mode, modes: COMPARE_MODES, controls: null, kinds: PLAYER_KINDS.players, periods: [], rank: { state: rank?.state || "loading" } };
  const m = compareFor(() => pageSize).compareModel(evidence, q, ranked ? rank.rows : []);
  return { ...m, kinds: PLAYER_KINDS.players, periods: m.controls ? periodOptions(evidence, m.controls.periodForm) : [] };
}
const COMPARE_MODES = [["duel", "Spielerduell"], ["matrix", "Angriffe nach Rathaus"], ["rank", "Ranked-Duell"], ["period", "Zeitraumvergleich"]];
