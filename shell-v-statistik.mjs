// GENERIERT aus planner-ui/views/statistik.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h, icon, fmtNum, fmtPct } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, segmented, lockedPanel, isUnwired, unwiredNote, loadingState, errorState, emptyState, button, meter, banner } from "./shell-c-ui.mjs?v=1.74.0";
import { can, lockReason } from "./shell-permissions.mjs?v=1.74.0";
import { EXISTING_APP_URL } from "./shell-nav-config.mjs?v=1.74.0";
import { buildOverview, weeklyHitRate, duel } from "./shell-stats-adapter.mjs?v=1.74.0";
import { statsTabs } from "./shell-c-stats-tabs.mjs?v=1.74.0";
import { rankedPanel } from "./shell-c-ranked-views.mjs?v=1.74.0";
import { importSurface } from "./shell-c-stats-import.mjs?v=1.74.0";

// Statistik: 4 groups instead of 6 tabs. Every group is drawn natively (overview, players, comparison, history & war archive, Ranked);
// the numbers come from the models of the existing statistics module (one calculation, two views).
export const STAT_TABS = [{ value: "ueberblick", label: "Überblick" }, { value: "spieler", label: "Spieler" }, { value: "vergleich", label: "Vergleich" }, { value: "verlauf", label: "Verlauf" }];

export function renderStatistik(ctx) {
  const { state } = ctx;
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Statistik" }), h("h1", { text: "Clan-Statistik" }),
    h("p", { class: "pl-sub", text: state.clan ? state.clan.name : "Kein Clan verbunden" })), h("div", { class: "pl-actions" }, ctx.refreshButton("db"), ctx.helpButton("statistik"))));
  if (!can(state.role, "statsPrivate")) {
    page.append(lockedPanel({ title: "Private Clanstatistik", reason: lockReason(state.role, "statsPrivate"), cta: button("Anmelden", { variant: "primary", onClick: ctx.openAuth, key: "stat-auth" }) }),
      surface({ title: "Das erwartet dich" }, h("p", { class: "pl-muted", text: "Dreierquote, Spielerform, Vergleiche und Verlauf deines Clans. Fehlende Daten zeigt der Planer als „–“, nie als 0." })));
    return page;
  }
  if (!state.clan) { page.append(emptyState({ title: "Noch kein Clan", message: "Lade oder verbinde zuerst einen Clan. Ohne Clan gibt es keine Statistik.", action: button("Clan wählen", { variant: "primary", onClick: () => ctx.navigate("plan"), key: "stat-clan" }), iconName: "statistik" })); return page; }
  if (isUnwired(ctx.source, "stats")) { page.append(unwiredNote("Die Statistik", EXISTING_APP_URL)); return page; }
  if (ctx.source.stats) return liveStatistik(ctx, page);
  const ds = state.stats.dataState;
  if (ds === "loading") { page.append(loadingState(5)); return page; }
  if (ds === "error") { page.append(errorState({ title: "Statistik nicht geladen", message: "Die letzten bekannten Werte bleiben unverändert. Versuche es erneut.", onRetry: () => ctx.set(s => ({ stats: { ...s.stats, dataState: "ready" } })) })); return page; }
  if (ds === "empty") { page.append(emptyState({ title: "Noch keine Kriegsdaten", message: "Nach dem ersten erfassten Krieg erscheinen hier die Werte. Bis dahin bleibt alles leer statt 0.", iconName: "statistik" })); return page; }
  const data = state.stats.data;
  const ov = buildOverview(data, { asOf: ctx.now() });
  page.append(segmented(STAT_TABS, state.stats.tab, v => ctx.set(s => ({ stats: { ...s.stats, tab: v } })), { label: "Statistikbereich", key: "stat-tab" }));
  if (ov.missingCoverage) page.append(banner({ title: "Datenlücken", text: "Einzelne Kriege haben unvollständige Nachweise. Betroffene Werte sind mit „–“ markiert.", iconName: "alert" }));
  const tab = state.stats.tab;
  if (tab === "ueberblick") {
    page.append(h("div", { class: "pl-split" }, h("div", { class: "pl-stack" },
      surface({ title: "Clan im Überblick", actions: chip("Alle Kriege", "") }, h("div", { class: "pl-kpis" }, kpi(fmtPct(ov.hitRate), "Dreierquote"), kpi(ov.averageStars?.toFixed(2).replace(".", ",") ?? "–", "Ø Sterne"), kpi(fmtNum(ov.attacks), "Angriffe"), kpi(fmtNum(ov.wars), "Kriege"))),
      surface({ title: "Dreierquote je Krieg" }, spark(weeklyHitRate(data)))),
      h("div", { class: "pl-stack" }, surface({ title: "Spieler im Fokus", flush: true }, list(topRows(ov).map(r => playerRow(r)))))));
  } else if (tab === "spieler") {
    const sort = state.stats.sort;
    const rows = ov.rows.slice().sort((a, b) => sort === "name" ? a.name.localeCompare(b.name, "de") : (b[sort] ?? -1) - (a[sort] ?? -1));
    page.append(surface({ flush: true, title: "Spielerform", actions: segmented([{ value: "hitRate", label: "Dreierquote" }, { value: "averageStars", label: "Ø Sterne" }, { value: "name", label: "Name" }], sort, v => ctx.set(s => ({ stats: { ...s.stats, sort: v } })), { label: "Sortierung", key: "stat-sort", role: "group" }) }, list(rows.map(playerRow))));
  } else if (tab === "vergleich") {
    const tags = ov.rows.map(r => r.tag);
    const [a, b] = [state.stats.duelA || tags[0], state.stats.duelB || tags[1]];
    const opt = (sel) => (id, key) => h("div", { class: "pl-field" }, h("label", { for: id, text: key }), h("select", { class: "pl-select", id, "data-key": id, onChange: e => ctx.set(s => ({ stats: { ...s.stats, [id === "duel-a" ? "duelA" : "duelB"]: e.target.value } })) },
      ov.rows.map(r => { const o = h("option", { value: r.tag, text: r.name }); if (r.tag === sel) o.selected = true; return o; })));
    const res = a !== b ? duel(data, a, b) : null;
    const pa = res?.players?.find(p => p.tag === a), pb = res?.players?.find(p => p.tag === b);
    page.append(surface({ title: "Spielerduell" }, h("div", { class: "pl-grid2" }, opt(a)("duel-a", "Spieler 1"), opt(b)("duel-b", "Spieler 2")),
      pa && pb ? h("div", { style: "margin-top:14px;display:grid;gap:12px" }, ...[["Dreierquote", pa.hitRate, pb.hitRate, "%"], ["Ø Sterne", pa.averageStars, pb.averageStars, ""], ["Angriffe", pa.attacks, pb.attacks, ""]].map(([l, x, y, u]) => versus(l, x, y, u))) :
        h("p", { class: "pl-muted", style: "margin-top:12px", text: "Wähle zwei verschiedene Spieler." })));
  } else {
    page.append(surface({ title: "Verlauf" }, spark(weeklyHitRate(data), 160), h("p", { class: "pl-hint", text: "Zeitraumbeginn in UTC. Lücken in den Daten bleiben als Lücken sichtbar." })),
      surface({ title: "Kriegsarchiv", flush: true }, list(data.wars.slice(0, 8).map(w => h("div", { class: "pl-row" }, h("span", { class: "pl-row-main" }, h("span", { class: "pl-row-title", text: w.opponent_name }), h("span", { class: "pl-row-sub", text: new Date(w.started_at).toLocaleDateString("de-AT") + (w.war_type === "cwl" ? " · CWL" : " · Clankrieg") })), chip(w.team_size + " Spieler"))))));
  }
  return page;
}

const kpi = (v, l) => h("div", { class: "pl-kpi" }, h("b", { text: String(v) }), h("span", { text: l }));
const topRows = ov => ov.rows.slice().sort((a, b) => (b.hitRate ?? -1) - (a.hitRate ?? -1)).slice(0, 5);
const playerRow = r => h("div", { class: "pl-row" }, h("span", { class: "pl-th", text: "RH" + (r.th ?? "?") }), h("span", { class: "pl-row-main" }, h("span", { class: "pl-row-title", text: r.name }), h("span", { class: "pl-row-sub", text: `${r.attacks} Angriffe · Ø ${r.averageStars?.toFixed(2).replace(".", ",") ?? "–"} Sterne` })),
  h("span", { class: "pl-num", style: "min-width:90px;text-align:right" }, h("b", { text: fmtPct(r.hitRate) }), meter((r.hitRate ?? 0) / 100)));
function versus(label, x, y, unit) { const max = Math.max(x ?? 0, y ?? 0, 1); return h("div", {}, h("div", { class: "pl-fair-top" }, h("b", { class: "pl-num", text: (x ?? "–") + unit }), h("span", { class: "pl-muted", text: label }), h("b", { class: "pl-num", text: (y ?? "–") + unit })), h("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px" }, h("div", { style: "direction:rtl" }, meter((x ?? 0) / max)), meter((y ?? 0) / max))); }

const NS = "http://www.w3.org/2000/svg";
function spark(series, height = 120) {
  // Missing values (rate === null) stay real gaps: the line breaks there, nothing is interpolated or drawn as 0.
  const known = series.filter(p => p.rate !== null);
  const w = 600, pad = 14;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${height}`); svg.setAttribute("class", "pl-spark"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", known.length ? `Dreierquote, letzter Wert ${known.at(-1).rate} Prozent${known.length < series.length ? ", mit Lücken" : ""}` : "Keine Daten");
  svg.setAttribute("preserveAspectRatio", "none");
  const y = v => pad + (height - 2 * pad) * (1 - v / 100);
  svg.innerHTML = `<defs><linearGradient id="plSparkFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--pl-gold)" stop-opacity=".28"/><stop offset="1" stop-color="var(--pl-gold)" stop-opacity="0"/></linearGradient></defs>` +
    [0, 50, 100].map(v => `<line class="grid" x1="0" x2="${w}" y1="${y(v)}" y2="${y(v)}"/>`).join("");
  const x = i => series.length > 1 ? pad + (w - 2 * pad) * i / (series.length - 1) : w / 2;
  const runs = []; let cur = [];
  series.forEach((p, i) => { if (p.rate === null) { if (cur.length) runs.push(cur); cur = []; } else cur.push({ i, rate: p.rate }); });
  if (cur.length) runs.push(cur);
  for (const run of runs) {
    if (run.length === 1) { svg.insertAdjacentHTML("beforeend", `<circle class="dot" cx="${x(run[0].i).toFixed(1)}" cy="${y(run[0].rate).toFixed(1)}" r="3" fill="var(--pl-gold)"/>`); continue; }
    const d = run.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.rate).toFixed(1)}`).join(" ");
    svg.insertAdjacentHTML("beforeend", `<path class="area" d="${d} L${x(run.at(-1).i).toFixed(1)} ${height - pad} L${x(run[0].i).toFixed(1)} ${height - pad}Z"/><path class="line" d="${d}"/>`);
  }
  return svg;
}

// ---- Live data (existing app): the numbers come from the statistics module of the existing app, computed by its own functions. ----
let live = null; // loaded only for the existing app (needs its statistics modules); the preview and fixture sources never load them
const tileRow = (label, value) => h("span", {}, label + " ", h("b", { text: String(value) }));

async function liveStatistik(ctx, page) {
  const { state } = ctx, stats = ctx.source.stats, model = stats.model();
  page.append(statsTabs(ctx, state.sub));
  // "Aktualisieren" is always there on the existing page: read the clan's war history again.
  const actions = page.querySelector(".pl-pagehead .pl-actions");
  if (actions && !actions.querySelector('[data-key="refresh-inline"]') && model.active) actions.prepend(button("Aktualisieren", { iconName: "refresh", key: "stats-reload", onClick: () => stats.load(true) }));
  const sub = state.sub, native = { spieler: true, form: true, verlauf: !!stats.loadReport, vergleich: !!stats.rankedRows, ranked: !!ctx.source.ranked }; // the reading functions of the statistics module this view needs
  if (sub && !native[sub]) { page.append(emptyState({ title: "Diese Ansicht ist gerade nicht verfügbar", message: "Bitte lade die Seite neu.", iconName: "statistik" })); return page; }
  if (!model.active) { page.append(emptyState({ title: "Noch kein Clan", message: "Lade oder verbinde zuerst einen Clan. Ohne Clan gibt es keine Statistik.", iconName: "statistik" })); return page; }
  if (sub === "ranked") { page.append(...rankedPanel(ctx)); return page; } // Ranked has its own loading and empty states
  if (!model.ready) {
    if (model.error && !model.loading) page.append(errorState({ title: "Statistik nicht geladen", message: "Die letzten bekannten Werte bleiben unverändert. Versuche es erneut.", onRetry: () => stats.load(true) }));
    else { if (!model.loading) Promise.resolve().then(() => stats.load(false)); page.append(loadingState(5)); }
    return page;
  }
  if (!model.wars.length) { page.append(emptyState({ title: "Noch keine Kriegsdaten", message: "Nach dem ersten erfassten Krieg erscheinen hier die Werte. Bis dahin bleibt alles leer statt 0.", iconName: "statistik" }), ...(state.sub ? [] : [rankedOverview(ctx), importSurface(ctx)])); return page; } // the first import must be possible without any war
  live ??= await Promise.all([import("./shell-stats-model.mjs?v=1.74.0"), import("./shell-c-stat-chart.mjs?v=1.74.0"), import("./shell-c-stats-players.mjs?v=1.74.0"), import("./shell-c-stats-profile.mjs?v=1.74.0"), import("./shell-c-stats-history.mjs?v=1.74.0"), import("./shell-c-stats-open.mjs?v=1.74.0"), import("./shell-c-stats-compare.mjs?v=1.74.0")])
    .then(([m, c, pl, pr, hi, op, cm]) => ({ ...m, evidenceFor: m.sharedEvidence, statChart: c.statChart, playersPanel: pl.playersPanel, openStatsProfile: pr.openStatsProfile, historyPanel: hi.historyPanel, comparePanel: cm.comparePanel, ...op, queries: { clanId: null, ...m.playerQueries() } }));
  const { pct, stars, overviewView, evidenceFor, statChart } = live;
  const evidence = evidenceFor(model, ctx.now());
  if (sub === "verlauf") return historyPage(ctx, page, model, evidence);
  if (sub === "vergleich") return comparePage(ctx, page, model, evidence);
  if (state.sub) return playersView(ctx, page, model, evidence);
  const view = overviewView(evidence);
  if (model.collector?.text) page.append(h("p", { class: "pl-hint", "data-key": "stats-collector", "data-health": model.collector.state, text: model.collector.text }));
  if (model.notice) page.append(h("details", { class: "pl-minor", "data-key": "stats-details" }, h("summary", { text: `${model.wars.length} Kriege · Details` }),
    h("p", { class: "pl-hint", text: model.notice + (model.deduplicatedWars ? ` · ${model.deduplicatedWars} doppelte Kriege nur einmal ausgewertet.` : "") })));
  const toList = type => { if (L.queries.clanId !== model.clanId) Object.assign(L.queries, L.playerQueries(), { clanId: model.clanId }); L.applyListChange(evidence, L.queries.players, "type", type); ctx.navigate("statistik", "spieler"); };
  const L = live;
  page.append(
    surface({ title: "Clan im Überblick", actions: chip("Letzte 30 Tage", "") }, h("div", { class: "pl-pair", "data-key": "stats-tiles" }, view.tiles.map(t =>
      h("button", { type: "button", class: "pl-stattile pl-stattile-btn", "data-key": "stats-tile:" + (t.label === "CWL" ? "cwl" : "normal"), "aria-label": t.label + " – Spielerwerte ansehen", onClick: () => toList(t.label === "CWL" ? "cwl" : "normal") }, h("b", { text: t.label }), h("strong", { text: pct(t.hitRate) }), h("span", { class: "pl-muted", text: "Dreierquote" }), meter((t.hitRate ?? 0) / 100),
        tileRow("Angriffe", t.attacks), tileRow("Ø Sterne", stars(t.averageStars)), tileRow(t.unit, t.wars))))),
    surface({ title: "Dreierquote je Krieg", actions: stats.loadReport ? button("Verlauf ↗", { variant: "quiet", key: "stats-to-history", onClick: () => ctx.navigate("statistik", "verlauf") }) : null }, statChart(view.series)),
    surface({ title: "Spieler im Fokus", flush: true }, view.focus.length ? [list(view.focus.map(f => row({ title: f.name, sub: f.label, trail: h("b", { class: "pl-num", text: f.value }), key: "focus:" + f.tag, chevron: true,
      onClick: () => L.openProfileDialog(ctx, { tag: f.tag, tab: f.entry, query: { ...L.playerQueries().players, page: 1 } }) }))), h("p", { class: "pl-hint pl-inset", text: "Beste belegte Leistung ab sechs Angriffen. Bei Gleichstand wechselt die Auswahl täglich." })] : h("p", { class: "pl-muted pl-inset", text: "Noch keine sechs Angriffe pro Spieler belegt." })),
    rankedOverview(ctx),
    importSurface(ctx));
  return page;
}

// Ranked block of the overview: the existing module builds it (same rows and texts); the shell shows it and forwards its clicks.
const watched = new WeakSet();
function rankedOverview(ctx) {
  const stats = ctx.source.stats, block = ctx.source.ranked ? stats.overviewRanked?.() : null;
  if (block?.pending && !watched.has(block.pending)) { watched.add(block.pending); block.pending.then(() => rerender(ctx), () => rerender(ctx)); }
  const body = block ? h("div", { class: "pl-lp sx pl-rankov", "data-key": "stats-rankov" }) : h("p", { class: "pl-muted", text: "Teilnahme, Ligen und Wochenleistung findest du unter Verlauf → Ranked." });
  if (block) {
    body.innerHTML = block.html; // the module escapes every value it puts into this markup
    body.addEventListener("click", event => {
      const hit = event.target.closest("[data-action]");
      if (!hit || !body.contains(hit) || hit.getAttribute("aria-disabled") === "true") return;
      if (hit.dataset.action === "rank-week") { stats.overviewRankedWeek(hit.dataset.week); rerender(ctx); }
      else if (hit.dataset.action === "leader") { const row = stats.overviewRankedHonor(); if (row) { ctx.navigate("statistik", "ranked"); stats.openRankedPlayer(row); } }
    });
  }
  return surface({ title: "Ranked", actions: button("Zu Ranked", { variant: "quiet", key: "stats-to-ranked", onClick: () => ctx.navigate("statistik", "ranked") }) }, body);
}

const rerender = ctx => ctx.set(s => ({ stats: { ...s.stats, rev: (s.stats?.rev || 0) + 1 } }));
function playersView(ctx, page, model, evidence) {
  const { state } = ctx, stats = ctx.source.stats, form = state.sub === "form";
  const L = live;
  if (L.queries.clanId !== model.clanId) Object.assign(L.queries, L.playerQueries(), { clanId: model.clanId }); // never carry filters of another clan
  const q = L.queries[form ? "form" : "players"];
  const size = L.playerPageSize(globalThis.innerWidth || 390);
  const view = L.playersView(evidence, q, form, size);
  const on = {
    change: (key, value) => { L.applyListChange(evidence, q, key, value); rerender(ctx); },
    toggleFilter: () => { q.filter = !q.filter; rerender(ctx); }, clear: () => { L.clearListFilters(q, form); q.page = 1; rerender(ctx); },
    asc: () => { q.asc = !q.asc; q.page = 1; rerender(ctx); }, page: n => { q.page = n; rerender(ctx); },
    filterActive: L.filterActive(q, form),
    open: tag => L.openProfileDialog(ctx, { tag, tab: form ? "form" : "players", query: { ...q, page: 1 } }),
  };
  page.append(L.playersPanel(view, q, L.PLAYER_KINDS[form ? "form" : "players"], on));
  return page;
}

function historyPage(ctx, page, model, evidence) {
  const L = live;
  if (L.queries.clanId !== model.clanId) Object.assign(L.queries, L.playerQueries(), { clanId: model.clanId });
  const q = L.queries.history;
  const view = L.historyView(evidence, q, L.playerPageSize(globalThis.innerWidth || 390));
  if (model.collector?.text) page.append(h("p", { class: "pl-hint", "data-key": "stats-collector", "data-health": model.collector.state, text: model.collector.text }));
  page.append(L.historyPanel(view, q, {
    mode: v => { L.selectHistoryMode(q, v); q.page = 1; rerender(ctx); },
    change: (key, value) => { L.applyListChange(evidence, q, key, value); rerender(ctx); },
    page: n => { q.page = n; rerender(ctx); },
    toArchive: () => { L.selectHistoryMode(q, "archive"); q.page = 1; rerender(ctx); },
    openWar: key => L.openWarDialog(ctx, key), openSeason: id => L.openSeasonDialog(ctx, id),
  }));
  return page;
}

// Ranked rows of the clan for the Ranked duel: read once per clan (the statistics module caches the read for 5 minutes), shown as loading/failed instead of an empty duel.
const rankCache = { clanId: null, state: "loading", rows: null, pending: null, at: 0 };
function ensureRankRows(ctx, model) {
  if (rankCache.clanId !== model.clanId) Object.assign(rankCache, { clanId: model.clanId, state: "loading", rows: null, pending: null, at: 0 });
  if (rankCache.pending || (rankCache.state === "ready" && Date.now() - rankCache.at < 300000)) return;
  const clanId = model.clanId;
  rankCache.pending = ctx.source.stats.rankedRows().then(r => {
    if (rankCache.clanId !== clanId) return;
    rankCache.pending = null; rankCache.at = Date.now();
    if (r?.ok) Object.assign(rankCache, { state: "ready", rows: r.rows }); else if (!rankCache.rows) rankCache.state = "failed";
    rerender(ctx);
  }, () => { if (rankCache.clanId !== clanId) return; rankCache.pending = null; if (!rankCache.rows) rankCache.state = "failed"; rerender(ctx); });
}

function comparePage(ctx, page, model, evidence) {
  const L = live;
  if (L.queries.clanId !== model.clanId) Object.assign(L.queries, L.playerQueries(), { clanId: model.clanId });
  const q = L.queries.compare;
  if (q.mode === "rank") ensureRankRows(ctx, model);
  if (model.collector?.text) page.append(h("p", { class: "pl-hint", "data-key": "stats-collector", "data-health": model.collector.state, text: model.collector.text }));
  const view = L.compareView(evidence, q, q.mode === "rank" ? rankCache : null, L.playerPageSize(globalThis.innerWidth || 390));
  const act = fn => (...a) => { fn(...a); rerender(ctx); };
  page.append(L.comparePanel(view, q, {
    mode: v => { if (v === q.mode) return; L.queries.compare = L.switchCompareMode(L.queries.compareMemory, q, v); rerender(ctx); },
    change: (key, value) => { L.applyListChange(evidence, q, key, value); rerender(ctx); },
    pick: act(slot => L.compareActions.pick(q, slot)), select: act(tag => L.compareActions.select(q, tag)), swap: act(() => L.compareActions.swap(q)),
    cell: act(key => L.compareActions.cell(q, key)), match: act(v => L.compareActions.match(q, v)), page: n => { q.page = n; rerender(ctx); },
    openPlayer: (tag, entry) => L.openProfileDialog(ctx, { tag, tab: entry === "ranked" ? "ranked" : entry === "players" ? "players" : "overview", query: { ...q, page: 1 } }),
    openWar: key => L.openWarDialog(ctx, key),
  }));
  return page;
}

