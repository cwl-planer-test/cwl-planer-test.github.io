import { cleanTag, computeStatsTimeline } from "./cwl-stats-core.mjs?v=1.74.0";
const day = 86400000;
export const metrics = [
  ["hitRate", "Hitrate"],
  ["averageStars", "Ø Sterne"],
  ["attacks", "Angriffe"],
];
const modes = { ranked: "Ranked", legend_modified: "Legende mit Modifikatoren", legend1: "Legende I" };
export function tournament(s) {
  const id = String(s.seasonId),
    t = /^\d{10}$/.test(id) ? +id * 1000 : /^\d{4}-\d\d-\d\d$/.test(id) ? Date.parse(id) : NaN;
  return (
    (modes[s.mode] || "Format offen") +
    " · " +
    (Number.isFinite(t)
      ? "ab " + new Date(t).toLocaleDateString("de-AT", { timeZone: "Europe/Vienna" })
      : "Zeitraum offen")
  );
}
// Shared by the cohort label and the leader comparison. Only this family
// has a documented ordinal mapping. Never extrapolate it to other tiers.
const legendTiers=new Map([[105000036,"Legenden-Liga I"],[105000035,"Legenden-Liga II"],[105000034,"Legenden-Liga III"]]);
export function league(s) {
  return (
    s.tierName
      ?.replace("Legend League", "Legenden-Liga")
      .replace("Electro League", "Elektro-Liga")
      .replace(" League", "-Liga") || legendTiers.get(s.tierId) || (s.tierId ? "Liga " + (s.tierId % 1000) : "Liga offen")
  );
}
export function cohorts(rows = [], data, includeRegistered=false) {
  const groups = new Map();
  for (const r of rows || []) {
    const s = r.summary,
      tag = cleanTag(r.player_tag);
    if (!s || !tag || !Object.hasOwn(modes, s.mode) || !s.seasonId || (!includeRegistered && !(s.attack?.count || s.defense?.count)))
      continue;
    const tier = s.tierId || s.tierName?.trim();
    const season = String(s.seasonId);
    const start = /^\d{10}$/.test(season) ? Number(season)*1000 :
      /^\d{4}-\d{2}-\d{2}$/.test(season) ? Date.parse(season) : NaN;
    const limits = [s.attack?.limit, s.defense?.limit];
    const comparable = !!tier && Number.isFinite(start) && limits.every(n=>Number.isSafeInteger(n) && n>0);
    const key = JSON.stringify([s.mode, season, tier, ...limits]);
    const limitsText = limits.map((n,i)=>(n ?? "?")+(i?" DEF":" AG")).join(" / ");
    if (!groups.has(key))
      groups.set(key, {
        key,
        season, start, tier:String(tier), league:league(s), rules:modes[s.mode]+" · "+limitsText, comparable,
        label: league(s)+" · "+tournament(s)+" · "+limitsText,
        players: [],
      });
    const g = groups.get(key);
    if (!g.players.some((p) => p.tag === tag))
      g.players.push({
        tag,
        name: s.name || tag,
        th: data.current.get(tag)?.townHall || s.townHallLevel,
        former: data.members.size > 0 && !data.members.has(tag),
        attacks: s.attack?.count || 0,
        row: r,
      });
  }
  return [...groups.values()].sort(
    (a, b) =>
      b.players.filter((p) => p.row.active).length - a.players.filter((p) => p.row.active).length ||
      b.players.length - a.players.length,
  );
}
// A missing limit does not establish common rules, even within one tier.
export function rankedSamples(players,side) {
  const values=players.map(p=>p.row.summary[side]).filter(Boolean);
  function weighted(field, sample) {
    let n=0, sum=0;
    for(const entry of values){
      const size=entry[sample], value=entry[field];
      if(!Number.isSafeInteger(size) || size<=0 || !Number.isFinite(value)
        || (entry.count!=null && size>entry.count)) continue;
      n+=size;
      sum+=size*value;
    }
    return {n,value:n ? sum/n : null};
  }
  const counts=values.map(x=>x.count).filter(n=>Number.isSafeInteger(n)&&n>=0);
  return {count:counts.length ? counts.reduce((a,b)=>a+b,0) : null,
    covered:counts.length, rate:weighted("tripleRate","tripleSamples"),
    stars:weighted("averageStars","starSamples"),
    destruction:weighted("averageDestruction","destructionSamples")};
}

// A verified zero-battle side has no samples by definition, not a data gap.
// Missing counts or samples below a positive recorded count are real gaps.
export function rankedSampleGap(samples,playerCount){
  return samples.covered!==playerCount ||
    (samples.count>0 && [samples.rate,samples.stars,samples.destruction].some(metric=>metric.n<samples.count));
}

export function trend(data, q, tag) {
  return data.memo("trend" + JSON.stringify([q.period, q.type, q.limit, q.match, q.unit, tag]), () => {
    const s = data.performance(q);
    const hits = s.rows.filter((p) => !tag || p.tag === tag).flatMap((p) => p.hits);
    const timeline = computeStatsTimeline(s.selected, hits, { granularity: q.unit || "day" }).rows;
    const keys = new Set(hits.map((h) => h.war_key));
    for (const row of timeline) {
      const start = Date.parse(row.key),
        d = new Date(start);
      const end =
        q.unit === "month"
          ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
          : start + (q.unit === "week" ? 7 : 1) * day;
      for (const t of ["normal", "cwl"])
        row[t].keys = s.selected
          .filter(
            (w) =>
              w.war_type === t &&
              keys.has(w.war_key) &&
              Date.parse(w.started_at) >= start &&
              Date.parse(w.started_at) < end,
          )
          .map((w) => w.war_key);
    }
    return timeline;
  });
}
export function relative(hits, now, days) {
  const start = now - days * day,
    step = (days / 30) * day;
  return [0, 1].map((offset) => {
    const bins = new Map();
    for (const a of hits) {
      const x = a.time + offset * days * day;
      if (x < start || x > now || (offset && x === now)) continue;
      const i = Math.min(29, Math.floor((x - start) / step));
      if (!bins.has(i)) bins.set(i, []);
      bins.get(i).push(a);
    }
    return [...bins]
      .sort(([a], [b]) => a - b)
      .map(([i, list]) => ({
        t: i * step + start,
        actual: i * step + start - offset * days * day,
        ...aggregate(list),
      }));
  });
}
export function aggregate(hits) {
  const n = hits.length,
    threes = hits.filter((a) => a.stars === 3).length,
    stars = hits.reduce((s, a) => s + a.stars, 0);
  return {
    n,
    attacks: n,
    threes,
    stars,
    hitRate: n ? (100 * threes) / n : null,
    averageStars: n ? stars / n : null,
  };
}
export const timelineUnits = [
  ["day", "Täglich"],
  ["week", "Wöchentlich"],
  ["month", "Monatlich"],
];
/** Series of the performance curve (CW / CWL) for the old chart and the app shell: one point per day/week/month, unknown periods stay gaps. */
export function timelineModel(data, q, tag) {
  const rows = trend(data, q, tag),
    step = { day: day, week: 7 * day, month: 31 * day }[q.unit];
  return {
    metrics,
    units: timelineUnits,
    metric: q.metric,
    unit: q.unit,
    step,
    series: ["normal", "cwl"]
      .filter((t) => q.type === "all" || q.type === t)
      .map((t) => ({
        label: t === "normal" ? "CW" : "CWL",
        step,
        values: rows
          .filter((r) => r[t].attacks)
          .map((r) => ({ t: Date.parse(r.key), y: r[t][q.metric], n: r[t].attacks, keys: r[t].keys })),
      })),
  };
}

/**
 * Plain model of "Vergleich" (duel, matrix, ranked duel, period comparison). The old page draws it as HTML (analysis().compare), the app shell draws
 * the SAME model natively. `ui` only needs the pure helpers fmt, stars, pct, date, miss, paginate and size. Like the old page it normalizes the query
 * (chosen players, league cascade) in place.
 */
export function compareModels(ui) {
  const { fmt, stars, pct, date, miss, paginate, size, kinds } = ui;
  const FORMATS = { fmt, pct, stars };
  const mirror = (label, a, b, max, format = fmt) => {
    const scale = max || Math.max(a || 0, b || 0, 1);
    return { label, a: format(a), b: format(b), aBar: a == null ? null : (a * 100) / scale, bBar: b == null ? null : (b * 100) / scale };
  };
  function pickerModel(q, players) {
    const options = players.filter(
      (p) =>
        p.tag !== q[q.pick === "a" ? "b" : "a"] &&
        (!q.th || p.th === +q.th) &&
        (p.name + " " + p.tag).toLowerCase().includes(q.search.trim().toLowerCase()),
    );
    const page = paginate(options, q.page, 5);
    return {
      search: q.search,
      th: { value: q.th, options: [["", "Alle RH"], ...[...new Set(players.map((p) => p.th).filter(Boolean))].sort((a, b) => b - a).map((h) => [h, "RH " + h])] },
      note: "Aktive Mitglieder ab 6 AG zuerst, danach nach Angriffen.",
      rows: page.rows.map((p) => ({ tag: p.tag, name: p.name, th: p.th, former: !!p.former, attacks: p.attacks })),
      empty: "Keine Treffer",
      page: { page: page.page, pages: page.pages, total: options.length },
    };
  }
  function periodModel(data, q, p) {
    const hits = (p ? [p] : data.performance({ period: "all", type: q.type }).rows).flatMap((p) =>
      p.hits.map((a) => ({ ...a, time: Date.parse(data.lookup.get(a.war_key).started_at) })),
    );
    const bins = relative(hits, data.now, +q.period);
    const [a, b] = bins.map((group) => {
      const n = group.reduce((s, g) => s + g.n, 0);
      return {
        attacks: n || null,
        hitRate: n ? (100 * group.reduce((s, g) => s + g.threes, 0)) / n : null,
        averageStars: n ? group.reduce((s, g) => s + g.stars, 0) / n : null,
      };
    });
    return {
      title: (p?.name || "Clan") + " · jeweils " + q.period + " Tage",
      rows: metrics.map(([k, label]) => {
        const f = k === "averageStars" ? stars : fmt,
          d = a[k] != null && b[k] != null ? Math.round((Number(a[k].toFixed(2)) - Number(b[k].toFixed(2))) * 100) / 100 : null;
        return {
          label,
          now: f(a[k]) + (k === "hitRate" && a[k] != null ? " %" : ""),
          before: f(b[k]) + (k === "hitRate" && b[k] != null ? " %" : ""),
          delta: (d > 0 ? "+" : "") + f(d) + (d != null ? (k === "hitRate" ? " PP" : "") : ""),
        };
      }),
      note: "PP = Prozentpunkte · Abschnitte zu " + q.period / 30 + " Tag(en)",
      metric: q.metric,
      metrics,
      series: bins.map((g, i) => ({
        start: data.now - q.period * day,
        label: i ? "Davor" : "Jetzt",
        step: (q.period / 30) * day,
        values: g.map((b) => ({ ...b, y: b[q.metric] })),
      })),
    };
  }
  function duelModel(data, q, rankRows) {
    const rank = q.mode === "rank",
      period = q.mode === "period",
      groups = rank ? cohorts(rankRows, data).filter((x) => x.comparable).sort((a, b) => b.start - a.start) : [],
      seasons = groups.filter((x) => x.season === (q.season || groups[0]?.season)),
      tiers = seasons.filter((x) => x.tier === (q.tier || seasons[0]?.tier)),
      g = tiers.find((x) => x.key === q.group) || tiers[0];
    const out = {};
    if (rank) {
      if (!g) return { message: "Kein Vergleich mit belegter Liga, Turnierbeginn und beiden Limits verfügbar." };
      q.season = g.season;
      q.tier = g.tier;
      q.group = g.key;
      const options = (list, k, fn) => [...new Map(list.map((x) => [x[k], fn(x)]))];
      out.league = {
        season: { value: g.season, options: options(groups, "season", (x) => date(x.start)) },
        tier: { value: g.tier, options: options(seasons, "tier", (x) => x.league) },
        group: { value: g.key, options: options(tiers, "key", (x) => x.rules) },
        note: "Nur gleiche Liga, gleiches Turnier und belegte Limits · " + g.players.length + " Spieler",
      };
    } else if (!period)
      out.match = { value: q.match, tabs: [["same", "Nur gleiches RH"], ["", "Alle Gegner"]] };
    const players = (rank ? g?.players || [] : data.performance(period ? { type: q.type, period: "all" } : q).rows.filter((p) => p.attacks))
      .slice()
      .sort((a, b) => Number(!b.former && b.attacks >= 6) - Number(!a.former && a.attacks >= 6) || b.attacks - a.attacks);
    if (period) {
      const p = players.find((p) => p.tag === q.a);
      out.period = { player: p ? { tag: p.tag, name: p.name } : null };
      if (q.pick) out.picker = pickerModel(q, players);
      else out.period.view = periodModel(data, q, p);
      return out;
    }
    const a = players.find((p) => p.tag === q.a) || players[0],
      b = players.find((p) => p.tag === q.b && p !== a) || players.find((p) => p !== a);
    if (!a || !b) return { ...out, message: "Noch keine zwei vergleichbaren Spieler in dieser Auswahl." };
    q.a = a.tag;
    q.b = b.tag;
    const head = (p) => ({ tag: p.tag, name: p.name, th: p.th, attacks: p.attacks, entry: rank ? "ranked" : "players", league: rank ? league(p.row.summary) : "" });
    out.versus = { a: head(a), b: head(b) };
    if (q.pick) { out.picker = pickerModel(q, players); return out; }
    if (Math.min(a.attacks, b.attacks) < 6) out.small = "Kleine Stichprobe unter sechs Angriffen.";
    if (rank) {
      const x = a.row.summary, y = b.row.summary;
      out.sections = ["attack", "defense"].map((k) => {
        const l = x[k] || {}, r = y[k] || {};
        return {
          title: k === "attack" ? "Offensive" : "Defensive · weniger erhalten ist besser",
          mirrors: [
            mirror(k === "attack" ? "AG" : "DEF", l.count, r.count),
            mirror(k === "attack" ? "Hitrate" : "Dreierquote", l.tripleRate == null ? null : l.tripleRate * 100, r.tripleRate == null ? null : r.tripleRate * 100, 100, pct),
            mirror("Ø Sterne", l.averageStars, r.averageStars, 3, stars),
            mirror("Ø Zerstörung", l.averageDestruction, r.averageDestruction, 100, pct),
          ],
          notes: [l, r]
            .map((side, i) =>
              ["tripleSamples", "starSamples", "destructionSamples"].some((key) => side[key] != null && side[key] !== side.count)
                ? (i ? b.name : a.name) + " · Belege für 3 ★ / Sterne / Zerstörung · " + fmt(side.tripleSamples) + " / " + fmt(side.starSamples) + " / " + fmt(side.destructionSamples)
                : "",
            )
            .filter(Boolean),
        };
      });
      out.foot = "Jeweils neuestes Turnier · gleicher Modus und Start, identische Limits soweit bekannt. Liga und Datenumfang können abweichen. Kampflog über den Namen öffnen.";
      return out;
    }
    const mirrors = [
      mirror("Hitrate", a.hitRate, b.hitRate, 100, pct),
      mirror("Ø Sterne", a.averageStars, b.averageStars, 3, stars),
      mirror("Ø Zerstörung", a.destruction, b.destruction, 100, pct),
      mirror("Dreier", a.threes, b.threes),
      mirror("Angriffe", a.attacks, b.attacks),
    ];
    for (const n of [2, 1, 0]) mirrors.push(mirror(n + " ★", ...[a, b].map((p) => p.hits.filter((h) => h.stars === n).length)));
    if (q.type === "all")
      for (const t of ["normal", "cwl"]) {
        const [x, y] = [a, b].map((p) => aggregate(p.hits.filter((h) => data.lookup.get(h.war_key).war_type === t)));
        mirrors.push(mirror((t === "normal" ? "CW" : "CWL") + " · " + x.n + "/" + y.n + " AG", x.hitRate, y.hitRate, 100, pct));
      }
    if (["30", "90", "180"].includes(q.period) && q.type !== "normal") {
      const [x, y] = [a, b].map((p) => data.ranking(q.period, q.type).find((f) => f.tag === p.tag && f.qualified));
      if (x && y) mirrors.push(mirror("Form", x.formIndex, y.formIndex, 100), mirror("Zuverlässig", x.reliability, y.reliability, 100, pct));
    }
    out.mirrors = mirrors;
    out.foot = "Verpasst über alle Gegner · " + miss(a) + " / " + miss(b) + ". Form nur bei bestätigter Basis gegen gleiches RH.";
    return out;
  }
  function matrixModel(data, q) {
    const hits = data.performance(q).rows.flatMap((p) => p.hits),
      valid = hits.filter((h) => h.attacker_th > 0 && h.defender_th > 0);
    const levels = (k) => [...new Set(valid.map((h) => h[k]))].sort((a, b) => b - a);
    const cols = levels("defender_th"),
      rate = q.metric === "hitRate",
      format = rate ? pct : stars;
    const out = {
      metric: q.metric,
      metrics: metrics.slice(0, 2),
      intro: "Wie erfolgreich sind Angriffe gegen niedrigere, gleiche oder höhere Rathäuser?",
      groups: [],
      empty: "Keine belegten RH-Paare.",
    };
    for (const [i, label] of ["Niedriger", "Gleich", "Höher"].entries()) {
      const rows = [];
      for (const [type, name] of kinds.slice(1).filter(([t]) => q.type === "all" || q.type === t)) {
        const s = aggregate(valid.filter((a) => Math.sign(a.defender_th - a.attacker_th) === i - 1 && data.lookup.get(a.war_key).war_type === type));
        rows.push({ name, bar: (s[q.metric] * 100) / (rate ? 100 : 3), text: format(s[q.metric]) + " · " + s.n + " AG" });
      }
      out.groups.push({ label, rows });
    }
    if (!valid.length) return out;
    out.table = {
      note: "Mehr Farbe = höherer Wert · Rahmen = gleiches RH · unter 6 AG blass und wenig belastbar · " + (hits.length - valid.length) + " ohne RH-Paar",
      cols,
      rows: levels("attacker_th").map((r) => ({
        th: r,
        cells: cols.map((c) => {
          const s = aggregate(valid.filter((h) => h.attacker_th === r && h.defender_th === c));
          return {
            same: r === c,
            n: s.n,
            key: r + "-" + c,
            heat: s.n < 6 ? 4 : Math.round(10 + (45 * s[q.metric]) / (rate ? 100 : 3)),
            pressed: q.cell === r + "-" + c,
            value: s.n ? format(s[q.metric]) : "",
          };
        }),
      })),
    };
    if (q.cell) {
      const list = valid.filter((h) => h.attacker_th + "-" + h.defender_th === q.cell),
        page = paginate(list, q.page, size());
      out.cell = {
        title: "RH " + q.cell.replace("-", " gegen RH "),
        page: { page: page.page, pages: page.pages, total: list.length },
        rows: page.rows.map((a) => ({
          tag: a.attacker_tag,
          name: data.current.get(cleanTag(a.attacker_tag))?.name || a.attacker_name || a.attacker_tag,
          warKey: a.war_key,
          label: date(data.lookup.get(a.war_key).started_at) + " · " + a.stars + " ★ ↗",
        })),
      };
    }
    return out;
  }
  function compareModel(data, q, rankRows) {
    const out = {
      mode: q.mode,
      modes: [["duel", "Spielerduell"], ["matrix", "Angriffe nach Rathaus"], ["rank", "Ranked-Duell"], ["period", "Zeitraumvergleich"]],
      controls: q.mode === "rank" ? null : { periodForm: q.mode === "period" },
    };
    if (q.mode === "matrix") out.matrix = matrixModel(data, q);
    else out.duel = duelModel(data, q, rankRows);
    return out;
  }
  return { compareModel, pickerModel, matrixModel, duelModel, periodModel };
}

export function analysis(ui) {
  const {
    esc,
    fmt,
    stars,
    pct,
    bar,
    choose,
    tabs,
    kinds,
    periodPicker,
    paginate,
    pager,
    chart,
    miss,
    date,
    size,
  } = ui;
  const metric = (q) => choose("metric", "Kennzahl", q.metric, metrics);
  function timeline(data, q, tag) {
    const m = timelineModel(data, q, tag);
    return (
      `<div class="sxControls">${metric(q)}${choose("unit", "Gruppierung", q.unit, m.units)}</div>` +
      chart(m.series, q.metric) +
      "<small>Zeitraumbeginn in UTC · gestrichelt über Messlücken. Punkte zeigen die Stichprobe.</small>"
    );
  }
  const models = compareModels(ui);
  const mirror = (m) =>
    `<div class="sxMirror"><b>${m.a}</b>${bar(m.aBar)}<span>${m.label}</span>${bar(m.bBar)}<b>${m.b}</b></div>`;
  function picker(m) {
    return `<div class="sxTile"><div class="sxControls"><input data-field="search" type="search" placeholder="Name oder Tag" aria-label="Name oder Tag" value="${esc(m.search)}">${choose("th", "Rathaus", m.th.value, m.th.options)}<button data-pick="">Schließen</button></div><small>${m.note}</small>${m.rows.map((p) => `<button class="sxFocus" data-select="${esc(p.tag)}"><span>${esc(p.name)} · RH ${esc(p.th || "–")}${p.former ? " · ehem." : ""}<small>${esc(p.tag)}</small></span>${p.attacks} AG</button>`).join("") || m.empty}${pager(m.page, m.page.total)}</div>`;
  }
  function periodHtml(m) {
    return (
      `<h4>${esc(m.title)}</h4><table><thead><tr><th>Messwert</th><th>Jetzt</th><th>Davor</th><th>Δ</th></tr></thead><tbody>${m.rows.map((r) => `<tr><td>${r.label}</td><td>${r.now}</td><td>${r.before}</td><td>${r.delta}</td></tr>`).join("")}</tbody></table><small>${m.note}</small>${metric(m)}` +
      chart(m.series, m.metric, true)
    );
  }
  function matrixHtml(m) {
    let out = choose("metric", "Messwert", m.metric, m.metrics) + "<p>" + m.intro + "</p>";
    for (const g of m.groups) {
      out += "<h4>" + g.label + "</h4>";
      for (const r of g.rows) out += `<div class="sxMatch"><b>${r.name}</b>${bar(r.bar)}<span>${r.text}</span></div>`;
    }
    if (!m.table) return out + "<p>" + m.empty + "</p>";
    out += `<h4>Angreifer ↓ · Gegner →</h4><small>${m.table.note}</small><div class="sxScroll"><table><thead><tr><th>RH</th>${m.table.cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${m.table.rows
      .map(
        (r) =>
          `<tr><th>${r.th}</th>${r.cells.map((c) => `<td class="${c.same ? "sxSame" : ""}">${c.n ? `<button style="--heat:${c.heat}%" data-cell="${c.key}" aria-pressed="${c.pressed}">${c.value}<small>${c.n} AG</small></button>` : "–"}</td>`).join("")}</tr>`,
      )
      .join("")}</tbody></table></div>`;
    if (m.cell) {
      out +=
        `<h4>${esc(m.cell.title)}</h4>` +
        pager(m.cell.page, m.cell.page.total) +
        m.cell.rows.map((a) => `<div class="sxFocus"><button data-tag="${esc(a.tag)}">${esc(a.name)}</button><button data-war="${esc(a.warKey)}">${a.label}</button></div>`).join("") +
        pager(m.cell.page, m.cell.page.total);
    }
    return out;
  }
  function duelHtml(m) {
    let top = "";
    if (m.league) {
      top =
        '<div class="sxControls sxLeague">' +
        choose("season", "Turnierbeginn", m.league.season.value, m.league.season.options) +
        choose("tier", "Liga", m.league.tier.value, m.league.tier.options) +
        choose("group", "Regeln und Limits", m.league.group.value, m.league.group.options) +
        "</div><small>" + m.league.note + "</small>";
    } else if (m.match) top = tabs("match", m.match.tabs, m.match.value);
    if (m.message && !m.versus) return top + "<p>" + m.message + "</p>";
    if (m.period) {
      return (
        `<div class="sxControls"><button data-pick="a">Spieler wählen</button><button data-select="">Clan</button>${m.period.player ? `<button data-tag="${esc(m.period.player.tag)}">${esc(m.period.player.name)} ↗</button>` : ""}</div>` +
        (m.picker ? picker(m.picker) : periodHtml(m.period.view))
      );
    }
    const head = (p, k) =>
      `<div><button data-pick="${k}">Auswählen</button><button class="sxTile" data-tag="${esc(p.tag)}" data-entry="${p.entry}"><b>${esc(p.name)} ↗</b><small>RH ${esc(p.th || "–")} · ${p.attacks} AG${p.league ? " · " + esc(p.league) : ""}</small></button></div>`;
    top += `<div class="sxVersus">${head(m.versus.a, "a")}<button data-action="swap" aria-label="Spieler tauschen">⇄</button>${head(m.versus.b, "b")}</div>`;
    if (m.picker) return top + picker(m.picker);
    if (m.small) top += "<small>" + m.small + "</small>";
    if (m.sections)
      return (
        top +
        m.sections.map((sec) => `<h4>${sec.title}</h4>` + sec.mirrors.map(mirror).join("") + sec.notes.map((n) => `<small>${esc(n)}</small>`).join("")).join("") +
        "<small>" + m.foot + "</small>"
      );
    return top + m.mirrors.map(mirror).join("") + `<small>${m.foot}</small>`;
  }
  function compare(data, q, rankRows) {
    const m = models.compareModel(data, q, rankRows);
    return (
      tabs("mode", m.modes, m.mode) +
      (m.controls ? `<div class="sxControls">${tabs("type", kinds, q.type)}${periodPicker(q, data, m.controls.periodForm)}</div>` : "") +
      (m.matrix ? matrixHtml(m.matrix) : duelHtml(m.duel))
    );
  }
  return { compare, timeline, rankedSamples };
}

export function weekStart(id){
  return /^\d{10}$/.test(id)?Number(id)*1000:/^\d{4}-\d\d-\d\d$/.test(id)?Date.parse(id):NaN;
}

// Only choose an API key advertised by this clan. Never probe earlier weeks.
export function priorSeason(current,seasons,now=Date.now()){
  if(!Array.isArray(seasons))return null;
  const cutoff=current?.start ?? now;
  return seasons.filter(id=>typeof id==="string" && weekStart(id)+7*day<=cutoff)
    .sort((a,b)=>weekStart(b)-weekStart(a))[0] || null;
}

export function completedRanked(rows,data,season,now=Date.now()){
  const start=weekStart(season),end=start+7*day;
  if(!Number.isFinite(end) || end>now)return null;
  const candidates=[];
  for(const row of rows||[]){
    const s=row.summary,tag=cleanTag(row.player_tag),observed=Date.parse(row.observed_at);
    if(data.members.has(tag) && row.active===false && s?.seasonId===season &&
       s.phase==="finished" && observed>=end && observed<=now)
      candidates.push({row,tag,observed});
  }
  return rankedWeek(candidates,data,start);
}

// The RPC identifies a player's active group for the current membership visit.
// A calendar boundary can expire evidence, never establish participation.
export function currentRanked(rows, data, now=Date.now()) {
  const members=data.members, candidates=[];
  for(const row of rows||[]){
    const s=row.summary, tag=cleanTag(row.player_tag);
    if(!members.has(tag) || row.active!==true || !s?.groupTag || s.phase!=="active" ||
       (row.state && row.state!=="ok"))continue;
    const id=String(s.seasonId);
    const start=weekStart(id);
    const observed=Date.parse(row.observed_at);
    if(start<=observed && observed<=now && now<start+7*day)candidates.push({row,tag,start,observed});
  }
  if(!candidates.length)return null;
  const start=Math.max(...candidates.map(x=>x.start));
  return rankedWeek(candidates.filter(x=>x.start===start),data,start);
}

function rankedWeek(candidates,data,start){
  const byTag=new Map(), conflicts=new Set();
  for(const item of candidates){
    const prev=byTag.get(item.tag);
    if(prev && prev.row.summary.groupTag!==item.row.summary.groupTag)conflicts.add(item.tag);
    if(!prev || item.observed>prev.observed)byTag.set(item.tag,item);
  }
  for(const tag of conflicts)byTag.delete(tag);
  const active=[...byTag.values()].map(x=>x.row);
  if(!active.length)return null;
  const tiers=new Map();
  for(const {summary:s} of active){
    const id=s.tierId||s.tierName?.trim();
    if(!id)continue;
    if(!tiers.has(id))tiers.set(id,{name:league(s),rows:[]});
    tiers.get(id).rows.push(s);
  }
  const distribution=[...tiers.values()].sort((a,b)=>b.rows.length-a.rows.length);
  const profiles=cohorts(active,data,true);
  const groups=profiles.filter(g=>g.comparable && g.players.length>1 &&
    g.players.every(({row:{summary:s}})=>[s.attack,s.defense].every(side=>
      side.count==null || (Number.isSafeInteger(side.count) && side.count>=0 && side.count<=side.limit))));
  const highest=highestTier(tiers,active.length);
  const topGroup=highest && groups.find(g=>g.players.length===highest.rows.length &&
    g.players.every(p=>highest.rows.includes(p.row.summary)));
  const leaders=bestResults(topGroup);
  const leader=leaders.length===1?leaders[0]:null;
  return {start,observed:Math.max(...Array.from(byTag.values(),x=>x.observed)),
    attackUnknown:active.filter(r=>!Number.isSafeInteger(r.summary.attack?.count)).length,
    total:active.length,attacking:active.filter(r=>r.summary.attack?.count>0).length,
    distribution,groups,profiles,leader,leaders,highest:highest?.name,highestRows:highest?.rows};
}

function highestTier(tiers,count){
  // collector-ranked-snapshot.tierMode defines the regular family, not the
  // ordering within it. A known Legend tier outranks that entire family.
  const ids=[...tiers.keys()];
  const covered=[...tiers.values()].reduce((n,t)=>n+t.rows.length,0)===count;
  const known=ids.every(id=>legendTiers.has(id) || (Number.isInteger(id) &&
    id>=105000001 && id<=105000033 && tiers.get(id).rows.every(s=>s.mode==="ranked")));
  const topId=[...legendTiers.keys()].find(id=>tiers.has(id));
  return covered && (ids.length===1 || known) ? tiers.get(ids.length===1?ids[0]:topId) : null;
}

function hasSamples(group){
  return ["attack","defense"].some(side=>{
    const {rate,stars,destruction}=rankedSamples(group.players,side);
    return rate.n || stars.n || destruction.n;
  });
}

// Render-only projection. Keep the existing comparable groups for duels,
// highlights and results. Cohort keys also separate unknown and known limits.
export function overviewPerformance(week){
  if(!week)return [];
  const groups=week.profiles;
  const counts=new Map();
  for(const tier of week.distribution){
    const summary=tier.rows[0];
    counts.set(String(summary.tierId || summary.tierName?.trim()),tier.rows.length);
  }
  return groups.filter(group=>counts.has(group.tier) && hasSamples(group))
    .sort((a,b)=>(counts.get(b.tier)||0)-(counts.get(a.tier)||0) || b.players.length-a.players.length);
}

export function completedHonor(rows,data,season,now=Date.now()){
  const week=completedRanked(rows,data,season,now);
  const scope=(rows||[]).filter(r=>r.summary?.seasonId===season && data.members.has(cleanTag(r.player_tag)));
  const tags=new Set(scope.map(r=>cleanTag(r.player_tag)));
  if(!week || week.total!==tags.size || scope.some(r=>r.active!==false || r.summary.phase!=="finished"
    || Date.parse(r.observed_at)<week.start+7*day || !(Date.parse(r.observed_at)<=now)))return {pending:true};
  if(week.leader)return {row:week.leader};
  const highest=week.highestRows;
  if(highest?.length===1){
    const profile=week.profiles.find(g=>g.players.some(p=>p.row.summary===highest[0]));
    const row=profile?.players.find(p=>p.row.summary===highest[0])?.row;
    const s=row?.summary;
    if(profile?.comparable && Number.isSafeInteger(s.placement) && s.placement>0
      && Number.isFinite(s.totalTrophies) && s.attack?.count>0
      && [s.attack,s.defense].every(side=>Number.isSafeInteger(side.count) && side.count>=0 && side.count<=side.limit))
      return {row};
  }
  if(highest?.some(s=>!Number.isFinite(s.totalTrophies)))return {pending:true};
  return {};
}

export function bestResults(group){
  const players=group?.players;
  if(!players?.some(p=>p.attacks>0) ||
     !players.every(p=>Number.isFinite(p.row.summary.totalTrophies)))return [];
  const best=Math.max(...players.map(p=>p.row.summary.totalTrophies));
  return players.filter(p=>p.row.summary.totalTrophies===best).map(p=>p.row);
}
