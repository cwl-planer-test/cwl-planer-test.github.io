import { analysis, compareModels, currentRanked, completedRanked, priorSeason, weekStart, overviewPerformance, completedHonor, rankedSampleGap, tournament, league } from "./cwl-stats-analysis.mjs?v=1.74.0";
import { archiveModel, archiveModels, archiveViews, readReport } from "./cwl-stats-archive.mjs?v=1.74.0";
import {
  sortPlayerFormRows,
  computeWarStats,
  computePlayerFormWindows,
  groupCwlRuns,
  selectStatWars,
  cleanTag,
} from "./cwl-stats-core.mjs?v=1.74.0";
export const thresholds = { 30: [6, 15], 90: [12, 30], 180: [20, 50] };
const DAY = 86400000;
// Caller supplies only reconciled, authorized rows of one clan. One memo per evidence snapshot.
export function createEvidence({
  wars,
  attacks,
  missedEvents = [],
  groups = [],
  conflicts = [],
  clanTag,
  clanName,
  memberTags = [],
  memberProfiles = [],
  now = Date.now(),
}) {
  const members = new Set(memberTags.map(cleanTag)),
    current = new Map(
      memberProfiles.filter((p) => members.has(cleanTag(p.playerTag))).map((p) => [cleanTag(p.playerTag), p]),
    );
  const archive = archiveModel(wars, groups, clanTag, conflicts);
  const all = selectStatWars(archive.all, { last: "all", cwlSeasons: "all", asOf: now }).filter(
    (w) => Date.parse(w.started_at) <= now,
  );
  const runs = groupCwlRuns(all),
    lookup = new Map(all.map((w) => [w.war_key, w]));
  const index = new Map(),
    cache = new Map();
  for (const a of attacks) {
    if (!archive.lookup.has(a.war_key) || !Number.isInteger(a.stars) || a.stars < 0 || a.stars > 3) continue;
    if (!index.has(a.war_key)) index.set(a.war_key, []);
    index.get(a.war_key).push(a);
  }
  for (const group of index.values()) group.sort((a, b) => b.attack_order - a.attack_order);
  function memo(key, create) {
    if (!cache.has(key)) {
      if (cache.size >= 24) cache.delete(cache.keys().next().value);
      cache.set(key, create());
    }
    return cache.get(key);
  }
  function performance({ type = "all", period = "30", limit = 10, match = "" } = {}) {
    return memo(JSON.stringify([type, period, limit, match]), () => {
      const keys = new Set(runs.find((r) => r.id === period)?.warKeys);
      let selected = all.filter(
        (w) =>
          (type === "all" || type === w.war_type) &&
          (period === "all" ||
            period === "last" ||
            keys.has(w.war_key) ||
            now - Date.parse(w.started_at) <= Number(period) * DAY),
      );
      if (period === "last") selected = selected.slice(0, Math.max(1, limit));
      const logs = selected.flatMap((w) => index.get(w.war_key) || []);
      const accepts = (a) =>
        !match ||
        (a.attacker_th > 0 &&
          a.defender_th > 0 &&
          {
            same: a.attacker_th === a.defender_th,
            up: a.attacker_th < a.defender_th,
            down: a.attacker_th > a.defender_th,
            plus: a.attacker_th <= a.defender_th,
          }[match]);
      const stats = computeWarStats(selected, logs, {
        memberTags,
        missedEvents,
        last: "all",
        cwlSeasons: "all",
        attackFilter: accepts,
      });
      const byPlayer = new Map();
      for (const a of logs.filter(accepts)) {
        const tag = cleanTag(a.attacker_tag);
        if (!byPlayer.has(tag)) byPlayer.set(tag, []);
        byPlayer.get(tag).push(a);
      }
      const rows = stats.rows
        .filter((p) => !match || p.attacks)
        .map((p) => {
          const hits = byPlayer.get(p.tag) || [],
            des = hits.filter((a) => Number.isFinite(a.destruction));
          return {
            ...p,
            name: current.get(p.tag)?.name || p.name,
            th: current.get(p.tag)?.townHall || p.th,
            hits,
            desSamples: des.length,
            destruction: des.length ? des.reduce((n, a) => n + a.destruction, 0) / des.length : null,
          };
        });
      return { ...stats, rows, selected, byWar: index };
    });
  }
  function forms(days = 30, type = "all", offset = 0) {
    return memo("form:" + [days, type, offset], () =>
      computePlayerFormWindows(all, attacks, {
        memberTags,
        memberProfiles,
        missedEvents,
        personalSlotProof: true,
        warType: type,
        asOf: now - offset * DAY,
        windows: [+days],
      }).players.map((p) => ({ ...p, ...p.windows[days], th: current.get(p.tag)?.townHall })),
    );
  }
  function ranking(days, type) {
    return memo("rank:" + [days, type], () => {
      // Exclude the inclusive lower edge of the current window from its predecessor.
      const prev = new Map(forms(days, type, +days + 1 / DAY).map((p) => [p.tag, p]));
      return forms(days, type).map((p) => {
        const b = prev.get(p.tag),
          min = thresholds[days][0],
          qualified = p.attacks >= min && p.formIndex != null && !p.formProvisional;
        return {
          ...p,
          qualified,
          delta:
            qualified && b?.attacks >= min && b.formIndex != null && !b.formProvisional && !p.formProvisional
              ? p.formIndex - b.formIndex
              : null,
        };
      });
    });
  }
  const authorized = new Set([
    ...members,
    ...attacks.map((a) => cleanTag(a.attacker_tag)),
    ...missedEvents.map((m) => cleanTag(m.player_tag)),
  ]);
  const curves = new Map();
  // Every term in the existing form calculation is player-local. Project only
  // this tag, including roster-only obligations, before evaluating 31 dates.
  function curve(days, type, tag) {
    const key = JSON.stringify([days, type, tag]);
    if (!curves.has(key)) {
      const sample = all
        .filter(
          (w) => now - Date.parse(w.started_at) <= 2 * days * DAY && (type === "all" || w.war_type === type),
        )
        .map((w) => ({
          ...w,
          roster_tags: (w.roster_tags || []).some((t) => cleanTag(t) === tag) ? [tag] : [],
        }));
      const hits = sample.flatMap((w) =>
        (index.get(w.war_key) || []).filter((a) => cleanTag(a.attacker_tag) === tag),
      );
      const misses = missedEvents.filter((m) => cleanTag(m.player_tag) === tag);
      const points = Array.from({ length: 31 }, (_, i) => {
        const t = now - (((30 - i) * days) / 30) * DAY;
        const point = computePlayerFormWindows(sample, hits, {
          asOf: t,
          windows: [days],
          memberTags: [tag],
          personalSlotProof: true,
          warType: type,
          missedEvents: misses,
        }).players[0]?.windows[days];
        return {
          t,
          n: point?.attacks,
          y: point && point.attacks >= thresholds[days][0] && !point.formProvisional ? point.formIndex : null,
        };
      });
      if (curves.size >= 80) curves.delete(curves.keys().next().value);
      curves.set(key, points);
    }
    return curves.get(key);
  }
  return {
    archive,
    logs: index,
    authorized,
    missedEvents,
    clanName,
    memo,
    curve,
    performance,
    forms,
    ranking,
    current,
    members,
    lookup,
    runs,
    now,
  };
}
export function highlights(rows, day, forms = [], group) {
  const pool = rows.filter((p) => p.attacks >= 6 && !p.former),
    seen = new Set(),
    out = [];
  const categories = [
    ["Dreierquote", (p) => p.threes / p.attacks, (p) => p.hitRate + " % · " + p.attacks + " AG"],
    ["Dreier", (p) => p.threes, (p) => p.threes + " von " + p.attacks],
    [
      "Dreier gegen höhere RH",
      (p) => p.hits.filter((a) => a.stars === 3 && a.attacker_th > 0 && a.attacker_th < a.defender_th).length,
      (p, n) => n + " Dreier",
    ],
    ["Ø Sterne", (p) => p.hits.reduce((n, a) => n + a.stars, 0) / p.attacks, (p) => stars(p.averageStars)],
  ];
  const deltas = new Map(forms.map((p) => [p.tag, p.delta]));
  categories.push(["Formplus", (p) => deltas.get(p.tag) || 0, (p, n) => "+" + n + " Punkte"]);
  if (group) {
    const eligible = group.players.filter(
      (p) =>
        !p.former &&
        p.attacks >= 6 &&
        p.row.summary.attack?.tripleRate != null &&
        p.row.summary.attack.tripleSamples >= 6,
    );
    categories.push([
      "Ranked-Dreierquote · " + group.label,
      (p) => p.row.summary.attack.tripleRate,
      (p) => pct(p.row.summary.attack.tripleRate * 100) + " · " + p.row.summary.attack.tripleSamples + " AG",
      eligible,
    ]);
  }
  for (let i = 0; i < categories.length && out.length < 3; i++) {
    const [label, score, display, candidates = pool] = categories[(day + i) % categories.length],
      best = Math.max(0, ...candidates.map(score));
    if (!best) continue;
    const ties = candidates.filter((p) => score(p) === best).sort((a, b) => a.tag.localeCompare(b.tag));
    const p = ties
      .slice(day % ties.length)
      .concat(ties)
      .find((p) => !seen.has(p.tag));
    if (p) {
      seen.add(p.tag);
      out.push({
        p,
        label: label + (ties.length > 1 ? " · geteilt (" + ties.length + ")" : ""),
        value: display(p, best),
      });
    }
  }
  return out;
}
/** The numbers of the statistics overview (two tiles, hit-rate series, "Spieler im Fokus"). The legacy panel and the app shell render the same model. */
export function overviewModel(data, group = null) {
  const summaries = ["normal", "cwl"].map((type) => data.performance({ type }));
  const day = Math.floor(Date.parse(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vienna" }).format(data.now)) / DAY);
  const focus = highlights(data.performance().rows, day, data.ranking(30, "all"), group);
  const series = summaries.map((s, i) => ({
    label: i ? "CWL" : "CW",
    unit: " %",
    values: s.selected
      .slice()
      .reverse()
      .map((w) => {
        const hits = s.byWar.get(w.war_key) || [];
        return {
          t: Date.parse(w.started_at),
          keys: [w.war_key],
          n: hits.length,
          y: hits.length ? Math.round((100 * hits.filter((a) => a.stars === 3).length) / hits.length) : null,
        };
      }),
  }));
  return { summaries, focus, series };
}
export function sortRows(rows, key, asc = false) {
  if (key === "formIndex" && rows.length && rows[0].windows) {
    const ordered = sortPlayerFormRows(rows, rows[0].days);
    if (!asc) return ordered;
    return ordered.sort((a, b) => (a.formIndex ?? Infinity) - (b.formIndex ?? Infinity));
  }
  return [...rows].sort((a, b) => {
    const av = a[key],
      bv = b[key];
    if (av == null || bv == null) return Number(av == null) - Number(bv == null) || b.attacks - a.attacks;
    return (asc ? 1 : -1) * (av - bv) || b.attacks - a.attacks || a.name.localeCompare(b.name, "de");
  });
}
export function paginate(rows, page, size = 12) {
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    n = Math.min(pages, Math.max(1, page));
  return { rows: rows.slice((n - 1) * size, n * size), page: n, pages };
}
export function listModel(data, q, form, pageSize) {
  if (data.members.size === 0 && q.membership === "current") q.membership = "";
  const result = form ? data.ranking(q.period, q.type) : data.performance(q).rows;
  const halls = [
    ...new Set(
      [...(form ? [] : result), ...data.current.values()].map((m) => m.townHall || m.th).filter(Boolean),
    ),
  ].sort((a, b) => b - a);
  if (q.th && !halls.includes(+q.th)) q.th = "";
  const rows = sortRows(
    result.filter(
      (p) =>
        (!q.th || p.th === +q.th) &&
        (!q.membership || (q.membership === "former") === p.former) &&
        (p.name + " " + p.tag).toLowerCase().includes(q.search.trim().toLowerCase()),
    ),
    q.sort,
    q.asc,
  );
  const main = form ? rows.filter((p) => p.qualified) : rows;
  const count = rows.reduce((n, p) => n + p.attacks, 0),
    triples = rows.reduce((n, p) => n + p.threes, 0);
  const total = form ? 0 : rows.reduce((n, p) => n + p.hits?.reduce((s, a) => s + a.stars, 0), 0);
  const criteria = form
    ? [
        ["formIndex", "Formwert"],
        ["delta", "Entwicklung"],
      ]
    : [
        ["hitRate", "Dreierquote"],
        ["threes", "Dreier"],
        ["attacks", "Angriffe"],
        ["averageStars", "Ø Sterne"],
        ["missedKnown", "Verpasst"],
        ["th", "Rathaus"],
        ["destruction", "Ø Zerstörung"],
      ];
  const page = paginate(main, q.page, pageSize);
  q.page = page.page;
  const [min, good] = thresholds[q.period] || [];
  const info = form
    ? `Rang ab ${min} gleichwertigen Angriffen, gute Basis ab ${good}. Veränderung in Punkten zum vorherigen Zeitraum nur bei ausreichenden bestätigten Daten.`
    : "AG = dokumentierte Angriffe. Unter sechs AG ist die Quote wenig belastbar. Verpasst bezieht sich auf alle Einsätze im Zeitraum, unabhängig vom Gegner-RH. ≥ kennzeichnet bestätigte Mindestwerte.";
return { halls, rows, main, count, triples, total, criteria, page, min, good, info };
}
/** Hints under one player row (small sample, partial evidence); the same text in the old panel and in the app shell. */
export function rowNote(p, form, thin) {
  return form
    ? [
        p.rhBasis.length > 1
          ? "Berücksichtigte Angriffe · " +
            p.rhBasis.map((b) => "RH" + b.townHall + ": " + b.attacks + " AG").join(" · ") +
            ". Auch Angriffe vor einem Upgrade zählen."
          : "",
        p.excludedUnknownRH ? p.excludedUnknownRH + " ohne RH-Zuordnung." : "",
        p.formProvisional ? "Vorläufige Zuverlässigkeit." : p.reliability == null ? "Zuverlässigkeit offen." : "",
        thin ? "Ohne Rang – zu wenige Angriffe oder unklare Zuverlässigkeit." : "",
      ]
        .filter(Boolean)
        .join(" ")
    : [
        thin ? "Kleine Stichprobe." : "",
        !p.missedComplete ? "Verpasste Angriffe nur teilweise belegt." : "",
        p.desSamples < p.attacks ? "Zerstörung nur teilweise erfasst." : "",
      ]
        .filter(Boolean)
        .join(" ");
}
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const fmt = (n, end = "") =>
  Number.isFinite(n) ? n.toLocaleString("de-AT", { maximumFractionDigits: 2 }) + end : "–";
const date = (t) =>
  new Date(t).toLocaleDateString("de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "Europe/Vienna",
  });
const stars = (n) =>
  Number.isFinite(n)
    ? n.toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "–";
const size = () => (globalThis.innerWidth <= 620 ? 6 : globalThis.innerWidth <= 1024 ? 8 : 10);
/** Number formats of the statistics panels (de-AT, "–" for unknown); the app shell uses the same ones. */
/** Default query of "Verlauf & Kriegsarchiv". */
export const historyQuery = () => ({ ...baseQuery(), mode: "curve", side: "normal", result: "", span: "all" });
/** Archive models (list, season, war report) for the app shell; page size as passed (the old page uses the window width). */
export const compareFor = (pageSize) => compareModels({ ...statsUI, size: pageSize });
export const archiveFor = (pageSize) => archiveModels({ fmt, date, pct, paginate, size: pageSize });
export { timelineModel } from "./cwl-stats-analysis.mjs?v=1.74.0";
export { readReport };
/** Switching between "Verlauf" and "Kriegsarchiv": the archive starts on the war kind and period of the curve (same rule for the old page and the app shell). */
export function selectHistoryMode(q, val) {
  q.mode = val;
  if (val === "archive") {
    q.side = q.type === "cwl" ? "cwl" : "normal";
    q.span = thresholds[q.period] || q.period === "365" ? q.period : "all";
  }
  return q;
}
/** A select/input of a panel changed: the shared rules of the old panels and the app shell (limit clamp, a single CWL run implies CWL, league cascade of the Ranked duel, a new sort starts descending, back to page 1). */
export function applyQueryChange(data, q, key, value) {
  q[key] = key === "limit" ? Math.max(1, Math.min(9999, Math.floor(+value) || 1)) : value;
  if (key === "period" && data.runs.some((r) => r.id === q.period)) q.type = "cwl";
  if (key === "season") q.tier = "";
  if (key === "season" || key === "tier") q.group = "";
  if (["season", "tier", "group"].includes(key)) q.a = q.b = q.pick = "";
  if (!["search", "th"].includes(key)) q.cell = "";
  if (key === "sort") q.asc = false;
  q.page = 1;
  return q;
}
/** Buttons of "Vergleich": choose a player for slot a/b (or close the chooser with ""), take over a player, swap, select a Rathaus pair; every action starts on page 1. */
export const compareActions = {
  pick(q, slot) { q.pick = slot; q.search = q.th = ""; q.page = 1; },
  select(q, tag) { q[q.pick || "a"] = tag; q.pick = ""; q.page = 1; },
  swap(q) { [q.a, q.b] = [q.b, q.a]; q.page = 1; },
  cell(q, key) { q.cell = q.cell === key ? "" : key; q.page = 1; },
  match(q, val) { q.match = val; q.page = 1; },
};
/** Switching between the four comparison modes: every mode remembers its own selections (`memory`), a new mode starts with the defaults of the old page. */
export function switchCompareMode(memory, old, val) {
  memory[old.mode] = old;
  return memory[val] || { ...baseQuery(), mode: val, match: val === "duel" ? "same" : "" };
}
/** Ranked summary of one player (profile tab "Ranked" and overview): plain model for the old profile and the app shell. */
export function rankedSummaryModel(rr, loading) {
  const s = rr?.summary;
  if (!s) return { text: loading ? "Ranked wird geladen …" : "Kein Turnier verfügbar." };
  return {
    title: league(s) + " · " + tournament(s),
    status:
      (rr.active ? "Laufend" : s.phase === "finished" ? "Abgeschlossen" : "Stand offen") +
      " · " + fmt(s.totalTrophies) + " Trophäen · " +
      (s.placement ? "Platz " + fmt(s.placement) : s.calculatedPlacement ? "Gruppenrang " + fmt(s.calculatedPlacement) : "Platz offen"),
    rows: [s.attack, s.defense].map((x, i) => ({
      label: i ? "DEF" : "AG",
      count: fmt(x?.count),
      triple: pct(x?.tripleRate == null ? null : 100 * x.tripleRate),
      stars: stars(x?.averageStars),
      destruction: fmt(x?.averageDestruction),
    })),
  };
}
export const statFormat = { fmt: (n, end = "") => fmt(n, end), pct: (n) => fmt(n, " %"), stars: (n) => stars(n), date: (t) => date(t), miss: (p) => miss(p), delta: (n) => delta(n), typeName: (t) => typeName(t) };
const pct = (n) => fmt(n, " %"),
  typeName = (t) => ({ normal: "CW", cwl: "CWL", all: "CW & CWL" })[t];
const delta = (n) => (n == null ? "–" : (n > 0 ? "+" : "") + n);
const miss = (p) => (p?.missedComplete ? p.missedKnown : p?.missedKnown ? "≥ " + p.missedKnown : "–");
const hint = (label, text) =>
  `<button type="button" class="sxInfo" aria-expanded="false" aria-label="${esc(label)}" data-note="${esc(text)}" title="${esc(text)}">ⓘ</button>`;
const kpi = (title, value, sub = "") =>
  `<div><small>${esc(title)}</small><strong>${esc(value)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
const bar = (n) => `<i class="sxBar"><i style="width:${n ?? 0}%"></i></i>`;
const choose = (key, label, value, options) =>
  `<select aria-label="${label}" data-field="${key}">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(value) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
const tabs = (key, list, selected) =>
  `<div class="sxTabs">${list.map(([v, t]) => `<button type="button" data-key="${key}" data-val="${v}" aria-pressed="${selected === v}">${t}</button>`).join("")}</div>`;
const periods = [30, 90, 180].map((d) => [String(d), d + " Tage"]);
const kinds = [
  ["all", "Alle"],
  ["normal", "CW"],
  ["cwl", "CWL"],
];
const profileTabs = [
  ["overview", "Überblick"],
  ["players", "CW & CWL"],
  ["form", "Spielerform"],
  ["ranked", "Ranked"],
  ["trend", "Verlauf"],
];
/** Selectable periods of the player lists (CW & CWL: with whole history and single CWL runs; Spielerform: 30/90/180 days). */
export function periodOptions(data, form) {
  return form
    ? periods
    : [
        ...periods,
        ["365", "Letztes Jahr"],
        ["all", "Gesamte Historie"],
        ["last", "Letzte X Kriege"],
        ...data.runs.map((r, i) => [
          r.id,
          "CWL " + date(r.firstAt) + " – " + date(r.lastAt) + " · " + (data.runs.length - i),
        ]),
      ];
}
function periodPicker(q, data, form) {
  const opts = periodOptions(data, form);
  return (
    choose("period", "Zeitraum", q.period, opts) +
    (q.period === "last"
      ? `<input type="number" aria-label="Letzte X Kriege" min="1" max="9999" data-field="limit" value="${q.limit}">`
      : "")
  );
}
function chart(series, metric = "hitRate", relative = false) {
  const points = series.flatMap((s) => s.values.filter((v) => v.y != null));
  if (!points.length) return "<p>Noch keine belegten Werte für diesen Zeitraum.</p>";
  const times = series.flatMap((s) => s.values.map((v) => v.t));
  const min = relative ? series[0].start : Math.min(...times),
    max = relative ? min + 29 * series[0].step : Math.max(...times);
  const high =
    metric === "averageStars" ? 3 : metric === "attacks" ? Math.max(...points.map((v) => v.y)) : 100;
  const format = (n) =>
    metric === "averageStars"
      ? stars(n) + " ★"
      : metric === "attacks"
        ? fmt(n) + " AG"
        : metric === "form"
          ? fmt(n) + " P"
          : pct(n);
  const color = (s) => (s.label === "CWL" || s.label === "Davor" ? "var(--sxOther)" : "var(--primary)");
  const axis = (t) => (relative ? "Tag " + (1 + Math.round((t - series[0].start) / DAY)) : date(t));
  return `<div class="sxPlot"><svg viewBox="0 0 500 164" aria-label="Leistungsverlauf">${[0, 0.5, 1].map((f) => `<path d="M66 ${144 - 130 * f} H488" stroke="var(--line)"/><text x="0" y="${149 - 130 * f}" font-size="14" fill="currentColor">${format(high * f)}</text>`).join("")}${series
    .map((s) => {
      let prev = null;
      return `<g fill="${color(s)}">${s.values
        .map((v) => {
          if (v.y == null) {
            prev = null;
            return "";
          }
          const x = min === max ? 278 : 66 + ((v.t - min) * 422) / (max - min),
            y = 144 - (130 * v.y) / high;
          const gap = prev && v.t - prev.t > (s.step || 2.2 * DAY);
          const line = prev
            ? `<path d="M${prev.x} ${prev.y} L${x} ${y}" stroke="${color(s)}" stroke-width="2.4" ${gap ? 'stroke-dasharray="5 5"' : ""}/>`
            : "";
          prev = { x, y, t: v.t };
          const label = esc(
            s.label + " · " + date(v.actual ?? v.t) + " · " + format(v.y) + " · " + v.n + " AG",
          );
          return (
            line +
            `<circle tabindex="0" role="button" aria-label="${label}" data-note="${label}" data-wars="${esc(JSON.stringify(v.keys || []))}" cx="${x}" cy="${y}" r="4.3" stroke="transparent" stroke-width="8"/>`
          );
        })
        .join("")}</g>`;
    })
    .join(
      "",
    )}</svg><small>${axis(min)}${series.map((s) => `<span style="color:${color(s)}">● ${s.label}</span>`).join("")}${axis(max)}</small><output></output></div>`;
}
function formPlot(data, q, tag) {
  const values = data.curve(+q.period, q.type, tag);
  return chart([{ label: "Form", values, step: (q.period / 30) * DAY }], "form");
}
/** Default query of every list/analysis panel. */
export const baseQuery = () => ({
  metric: "hitRate",
  unit: "day",
  type: "all",
  period: "30",
  limit: 10,
  match: "",
  th: "",
  membership: "",
  search: "",
  page: 1,
  sort: "hitRate",
  asc: false,
});
const pager = (result, total) =>
  result.pages === 1
    ? ""
    : `<footer><small>${total} Einträge</small><button data-page="${result.page - 1}" ${result.page <= 1 ? "disabled" : ""} aria-label="Vorige Seite">‹</button> ${result.page} / ${result.pages} <button data-page="${result.page + 1}" ${result.page === result.pages ? "disabled" : ""} aria-label="Nächste Seite">›</button></footer>`;

export function mountStatistics({ root, sb, readRanked, context, navigate, openRanked }) {
  const host = (id) => root.querySelector("#sx-" + id + ",[data-sx-host=\"" + id + "\"]"), // the 2nd instance in the app shell has no ids (they would clash with the existing page)
    dialog = host("profile");
  if (!dialog) return;
  const views = analysis(statsUI),
    archive = archiveViews(statsUI);
  let compareStates = {},
    stack = [],
    reports = new Map();
  let previousWeek, honorWeek, seasons, rankSync, rankFailed;
  let data, source, identity, section, states, profile, rankRows, rankTime, request, returnFocus, scroll;
  function reset() {
    compareStates = {};
    stack = [];
    reports.clear();
    if (dialog.open) dialog.close();
    for (const id of ["overview", "players", "form", "compare", "history", "profile"]) {
      host(id).replaceChildren();
      host(id)._markup = null;
    }
    states = {
      overview: {week:null,groups:{}},
      compare: { ...baseQuery(), mode: "duel", match: "same" },
      history: historyQuery(),
      players: baseQuery(),
      form: { ...baseQuery(), sort: "formIndex", membership: "current" },
    };
    data = source = profile = rankRows = request = null;
    rankTime = 0;
    previousWeek=honorWeek=seasons=rankSync=null;rankFailed=false;
  }
  reset();
  function updateRankedProfile(rows) {
    for(const entry of [...stack.map(i=>i.profile),profile]){
      const chosen=entry?.ranked?.summary;
      if(!chosen)continue;
      const next=rows.find(r=>cleanTag(r.player_tag)===entry.tag &&
        r.summary?.seasonId===chosen.seasonId && r.summary?.groupTag===chosen.groupTag);
      if(next)entry.ranked=next;
    }
  }
  async function ranked(forShell){
    if((!forShell && !root.classList.contains("active")) || !sb.rpc || request)return;
    const fresh=Date.now()-rankTime<300000,overviewWanted=forShell||section==="overview";
    if(fresh && (!overviewWanted || rankFailed ||
       !priorSeason(currentRanked(rankRows,data),seasons) || previousWeek))return;
    const clan=context().clanId,token=request={};
    // one stable promise per load, so the app shell can redraw once when it is through
    token.done=new Promise(resolve=>{token.settle=resolve});
    const valid=()=>token===request && context().active && context().clanId===clan;
    try{
      if(!fresh){
        const result=await readRanked();
        if(!valid())return;
        if(result.error || !Array.isArray(result.data?.rows))throw Error("ranked_unavailable");
        rankRows=result.data.rows;
        seasons=result.data.seasons;
        rankSync=result.data.sync;
        rankFailed=false;
        updateRankedProfile(rankRows);
      }
      const key=priorSeason(currentRanked(rankRows,data),seasons);
      const needed=overviewWanted || section==="overview" || previousWeek;
      if(previousWeek?.key!==key)previousWeek=null;
      if(key && needed){
        try{
          const result=await readRanked(key);
          if(!valid())return;
          if(result.error || !Array.isArray(result.data?.rows))throw Error("season_unavailable");
          previousWeek={key,rows:result.data.rows};
          if(!completedHonor(previousWeek.rows,data,key).pending)
            honorWeek=previousWeek;
        }catch{
          if(!valid())return;
          previousWeek={key,rows:previousWeek?.rows,failed:true};
          return false;
        }
      }
      return true;
    }catch{
      if(valid())rankFailed=true;
      return false;
    }finally{
      token.settle();
      if(valid()){
        request=null;
        rankTime=Date.now();
        if(["overview","compare"].includes(section))update();
        if(profile && ["ranked","overview"].includes(profile.tab))drawProfile();
      }
    }
  }
  function rankProjection(){
    const model=currentRanked(rankRows,data);
    const key=priorSeason(model,seasons);
    const past=key && previousWeek?.key===key ? completedRanked(previousWeek.rows,data,key) : null;
    const currentGroups=overviewPerformance(model);
    const previousGroups=overviewPerformance(past);
    const selection=states.overview;
    const week=selection.week || (currentGroups.length || !previousGroups.length?"current":"previous");
    const groups=week==="current"?currentGroups:previousGroups;
    const group=groups.find(g=>g.key===selection.groups[week]) || groups[0];
    const honor=honorWeek && completedHonor(honorWeek.rows,data,honorWeek.key).row;
    return {model,key,week,groups,group,honor};
  }
  function rankText({model,key,week,groups,group:g,honor}) {
    const warning=rankFailed ? "Ranked-Aktualisierung fehlgeschlagen." :
      previousWeek?.failed ? "Rückblick konnte nicht aktualisiert werden." : "";
    const status=warning?'<p role="status">'+warning+" "+
      ((rankFailed?rankRows:previousWeek?.rows || honor)?"Gespeicherter Stand wird angezeigt.":"Bitte erneut aktualisieren.")+'</p>':"";
    const lastSuccess=Date.parse(rankSync?.last_success_at);
    const freshness=!warning && (rankSync?.errors
      ? "Einzelne Ranked-Abrufe sind fehlgeschlagen."
      : Date.now()-lastSuccess>2*60*60*1000 ? "Ranked-Daten wurden seit mehr als zwei Stunden nicht aktualisiert." : "");
    if(!rankRows)return status || (request?"Ranked wird geladen …":"Keine Ranked-Daten verfügbar.");
    const {start,total,distribution}=model || {total:0,distribution:[]};
    const spread=tiers=>tiers.map(t=>`<li><span>${esc(t.name)}</span><b>${t.rows.length}</b><span aria-hidden="true">${bar(t.rows.length / total * 100)}</span></li>`).join("");
    let historicalGap=false;
    const stats=side=>{
      const m=views.rankedSamples(g.players,side), off=side==="attack";
      if(rankedSampleGap(m,g.players.length))historicalGap=true;
      const sample=n=>n ? off ? n+" "+(n===1?"Angriff":"Angriffe") : n+" "+(n===1?"Verteidigung":"Verteidigungen") : "";
      const metric=(label,entry,format)=>`<div><dt>${label}</dt><dd>${format(entry.value)}${entry.n && entry.n!==m.rate.n ? ` <small>Basis: ${sample(entry.n)}</small>` : ""}</dd></div>`;
      return `<div class="sxRankMetric"><b>${off?"Angriff":"Verteidigung"}</b>
        <strong>${m.rate.value==null?"–":pct(m.rate.value*100)}</strong>
        <small>Dreierquote${m.rate.n?" · "+sample(m.rate.n)+" ausgewertet":""}</small>
        ${m.rate.value==null?"":bar(m.rate.value*100)}
        <dl>${metric("Ø Sterne",m.stars,stars)}${metric("Ø Zerstörung",m.destruction,pct)}</dl></div>`;
    };
    const s=honor?.summary;
    const award=s ? `<button class="sxRankHonor" data-action="leader" data-player="${esc(honor.player_tag)}" data-week="${esc(s.seasonId)}">
      <span class="sxHonorIcon" aria-hidden="true">🏆</span><span><small>Bester Spieler · Woche ab ${date(weekStart(s.seasonId))}</small>
      <b>${esc(s.name||honor.player_tag)}</b><small>${esc(league(s))} · ${s.placement?"Platz "+fmt(s.placement):s.calculatedPlacement?"Gruppenrang "+fmt(s.calculatedPlacement):"Platz offen"} · ${fmt(s.totalTrophies)} Trophäen</small></span><span aria-hidden="true">›</span></button>`:"";
    const currentLabel=total===1?"bestätigter Teilnehmer":"bestätigte Teilnehmer";
    const past=week==="previous";
    const weekDate=past?weekStart(key):start;
    const label=(past?"Abgeschlossene Woche":"Aktuelle Woche")+(Number.isFinite(weekDate)?" ab "+date(weekDate):"");
    const overflow=distribution.slice(4);
    const samples=g?stats("attack")+stats("defense"):"";
    const endPending=past && key && previousWeek?.rows?.some(r=>
      data.members.has(cleanTag(r.player_tag)) && r.summary?.seasonId===key && r.summary?.phase!=="finished");
    return status+(freshness?`<p role="status">${freshness}</p>`:"")+`<div class="sxClanRank"><div><b>Aktuelle Teilnahme${model?" · "+date(start):""}</b>
      ${model?`<div class="sxRankCount"><strong>${total}</strong> ${currentLabel} · ${data.members.size} Clanmitglieder</div>
      <div aria-hidden="true">${bar(total / data.members.size * 100)}</div>
      <p class="sxTierHeading"><b>${distribution.length||"–"} ${distribution.length===1?"Liga":"Ligen"}</b></p>
      <ul class="sxTierBars">${spread(distribution.slice(0,4))}</ul>
      ${overflow.length?`<details data-ranked-details="tiers"><summary data-ranked-toggle="tiers">${overflow.length} weitere ${overflow.length===1?"Liga":"Ligen"}</summary><ul class="sxTierBars">${spread(overflow)}</ul></details>`:""}`:
        "<p>Keine Teilnehmer für die aktuelle Woche bestätigt.</p>"}</div>
      <div><div class="sxRankWeeks">
        <button data-action="rank-week" data-week="previous" aria-label="Abgeschlossene Woche" aria-disabled="${past || !key}">‹</button>
        <b aria-live="polite">${label}</b>
        <button data-action="rank-week" data-week="current" aria-label="Aktuelle Woche" aria-disabled="${!past}">›</button>
      </div>
      ${g ? `<small class="sxRankBasis">${esc(g.league)} · ${g.players.length} Spieler</small>
        <div class="sxSamples">${samples}</div>
        <details data-ranked-details="performance"><summary data-ranked-toggle="performance">Leistungsdetails</summary>
          <small>${esc(g.rules)}</small>
          ${groups.length>1?choose("rankGroup","Liga und Regeln",g.key,groups.map(x=>[x.key,groups.some(y=>y!==x&&y.league===x.league)?x.league+" · "+x.rules:x.league])):""}
        </details>` :
        `<p>${request?"Leistung wird geladen …":"Keine Kampfwerte für diese Woche."}</p>`}
      ${endPending?"<small>Für diese Woche fehlen bestätigte Endergebnisse.</small>":past && historicalGap?"<small>Zu dieser Woche fehlen einzelne Kampfwerte.</small>":""}</div></div>
      ${award}`;
  }

  function overview() {
    ranked();
    const projection=rankProjection();
    const strict=projection.model?.groups || [];
    const selected=strict.find(g=>g.key===states.overview.groups.current) || strict[0];
    const { summaries, focus, series } = overviewModel(data, selected?.comparable ? selected : null);
    return `<header><h3>Clan im Überblick</h3><small>Letzte 30 Tage</small></header><div class="sxPair">${summaries.map((s, i) => `<button class="sxTile" data-go="${i ? "cwl" : "normal"}"><b>${i ? "CWL" : "Clankriege"} ↗</b><strong>${pct(s.hitRate)}</strong><small>Dreierquote</small>${bar(s.hitRate)}<span>Angriffe <b>${s.attacks}</b></span><span>Ø Sterne <b>${stars(s.averageStars)}</b></span><span>${i ? "Kriegstage" : "Kriege"} <b>${s.wars}</b></span></button>`).join("")}</div>
 <div class="sxDash"><div class="sxTile"><header><b>Dreierquote je Krieg</b><button data-go="history">Verlauf ↗</button></header>${chart(series)}</div>
 <div class="sxTile"><header><b>Spieler im Fokus</b>${hint("Auswahl", "Beste belegte Leistung ab sechs Angriffen. Bei Gleichstand wechselt die Auswahl täglich.")}</header>
 ${focus.map(({ p, label, value }) => `<button class="sxFocus" data-entry="${p.row ? "ranked" : label.startsWith("Form") ? "form" : "overview"}" data-tag="${esc(p.tag)}"><span>${esc(p.name)}<small>${esc(label)}</small></span><b>${esc(value)} ›</b></button>`).join("") || "<small>Noch keine sechs Angriffe pro Spieler belegt.</small>"}</div></div>
 <section class="sxTile" id="sx-rank"><header><b>Ranked</b><button data-go="ranked">Zum Ranked-Tab</button></header>${rankText(projection)}</section>`;
  }
  function list(q, form) {
    const { halls, rows, main, count, triples, total, criteria, page, min, good, info } = listModel(data, q, form, size());
    return `<header><h3>${form ? "Spielerform" : "CW & CWL"}</h3>${hint("Wertung und Stichprobe", info)}</header>
 ${form ? `<details><summary>Wie entsteht der Formwert? · 65 % Leistung + 35 % Zuverlässigkeit</summary>Erfolge gegen gleichwertige Rathäuser und die Nutzung vorgesehener Angriffe zählen. Längere Serien sind belastbarer. ${info} Lücken bei anderen Spielern verhindern deinen Rang nicht, wenn deine eigenen Angriffe und Ausfälle vollständig belegt sind. Ungeklärte persönliche Einsätze verhindern einen Rang. – bedeutet fehlende Vergleichsdaten.</details>` : ""}
 <div class="sxControls">${tabs(
   "type",
   form
     ? [
         ["all", "CW + CWL"],
         ["cwl", "CWL"],
       ]
     : kinds,
   q.type,
 )}${periodPicker(q, data, form)}${form ? choose("th", "Rathaus", q.th, [["", "Alle RH"], ...halls.map((h) => [h, "RH " + h])]) : ""}<button data-action="filter" aria-expanded="${!!q.filter}">Filter${q.match || q.th || q.membership !== (form ? "current" : "") ? " •" : ""}</button></div>
 ${
   q.filter
     ? `<div class="sxControls">${form ? "" : choose("th", "Rathaus", q.th, [["", "Alle Rathäuser"], ...halls.map((h) => [h, "RH " + h])])}${choose(
         "membership",
         "Mitgliedschaft",
         q.membership,
         [
           ["", "Alle Spieler"],
           ["current", "Aktuelle Mitglieder"],
           ["former", "Ehemalige"],
         ],
       )}${
         form
           ? ""
           : choose("match", "Gegner-Rathaus", q.match, [
               ["", "Alle Gegner"],
               ["same", "Gleiches RH"],
               ["up", "Höheres RH"],
               ["down", "Niedrigeres RH"],
               ["plus", "Gleich oder höher"],
             ])
       }<button data-action="clear">Zurücksetzen</button></div>`
     : ""
 }
 <div class="sxKpi">${form ? kpi("Ø Formwert", main.length ? fmt(main.reduce((n, p) => n + p.formIndex, 0) / main.length) : "–") + kpi("Mit Rang", main.length + " / " + rows.length) + kpi("Gute Basis", main.filter((p) => p.attacks >= good).length) : kpi("Angriffe", count) + kpi("Dreierquote", count ? pct(Math.round((100 * triples) / count)) : "–") + kpi("Ø Sterne", count ? stars(total / count) : "–")}</div>
 <div class="sxControls sxSearch"><input type="search" aria-label="Spieler suchen" placeholder="Suche" data-field="search" value="${esc(q.search)}">${choose("sort", "Sortieren", q.sort, criteria)}<button aria-label="Sortierrichtung ändern" data-action="asc">${q.asc ? "↑" : "↓"}</button></div>
 ${pager(page, main.length)}<div class="sxList ${form ? "sxForm" : ""}"><div class="sxRow sxHead"><span>Spieler / RH</span>${form ? "<span>Relevante AG</span><span>Form</span><span>Trend</span>" : '<span>AG</span><span class="sxWide">Dreier</span><span>3★</span><span>Ø ★</span><span class="sxWide">Ø %</span><span>Verpasst</span>'}</div>
 ${
   page.rows
     .map((p, i) => {
       const n = (q.page - 1) * size() + i,
         thin = form ? !p.qualified : p.attacks > 0 && p.attacks < 6;
       const note = rowNote(p, form, thin);
       return (
         `<div class="sxRecord stats-action-row">` +
         `<button class="sxRow" data-tag="${esc(p.tag)}" title="${esc(note)}"><span class="sxPlayerLabel">${form && !thin ? n + 1 + ". " : ""}${Number.isInteger(p.th) ? `<img class="stats-th-icon" src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${p.th}.webp" width="26" height="26" loading="lazy" decoding="async" alt="" onerror="this.remove()">` : ""}${esc(p.name)}<small>${p.th ? "RH " + esc(p.th) : "RH –"}${p.former ? " · ehem." : ""}${!form && p.th && !data.current.get(p.tag)?.townHall ? " · hist." : ""}</small></span>${form ? `<span>${p.attacks}</span><b>${fmt(p.formIndex)}${p.formProvisional ? "*" : ""}${bar(p.formIndex)}</b><span class="${p.delta > 0 ? "sxUp" : p.delta < 0 ? "sxDown" : "sxNeutral"}">${delta(p.delta)}</span>` : `<span>${p.attacks}</span><span class="sxWide">${p.threes}</span><b>${pct(p.hitRate)}${bar(p.hitRate)}</b><span>${stars(p.averageStars)}</span><span class="sxWide">${fmt(p.destruction)}</span><span>${miss(p)}</span>`}</button>${note ? hint("Daten zu " + p.name, note) : "<span></span>"}${form ? `<button data-curve="${esc(p.tag)}" aria-expanded="${q.curve === p.tag}" aria-label="Formverlauf">⌁</button>` : ""}</div>${form && q.curve === p.tag ? formPlot(data, q, p.tag) : ""}`
       );
     })
     .join("") ||
   (form
     ? `<p>Noch keine bewertbaren Spieler</p><small>Mindestens ${min} gleichwertige AG und bestätigte Zuverlässigkeit erforderlich.</small>`
     : "<p>Keine passenden Leistungsdaten.</p>")
 }</div>${pager(page, main.length)}`;
  }
  function drawProfile() {
    if (profile.kind) {
      const focused = dialog.contains(document.activeElement) ? document.activeElement.dataset : null;
      const top = dialog.scrollTop;
      dialog.innerHTML =
        `<header><h3>${profile.kind === "war" ? "Kriegsbericht" : "CWL-Durchgang"}</h3>${back()}<button data-action="close" aria-label="Schließen">✕</button></header>` +
        (profile.kind === "war"
          ? archive.report(data, profile)
          : archive.season(data.archive.runs.find((r) => r.id === profile.key)));
      if (focused)
        [...dialog.querySelectorAll("button")]
          .find((b) => JSON.stringify(b.dataset) === JSON.stringify(focused))
          ?.focus({ preventScroll: true });
      dialog.scrollTop = top;
      return;
    }
    const { tag, tab, q } = profile;
    const previous = dialog.scrollTop;
    const focused = dialog.contains(document.activeElement) ? document.activeElement.dataset : null;
    const expanded = dialog.querySelector("details")?.open;
    const member = data.current.get(tag);
    const rr = profile.ranked || rankRows?.find((r) => cleanTag(r.player_tag) === tag),
      s = rr?.summary;
    const form = tab === "form",
      days = periods.some(([d]) => d === q.period) ? q.period : "30";
    const f = tab === "ranked" ? null : data.ranking(days, form ? q.type : "all").find((p) => p.tag === tag);
    const p = form || tab === "ranked" ? null : data.performance(q).rows.find((p) => p.tag === tag),
      hits = p?.hits || [];
    const name = member?.name || p?.name || f?.name || s?.name || tag;
    const rankedModel = rankedSummaryModel(rr, !!request);
    const rankedSummary = rankedModel.text
      ? `<p>${rankedModel.text}</p>`
      : `<h4>${esc(rankedModel.title)}</h4><small>${rankedModel.status}</small><table><thead><tr><th>Bereich</th><th>Anzahl</th><th>3 ★</th><th>Ø ★</th><th>Ø %</th></tr></thead><tbody>${rankedModel.rows.map((x) => `<tr><th>${x.label}</th><td>${x.count}</td><td>${x.triple}</td><td>${x.stars}</td><td>${x.destruction}</td></tr>`).join("")}</tbody></table>`;
    let content = "";
    if (tab === "ranked")
      content =
        rankedSummary +
        `<button data-action="ranked">${s ? "Turnier & Kampflog" : "Zur Ranked-Statistik"} ↗</button>`;
    else if (tab === "trend") content = views.timeline(data, q, tag);
    else if (form) {
      content = `<div class="sxKpi">${kpi(f?.formProvisional ? "Vorläufig" : "Formwert", fmt(f?.formIndex), f?.qualified ? "Trend " + delta(f.delta) : "Ohne Rang") + kpi("Leistung", fmt(f?.performanceIndex), fmt(f?.attacks) + " relevante AG") + kpi("Zuverlässigkeit", pct(f?.reliability), f?.reliabilityProvisional ? "Vorläufig" : f?.reliabilityComplete ? "Bestätigt" : "Offen")}</div>
 <h4>Rollierender Formwert · ${days} Tage</h4>${formPlot(data, q, tag)}
 <p>65 % Angriffsleistung gegen gleiches RH und 35 % Zuverlässigkeit. Die Wilson-Untergrenze bewertet kurze Serien vorsichtig. Unter ${thresholds[days][0]} relevanten Angriffen bleibt der Wert ohne Rang.</p>
 ${f?.rhBasis.map((b) => `<p>RH ${b.townHall} gegen RH ${b.townHall} · ${b.attacks} AG</p>`).join("") || "Keine vergleichbaren Angriffe."}
 <small>${fmt(f?.performed)} ausgeführt · ${fmt(f?.missedKnown)} bestätigt verpasst · ${fmt(f?.excludedUnknownRH)} ohne RH-Zuordnung</small>`;
    } else {
      const breakdown = new Map();
      for (const a of hits) {
        const key =
          a.attacker_th && a.defender_th
            ? "RH " + a.attacker_th + " gegen RH " + a.defender_th
            : "Zuordnung fehlt";
        const b = breakdown.get(key) || [0, 0];
        b[0]++;
        if (a.stars === 3) b[1]++;
        breakdown.set(key, b);
      }
      const page = paginate(hits, q.page, tab === "overview" ? 4 : 10);
      content = `<div class="sxKpi sxFour">${kpi("Angriffe", fmt(p?.attacks), typeName(q.type)) + kpi("Dreierquote", pct(p?.hitRate), fmt(p?.threes) + " Dreier") + kpi("Ø Sterne", stars(p?.averageStars), pct(p?.destruction) + " Zerstörung") + kpi("Verpasst", miss(p))}</div>
 ${p && !p.missedComplete ? "<small>Offene Slots – nur bestätigte Ausfälle zählen. Sie gelten für alle Gegner-RH.</small>" : ""}
 ${p && p.desSamples < p.attacks ? `<small>Zerstörung für ${p.desSamples} von ${p.attacks} Angriffen bekannt.</small>` : ""}
 ${p && p.attacks < 6 ? "<small>Wenige Angriffe – Quote nur bedingt aussagekräftig.</small>" : ""}
 ${tab === "overview" ? `<button class="sxRank" data-key="tab" data-val="form">${f?.formProvisional ? "Vorläufige Form" : "Form"} · ${days} Tage <b>${fmt(f?.formIndex)} · Trend ${delta(f?.delta)} ›</b></button>${rankedSummary}` : `<h4>Angriffe nach Rathauslevel</h4><table><thead><tr><th>Angreifer / Gegner</th><th>Dreier / AG</th><th>Quote</th></tr></thead><tbody>${[...breakdown].map(([key, [n, t]]) => `<tr><td>${esc(key)}</td><td>${t}/${n}</td><td>${pct((100 * t) / n)}</td></tr>`).join("")}</tbody></table>`}
 ${tab === "players" ? pager(page, hits.length) : ""}
 <h4>${tab === "overview" ? "Letzte Angriffe" : "Angriffshistorie"}</h4>
 ${
   page.rows
     .map((a) => {
       const w = data.lookup.get(a.war_key);
       return `<button data-war="${esc(a.war_key)}" class="sxFocus"><span>${typeName(w.war_type)} · ${date(w.started_at)}<small>${esc(w.opponent_name)} · RH ${esc(a.attacker_th || "–")} → ${esc(a.defender_th || "–")}</small></span><b>${a.stars} ★　${pct(a.destruction)}</b></button>`;
     })
     .join("") || "<small>Keine dokumentierten Angriffe.</small>"
 }${tab === "players" ? pager(page, hits.length) : ""}`;
    }
    dialog.innerHTML = `<header><div><h3>${esc(name)}</h3><small>${esc(tag)} · RH ${esc(member?.townHall || p?.th || s?.townHallLevel || "–")} · ${data.members.has(tag) ? "Im Clan" : data.members.size ? "Ehemalig" : "Status offen"}</small></div>${back()}<button data-action="close" aria-label="Profil schließen">✕</button></header>${tabs("tab", profileTabs, tab)}
 ${
   tab === "ranked"
     ? ""
     : `<div class="sxControls">${periodPicker(q, data, form)}${tabs(
         "type",
         form
           ? [
               ["all", "CW + CWL"],
               ["cwl", "CWL"],
             ]
           : kinds,
         q.type,
       )}</div>${q.match ? "<button data-action='unmatch'>Gegnerfilter entfernen ×</button>" : ""}`
 }${content}${tab === "overview" || tab === "form" ? `<div class="sxActions"><button data-current-profile="${esc(tag)}">Aktuelles RH prüfen</button><p class="stats-current-profile-result"></p><button data-linked-player="${esc(tag)}">Weitere berechtigte Clans</button><div class="stats-linked-history-result"></div></div>` : ""}`;
    if (focused) {
      const match = [...dialog.querySelectorAll("button,select,input")].find((el) =>
        ["key", "val", "field", "action", "page", "war", "tag", "currentProfile", "linkedPlayer"].every(
          (k) => el.dataset[k] === focused[k],
        ),
      );
      match?.focus({ preventScroll: true });
    }
    if (expanded && dialog.querySelector("details")) dialog.querySelector("details").open = true;
    dialog.scrollTop = previous;
  }
  function update() {
    if (!data) return;
    const el = host(section);
    if (!el) return;
    const active = root.ownerDocument.activeElement,
      field = el.contains(active) && active.dataset.field,
      start = active?.selectionStart;
    if (section === "compare" && states.compare.mode === "rank") ranked();
    const markup =
      section === "overview"
        ? overview()
        : section === "compare"
          ? views.compare(data, states.compare, rankRows)
          : section === "history"
            ? archive.history(data, states.history, views.timeline)
            : list(states[section], section === "form");
    if (el._markup !== markup || !el.firstChild) {
      const expanded = el.querySelector("details:not([data-ranked-details])")?.open;
      const focused = el.contains(active) && active.matches("button,summary") ? active : null;
      const row = el.querySelector(".sxScroll"),
        left = row?.scrollLeft;

      const openRankedDetails = new Set([...el.querySelectorAll("details[data-ranked-details][open]")].map(d=>d.dataset.rankedDetails));
      el.innerHTML = markup;
      for(const details of el.querySelectorAll("details[data-ranked-details]"))
        details.open=openRankedDetails.has(details.dataset.rankedDetails);
      el._markup = markup;
      if (expanded && el.querySelector("details:not([data-ranked-details])")) el.querySelector("details:not([data-ranked-details])").open = true;
      if (left && el.querySelector(".sxScroll")) el.querySelector(".sxScroll").scrollLeft = left;
      if (focused) {
        const match = [...el.querySelectorAll(focused.localName)].find(
          (b) => JSON.stringify(b.dataset) === JSON.stringify(focused.dataset) && !b.disabled,
        );
        match?.focus({ preventScroll: true });
      }
      if (field) {
        const input = el.querySelector('[data-field="' + field + '"]');
        input?.focus({ preventScroll: true });
        if (start != null) input?.setSelectionRange(start, start);
      }
    }
  }
  // Dialog state stays in memory. The browser entry contains no player or clan ID.
  const win = root.ownerDocument.defaultView;
  let depth = 0,
    drag = null;
  const back = () => (stack.length ? '<button data-action="back">‹ Zurück</button>' : "");
  function place(x, y) {
    const r = dialog.getBoundingClientRect();
    dialog.style.transform = `translate(${Math.max((r.width - win.innerWidth) / 2, Math.min(x, (win.innerWidth - r.width) / 2))}px,${Math.max((r.height - win.innerHeight) / 2, Math.min(y, (win.innerHeight - r.height) / 2))}px)`;
  }
  dialog.addEventListener("pointerdown", (e) => {
    if (
      e.pointerType !== "mouse" ||
      e.button !== 0 ||
      !e.target.closest("header") ||
      e.target.closest("button,a,input,select,textarea,summary,[contenteditable]") ||
      win.innerWidth <= 620
    )
      return;
    const r = dialog.getBoundingClientRect();
    drag = [
      r.x + (r.width - win.innerWidth) / 2 - e.clientX,
      r.y + (r.height - win.innerHeight) / 2 - e.clientY,
    ];
    dialog.setPointerCapture(e.pointerId);
    dialog.classList.add("sxDragging");
  });
  dialog.addEventListener("pointermove", (e) => {
    if (drag) place(drag[0] + e.clientX, drag[1] + e.clientY);
  });
  function endDrag(){
    drag=null;
    dialog.classList.remove("sxDragging");
  }
  for(const event of ["pointerup","pointercancel","lostpointercapture","close"])
    dialog.addEventListener(event,endDrag);
  win.addEventListener("resize", () => {
    endDrag();
    dialog.style.transform = "";
    if (data && !profile) update();
  });
  function show(detail) {
    if (!profile) {
      scroll = win.scrollY;
      returnFocus = root.ownerDocument.activeElement;
      dialog.style.transform = "";
    } else
      stack.push({
        profile,
        top: dialog.scrollTop,
        focus: [...dialog.querySelectorAll("button")].indexOf(document.activeElement),
      });
    profile = detail;
    drawProfile();
    try {
      win.history.pushState({ statsDrawer: true }, "");
      depth++;
    } catch {}
    if (!dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.open = true;
    }
    dialog.scrollTop = 0;
    dialog.querySelector("[data-action=close]")?.focus({ preventScroll: true });
  }
  function previous() {
    if (!stack.length) return dialog.close();
    const item = stack.pop();
    profile = item.profile;
    drawProfile();
    dialog.scrollTop = item.top;
    dialog.querySelectorAll("button")[item.focus]?.focus({ preventScroll: true });
  }
  win.addEventListener("popstate", () => {
    if (depth) {
      depth--;
      previous();
    }
  });
  const goBack = () => (depth ? win.history.back() : previous());
  dialog.addEventListener("cancel", (e) => {
    if (stack.length) {
      e.preventDefault();
      goBack();
    }
  });
  function open(tag, tab, rankedRow) {
    if (!data) return;
    const origin = states[section];
    const q = {
      ...baseQuery(),
      ...(!profile && !rankedRow && origin && section !== "history" ? origin : {}),
      page: 1,
    };
    if (profile || (!rankedRow && section === "history")) q.period = "all";
    if (tab === "form" && !thresholds[q.period]) q.period = "30";
    ranked();
    show({ tag: cleanTag(tag), tab, ranked: rankedRow, q });
  }
  async function fetchDetail(d) {
    const model = data,
      w = model.archive.lookup.get(d.key),
      clan = context().clanId;
    if (!w) { d.loading=false; d.failed=true; return false; }
    if (!reports.has(d.key)) reports.set(d.key, readReport(sb, clan, w));
    const pending = reports.get(d.key);
    try {
      const r = await pending;
      if (data !== model || context().clanId !== clan) return;
      if (!r && d.report) throw Error("missing_report");
      d.report = r;
    } catch {
      if (data !== model || context().clanId !== clan) return;
      reports.delete(d.key);
      d.failed = true;
    }
    d.loading = false;
    if (profile === d) drawProfile();
    return !d.failed;
  }
  function detail(kind, key) {
    const d = {
      kind,
      key,
      q: { view: "score", team: "own", direction: "off", page: 1 },
      loading: kind === "war",
    };
    show(d);
    if (d.loading) void fetchDetail(d);
  }
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    if (depth && win.history.state?.statsDrawer) win.history.go(-depth);
    depth = 0;
    stack = [];
    profile = null;
    if (returnFocus?.dataset?.rankedAction==="player" && !returnFocus.isConnected)
      returnFocus=[...root.querySelectorAll('[data-ranked-action="player"]')].find(el=>el.dataset.key===returnFocus.dataset.key);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    if (data && win.scrollY !== scroll) win.scrollTo(0, scroll);
  });
  function change(e) {
    const input = e.target;
    if (!input.closest?.(".sx") || !input.dataset.field) return;
    if ((e.type === "input") !== (input.type === "search")) return;
    const q = profile?.q || states[section],
      key = input.dataset.field;
    if(key==="rankGroup"){
      const {week,groups}=rankProjection();
      if(groups.some(g=>g.key===input.value))q.groups[week]=input.value;
      if(win.matchMedia?.("(pointer: coarse)").matches)input.blur();
      return update();
    }
    // Do not programmatically reopen a freshly replaced native iOS picker.
    if (input.tagName==="SELECT" && e.type==="change" && win.matchMedia?.("(pointer: coarse)").matches)
      input.blur();
    applyQueryChange(data, q, key, input.value);
    profile ? drawProfile() : update();
  }
  root.addEventListener("input", change);
  root.addEventListener("change", change);
  function showTip(e) {
    const dot = e.target.closest?.(".sxPlot circle");
    if (dot) {
      const output = dot.closest(".sxPlot").querySelector("output");
      output.textContent = dot.dataset.note;
      for (const key of JSON.parse(dot.dataset.wars || "[]")) {
        const w = data.archive.lookup.get(key);
        if (!w) continue;
        const link = document.createElement("button");
        link.textContent = (w.opponent_name || date(w.started_at)) + " ↗";
        link.dataset.war = key;
        output.append(link);
      }
    }
  }
  root.addEventListener("pointerover", showTip);
  root.addEventListener("focusin", showTip);
  function removeInfo(tip){
    tip?.origin?.setAttribute("aria-expanded","false");
    tip?.remove();
  }
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.querySelector(".sxTip")) {
      e.preventDefault();
      removeInfo(root.querySelector(".sxTip"));
      return;
    }
    if (e.target.matches?.(".sx circle") && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  root.addEventListener("click", (e) => {
    const button = e.target.closest?.(".sx button,.sx [data-note]");
    if (!button || !data) return;
    const { key, val, action, go, tag, page, note } = button.dataset;
    const old = root.querySelector(".sxTip");
    removeInfo(old);
    if (note) {
      if (button.matches("circle")) return showTip(e);
      if (old?.origin === button) return;
      const tip = document.createElement("output");
      tip.className = "sxTip";
      tip.origin = button;
      button.setAttribute("aria-expanded","true");
      tip.textContent = note;
      const close = document.createElement("button");
      close.textContent = "✕";
      close.setAttribute("aria-label", "Hinweis schließen");
      close.onclick = () => {
        removeInfo(tip);
        button.focus();
      };
      tip.append(close);
      button.closest(".sxRecord,header,small,.sx").append(tip);
      tip.scrollIntoView?.({ block: "nearest" });
      return;
    }
    const ds = button.dataset;
    if(action==="rank-week"){
      if(button.getAttribute("aria-disabled")==="true")return;
      states.overview.week=ds.week;
      return update();
    }
    if(action==="leader"){
      const row=rankProjection().honor;
      if(row && row.player_tag===ds.player && String(row.summary.seasonId)===ds.week){
        const y=win.scrollY;
        navigate("ranked");
        openRanked(row,()=>{
          navigate("overview");
          win.scrollTo(0,y);
          (host("overview").querySelector('[data-action="leader"]') || host("overview").querySelector('[data-go="ranked"]'))?.focus({preventScroll:true});
        });
      }
      return;
    }
    if (ds.war) return detail("war", ds.war);
    if (ds.run) return detail("run", ds.run);
    if (action === "back") return goBack();
    if (tag)
      return open(
        tag,
        ds.entry || (["players", "form"].includes(section) && !profile ? section : "overview"),
      );
    if (go === "history") {
      states.history = { ...states.history, ...baseQuery(), mode: "curve" };
      navigate(go);
      return;
    }
    if (go) {
      if (go !== "ranked") states.players = { ...baseQuery(), type: go };
      navigate(go === "ranked" ? "ranked" : "players");
      return;
    }
    if (action === "close") return dialog.close();
    if (ds.currentProfile || ds.linkedPlayer) return;
    if (action === "ranked") {
      returnFocus = null;
      const row = profile.ranked || rankRows?.find((r) => cleanTag(r.player_tag) === profile.tag);
      dialog.close();
      profile = null;
      scroll = window.scrollY;
      navigate("ranked");
      if (row) openRanked(row);
      return;
    }
    const q = profile?.q || states[section];
    if (!q) return;
    if (key === "mode" && q.mode === val) return;
    if (key === "mode") {
      if (section === "compare") {
        states.compare = switchCompareMode(compareStates, states.compare, val);
        return update();
      }
      selectHistoryMode(q, val);
    }
    if (["view", "direction", "team", "side"].includes(key)) q[key] = val;
    if (action === "reverse") q.reverse = !q.reverse;
    if (ds.pick !== undefined) compareActions.pick(q, ds.pick);
    if (ds.select !== undefined) compareActions.select(q, ds.select);
    if (ds.cell) compareActions.cell(q, ds.cell);
    if (ds.curve) q.curve = q.curve === ds.curve ? "" : ds.curve;
    if (action === "swap") compareActions.swap(q);
    if (key === "match") compareActions.match(q, val);
    if (key === "type") q.cell = "";
    if (key === "tab") {
      profile.tab = val;
      if (val === "form") {
        if (!thresholds[q.period]) q.period = "30";
        if (q.type === "normal") q.type = "all";
        q.match = "";
      }
      dialog.scrollTop = 0;
    }
    if (key === "type") {
      q.type = val;
      if (val !== "cwl" && data.runs.some((r) => r.id === q.period)) q.period = "30";
    }
    if (action === "unmatch") q.match = "";
    if (action === "filter") q.filter = !q.filter;
    if (action === "clear")
      Object.assign(q, { membership: section === "form" ? "current" : "", th: "", match: "" });
    if (action === "asc") q.asc = !q.asc;
    if (action !== "filter" && !ds.curve) q.page = Number(page) || 1;
    const pagerIndex = page
      ? [...(profile ? dialog : host(section)).querySelectorAll("footer")].indexOf(button.closest("footer"))
      : -1;
    const pagerY = page ? button.getBoundingClientRect().top : null;

    profile ? drawProfile() : update();
    if (page) {
      const footer = (profile ? dialog : host(section)).querySelectorAll("footer")[pagerIndex];
      const next =
        [...(footer?.querySelectorAll("button:not(:disabled)") || [])].find(
          (el) => el.ariaLabel === button.ariaLabel,
        ) || footer?.querySelector("button:not(:disabled)");
      if (next) {
        const distance = next.getBoundingClientRect().top - pagerY;
        if (profile) dialog.scrollTop += distance;
        else if (Math.abs(distance) > 1) win.scrollBy(0, distance);
        next.focus({ preventScroll: true });
      }
    }
  });
  return {
    reset,
    open,
    // App shell: the Ranked block of this overview, built from the same rows with the same texts (no second calculation).
    overviewRanked(model){
      const ctx=context(),signature=JSON.stringify([ctx.clanId,ctx.memberTags,ctx.memberProfiles]);
      if(!data || source!==model.wars || identity!==signature){source=model.wars;identity=signature;data=createEvidence({...model,...ctx})}
      ranked(true);
      return {html:rankText(rankProjection()),pending:request?.done??null};
    },
    overviewRankedWeek(week){if(week==="current"||week==="previous")states.overview.week=week},
    overviewRankedHonor(){return rankProjection().honor||null},
    historicalRows(rows) {
      updateRankedProfile(rows);
      if(profile?.ranked)drawProfile();
    },
    refreshRanked() {
      rankTime = 0;
      request = null;
      return ranked();
    },
    openRankedProfile: (row) => open(cleanTag(row.player_tag), "ranked", row),
    render(next, model, run) {
      const ctx = context(),
        signature = JSON.stringify([ctx.clanId, ctx.memberTags, ctx.memberProfiles]);
      section = next;
      if (!root.classList.contains("active") && !profile) return;
      if (!data || source !== model.wars || identity !== signature || Date.now() - data.now > 300000) {
        source = model.wars;
        identity = signature;
        reports.clear();
        data = createEvidence({ ...model, ...ctx });
        for (const detail of [...stack.map((i) => i.profile), profile])
          if (detail?.kind === "war") {
            Object.assign(detail, { loading: true, failed: false });
            const pending=fetchDetail(detail);
            if(run)run.details.push(pending);
          }
        if (profile) drawProfile();
      }
      update();
    },
  };
}

// Shared presentation primitives for the comparison and archive modules.
export const statsUI = {
  esc,
  stars,
  size,
  kinds,
  paginate,
  kpi,
  bar,
  choose,
  tabs,
  periodPicker,
  pager,
  chart,
  hint,
  fmt,
  pct,
  date,
  miss,
};
