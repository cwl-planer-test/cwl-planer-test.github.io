import { summarizeCwlGroup } from "./cwl-group-core.mjs?v=1.74.0";
import { groupCwlRuns, cleanTag } from "./cwl-stats-core.mjs?v=1.74.0";
const outcomes = { win: "Sieg", loss: "Niederlage", draw: "Unentschieden" };
// End scores only. CWL group bonuses and individual attack totals are not scores.
export function scoreOutcome(size,ours,theirs,ownPct,enemyPct) {
  if (!Number.isInteger(size) || size<1 || size>50 ||
      ![ours,theirs].every(n=>Number.isInteger(n) && n>=0 && n<=size*3)) return null;
  const validPct=n=>Number.isFinite(n) && n>=0 && n<=100;
  if ([ownPct,enemyPct].some(n=>n!=null && !validPct(n))) return null;
  const stars=ours-theirs;
  if (stars) return stars>0 ? "win" : "loss";
  if (![ownPct,enemyPct].every(validPct)) return null;
  const delta=ownPct-enemyPct;
  return delta>0 ? "win" : delta<0 ? "loss" : "draw";
}

export function archiveModel(wars, groups = [], clanTag, conflicts = []) {
  const ambiguous=new Set(conflicts.map(c=>c.importKey));
  const byKey = new Map();
  for (const row of groups) {
    const g = summarizeCwlGroup(row.group_json);
    if (!g || row.clan_tag !== clanTag || (g.clanTag && g.clanTag !== clanTag)) continue;
    // A partial archive with only two recorded teams cannot prove a final rank.
    const matches = g.rounds.flatMap((r) => r.matches.filter((m) => m.available));
    const pairs = new Set(matches.map((m) => [m.clan.tag, m.opponent.tag].sort().join("/")));
    g.complete =
      g.complete &&
      [6, 8].includes(g.clans.length) &&
      pairs.size === (g.clans.length * g.warCount) / 2 &&
      pairs.size === matches.length &&
      matches.every((m) => m.clan.destructionPercentage != null && m.opponent.destructionPercentage != null);
    for (const round of g.rounds)
      for (const m of round.matches) {
        if (!m.available || !m.warTag || ![m.clan.tag, m.opponent.tag].includes(clanTag)) continue;
        const warKey="cwl:" + m.warTag;
        const prior=byKey.get(warKey);
        if (prior) {
          if (JSON.stringify(prior.match)!==JSON.stringify(m) || prior.day!==round.day)
            ambiguous.add(warKey);
          continue;
        }
        byKey.set(warKey, {
          day: round.day,
          match: m,
          home: m.clan.tag === clanTag,
          g,
          id: row.season + "-" + g.rounds.flatMap((r) => r.matches.map((m) => m.warTag)).join(","),
        });
      }
  }
  const all = wars
    .filter((w) => Number.isFinite(Date.parse(w.started_at)))
    .map((w) => {
      const candidate = byKey.get(w.war_key);
      const opponent = candidate?.home ? candidate.match.opponent : candidate?.match.clan;
      if(candidate && ((w.opponent_tag && opponent.tag!==w.opponent_tag) ||
         (w.team_size!=null && candidate.match.teamSize!==w.team_size))) ambiguous.add(w.war_key);
      const info=ambiguous.has(w.war_key) ? null : candidate;
      const key = w.rounds?.flat?.().find((t) => t && t !== "#0");
      const m = info?.match,
        own = info?.home ? m?.clan : m?.opponent,
        enemy = info?.home ? m?.opponent : m?.clan;
      const finished=w.finalized===true && (!w.war_state || w.war_state==="warEnded");
      const official=finished && Object.hasOwn(outcomes,w.result) ? w.result : null;
      const report=finished && w.source==="api" && w.report_version===1 && w.war_state==="warEnded"
        ? scoreOutcome(w.team_size,w.ours,w.theirs,w.own_pct,w.enemy_pct) : null;
      const group=finished && w.war_type==="cwl" && m?.state==="warEnded" &&
        (w.team_size==null || w.team_size===m.teamSize) && (!w.opponent_tag || enemy.tag===w.opponent_tag)
        ? scoreOutcome(m.teamSize,own.stars,enemy.stars,own.destructionPercentage,enemy.destructionPercentage) : null;
      const conflict=ambiguous.has(w.war_key) || new Set([official,report,group].filter(Boolean)).size>1;
      const result=conflict ? null : official || report || group;
      return {
        ...w,
        info,
        result,
        conflict,
        partialImport:w.source==="import" && w.missed_log_complete!==true,
        ours: w.ours ?? own?.stars,
        theirs: w.theirs ?? enemy?.stars,
        groupOwn: own,
        groupEnemy: enemy,
        league_run_id: info?.id || w.league_run_id || key,
      };
    })
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const lookup = new Map(all.map((w) => [w.war_key, w]));
  const runs = groupCwlRuns(all).map((run) => {
    const days = run.warKeys.map((k) => lookup.get(k)),
      group = days.find((w) => w.info)?.info.g;
    return { ...run, wars: days, group, own: group?.clans.find((c) => c.tag === clanTag) };
  });
  const months=new Map();
  for(const run of [...runs].reverse()){
    const n=(months.get(run.season)||0)+1;
    months.set(run.season,n);
    run.sequence=n;
  }
  for(const run of runs) if(months.get(run.season)===1) run.sequence=null;
  return { lookup, all, runs };
}
export async function readReport(sb, clan, w) {
  const { data, error } = await sb
    .from("cwl_stat_wars")
    .select("clan_id,war_key,updated_at,report")
    .eq("clan_id", clan)
    .eq("war_key", w.war_key)
    .maybeSingle();
  if (
    error ||
    !data ||
    data.clan_id !== clan ||
    data.war_key !== w.war_key ||
    data.updated_at !== w.updated_at
  )
    throw Error("snapshot");
  return data.report?.version === 1 ? data.report : null;
}
/**
 * Plain models of the archive views (Kriegsarchiv list, CWL season, war report). The old page draws them as HTML (archiveViews),
 * the app shell draws the SAME models natively. `ui` only needs the pure helpers fmt, date, pct, paginate and size.
 */
export function archiveModels(ui) {
  const { fmt, date, pct, paginate, size } = ui;
  const running = (w, r) =>
    w.finalized === false &&
    w.source === "api" &&
    (r?.state || w.war_state) === "inWar" &&
    Date.parse(r?.end || w.end_time) > Date.now();
  const result = (w, r) =>
    w.finalized !== true
      ? running(w, r)
        ? "Laufend"
        : "Abschluss offen"
      : (outcomes[w.result] || "Ergebnis nicht erfasst") +
        (w.conflict ? " · Quellen widersprechen sich" : w.partialImport ? " · Teilimport" : "");
  const versusText = (a, b) => (a ?? "–") + " : " + (b ?? "–") + " ★";
  const warRow = (w) => ({
    kind: "war",
    key: w.war_key,
    badge: String(w.badge || "").startsWith("https://api-assets.clashofclans.com/") ? w.badge : "",
    hasDay: !!(w.info || w.day),
    day: w.info?.day || w.day,
    opponent: w.opponent_name || w.opponent_tag || "Gegner offen",
    date: date(w.started_at),
    size: fmt(w.team_size),
    result: result(w),
    versus: versusText(w.ours, w.theirs),
  });
  const runLabel = (run) =>
    run.season + (run.sequence ? " · Durchgang " + run.sequence : "") +
    " · " + [run.firstAt, run.lastAt].map((t) => new Date(t).toLocaleDateString("de-AT",
      { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "2-digit" })).join(" – ") + " UTC";
  const groupLabel = (r) =>
    (r.group.complete ? "Platz " : "Zwischenstand ") + r.own.position + " · " + r.own.stars + " ★";
  const runRow = (run) => ({
    kind: "run",
    id: run.id,
    label: runLabel(run),
    days: run.days + " Kriegstage" + (run.inferred ? " · zeitlich gruppiert" : ""),
    trail: run.own ? groupLabel(run) : "Details ›",
  });
  /** Archive list ("Kriegsarchiv"): filters, the page of rows and the notes. q: {side, result, search, span, page}. */
  function historyList(data, q) {
    const cwl = q.side === "cwl", source = data.archive;
    const list = cwl
      ? source.runs
      : source.all.filter(
          (w) =>
            w.war_type === "normal" &&
            (!q.result || (w.finalized === true && w.result === q.result)) &&
            (!q.search || (w.opponent_name || "").toLowerCase().includes(q.search.toLowerCase())) &&
            (q.span === "all" || data.now - Date.parse(w.started_at) <= +q.span * 86400000),
        );
    const page = paginate(list, q.page, size());
    return {
      cwl,
      sides: [["normal", "Clankriege"], ["cwl", "CWL-Saisons"]],
      side: q.side,
      filters: cwl ? null : {
        search: q.search,
        result: { value: q.result, options: [["", "Alle Ergebnisse"], ...Object.entries(outcomes)] },
        span: { value: q.span, options: [["all", "Gesamtes Archiv"], ...[30, 90, 180, 365].map((n) => [n, n + " Tage"])] },
        note: "Lokales Archiv · nur bestätigte Ergebnisse im Filter",
      },
      page: { page: page.page, pages: page.pages, total: list.length },
      rows: page.rows.map((w) => (cwl ? runRow(w) : warRow(w))),
      empty: "Keine passenden Kriege.",
    };
  }
  /** One CWL season (run): its war days and the group table. */
  function seasonModel(run) {
    if (!run) return { missing: true, text: "Durchgang nicht mehr verfügbar." };
    return {
      label: runLabel(run),
      wars: run.wars.map(warRow),
      group: run.group
        ? { title: "Gruppe · " + (run.group.complete ? "Endstand" : "vorläufig"),
            clans: run.group.clans.map((c) => ({ position: c.position, name: c.name, stars: c.stars, wins: c.wins })) }
        : null,
      noGroup: "Keine eindeutige Gruppenzuordnung. Liga und Platz bleiben offen.",
    };
  }
  /** One war report (score table, lineup, war log). detail: {key, report, q:{view, team, direction, reverse, page}, loading, failed}. */
  function reportModel(data, detail) {
    const { key, report: r, q } = detail,
      w = data.archive.lookup.get(key);
    if (!w) return { missing: true, text: "Dieser Krieg ist nicht mehr verfügbar." };
    const fallback = (t) => ({ name: t?.name, destruction: t?.destructionPercentage, used: t?.attacks });
    const own = r?.own || fallback(w.groupOwn),
      enemy = r?.enemy || fallback(w.groupEnemy);
    const hits = data.logs.get(key) || [],
      members = new Map();
    for (const p of [...(own.lineup || []), ...(enemy.lineup || [])]) members.set(p.tag, p);
    const ours = hits.map((a) => ({
      attacker: a.attacker_tag,
      defender: a.defender_tag,
      stars: a.stars,
      destruction: a.destruction,
      order: r?.orders?.[a.attacker_tag]?.[a.attack_order - 1],
      own: true,
    }));
    for (const a of hits) {
      if (!members.has(a.attacker_tag))
        members.set(a.attacker_tag, { name: a.attacker_name, tag: a.attacker_tag, th: a.attacker_th });
      if (a.defender_tag && !members.has(a.defender_tag))
        members.set(a.defender_tag, { name: a.defender_name, tag: a.defender_tag, th: a.defender_th });
    }
    const theirs = r?.defenses || [],
      log = [...ours, ...theirs],
      tags = new Set([...ours.map((a) => a.attacker), ...(own.lineup || []).map((p) => p.tag)]);
    for (const entry of data.missedEvents.filter((e) => e.war_key === key)) {
      tags.add(entry.player_tag);
      if (!members.has(entry.player_tag))
        members.set(entry.player_tag, { name: entry.player_name, tag: entry.player_tag });
    }
    // A player is a link (opens the profile) only for tracked, authorized members.
    const player = (t) => {
      const p = members.get(t);
      return {
        tag: t,
        label: (p?.position ? "#" + p.position + " " : "") + (p?.name || t || "Unbekannt"),
        link: !!(tags.has(t) && data.authorized.has(cleanTag(t))),
      };
    };
    const gaps = [
      w.finalized && !w.result && !w.conflict && "Für den Ausgang fehlen eindeutige Endsterne oder bei Sternengleichstand die Zerstörungswerte.",
      !r && "Kein gespeicherter API-Bericht. Kartenpositionen und gegnerische Angriffe können fehlen.",
      r &&
        [own.stars, enemy.stars, own.destruction, enemy.destruction].some((v) => v == null) &&
        "Sterne oder Zerstörung fehlen.",
      r && !r.ownBalanced && "Eigene Angriffsbilanz offen.",
      r && !r.enemyLogComplete && "Gegnerlog nicht abschließend bestätigt.",
      log.some((a) => a.order == null) && "Ohne Reihenfolge am Ende.",
    ]
      .filter(Boolean)
      .join(" ");
    const out = {
      key,
      date: date(w.started_at),
      size: fmt(w.team_size),
      result: result(w, r),
      status: detail.loading ? "Bericht lädt …" : detail.failed ? "Stand nicht abrufbar. Statistik aktualisieren." : "",
      gaps: detail.loading || detail.failed ? "" : gaps,
      ownName: own.name || data.clanName || "Unser Clan",
      enemyName: enemy.name || w.opponent_name || "Gegner",
      versus: versusText(own.stars ?? w.ours, enemy.stars ?? w.theirs),
      views: [["score", "Statistik"], ["line", "Aufstellung"], ["log", "Kriegslog"]],
      view: q.view,
    };
    const line = (a, def = false) => ({ player: player(def ? a.attacker : a.defender), stars: fmt(a.stars), destruction: pct(a.destruction) });
    if (q.view === "score") {
      const used = (t) => fmt(t.used) + " / " + (r?.slots && w.team_size ? r.slots * w.team_size : "–");
      out.rows = [
        ["Zerstörung", pct(own.destruction), pct(enemy.destruction)],
        ["AG / möglich", used(own), used(enemy)],
        ["Im Log", ours.length || (own.used === 0 ? 0 : "–"), theirs.length || (enemy.used === 0 ? 0 : "–")],
        ...[3, 2, 1, 0].map((n) => [n + " ★", ...[ours, theirs].map((l) => (l.length ? l.filter((a) => a.stars === n).length : "–"))]),
      ];
      out.note = "Sternverteilung der dokumentierten Angriffe. Striche stehen für fehlende Belege.";
      return out;
    }
    if (q.view === "log") {
      log.sort((a, b) =>
        a.order == null
          ? b.order == null
            ? 0
            : 1
          : b.order == null
            ? -1
            : (a.order - b.order) * (q.reverse ? -1 : 1),
      );
      const page = paginate(log, q.page, size());
      out.reverse = { reversed: !!q.reverse, label: q.reverse ? "Neueste zuerst" : "Älteste zuerst" };
      out.page = { page: page.page, pages: page.pages, total: log.length };
      out.entries = page.rows.map((a) => ({ own: !!a.own, order: fmt(a.order), attacker: player(a.attacker), hit: line(a) }));
      out.empty = "Keine Angriffe belegt.";
      return out;
    }
    const home = q.team === "own",
      def = q.direction === "def",
      team = home ? own : enemy,
      complete = w.finalized === true && (home ? r?.ownBalanced : r?.enemyLogComplete);
    const lineup = team.lineup?.slice() || [...members.values()].filter((p) => tags.has(p.tag) === home);
    const page = paginate(lineup.sort((a, b) => a.position - b.position), q.page, size());
    out.teams = [["own", "Eigener Clan"], ["enemy", "Gegner"]];
    out.team = q.team;
    out.directions = [["off", "Angriffe"], ["def", "Verteidigung"]];
    out.direction = q.direction;
    out.page = { page: page.page, pages: page.pages, total: lineup.length };
    out.entries = page.rows.map((p) => {
      const list = log.filter((a) => p.tag === (def ? a.defender : a.attacker)),
        slots = r?.slots === (w.war_type === "cwl" ? 1 : 2) ? r.slots : null,
        missed = home ? data.missedEvents.find((e) => e.war_key === key && e.player_tag === p.tag)?.missed_count : null;
      return {
        player: player(p.tag),
        th: fmt(p.th),
        note:
          (list.length ? list.length + " belegt" : "Kein Eintrag") + " " +
          (def ? "" : missed ? " · " + fmt(missed) + " verpasst"
            : slots && list.length < slots && (complete || (running(w, r) && team.used === (home ? ours : theirs).length))
              ? " · " + (slots - list.length) + (running(w, r) ? " offen" : " verpasst") : ""),
        hits: list.map((a) => line(a, def)),
      };
    });
    out.empty = "Keine Aufstellung belegt.";
    return out;
  }
  return { running, warRow, runRow, runLabel, historyList, seasonModel, reportModel };
}

export function archiveViews(ui) {
  const { tabs, choose, esc, fmt, hint, pager, size } = ui;
  const models = archiveModels(ui);
  const { historyList, seasonModel, reportModel } = models;
  const warHtml = (w) =>
    `<button class="sxFocus" data-war="${esc(w.key)}">${w.badge ? `<img width="34" alt="" src="${esc(w.badge)}">` : ""}<span>${w.hasDay ? "Tag " + esc(w.day) + " · " : ""}${esc(w.opponent)}<small>${w.date} · ${w.size} vs. ${w.size}</small></span><b>${w.result}<small>${esc(w.versus)}</small></b></button>`;
  function history(data, q, timeline) {
    const nav = tabs("mode", [["curve", "Verlauf"], ["archive", "Kriegsarchiv"]], q.mode);
    if (q.mode === "curve")
      return (
        nav +
        `<div class="sxControls">${tabs("type", ui.kinds, q.type)}${ui.periodPicker(q, data, false)}</div>` +
        timeline(data, q) +
        `<button data-key="mode" data-val="archive">Kriege ansehen ↗</button>`
      );
    const m = historyList(data, q);
    return (
      nav +
      tabs("side", m.sides, m.side) +
      (m.cwl
        ? ""
        : `<div class="sxControls"><input type="search" data-field="search" aria-label="Gegner suchen" placeholder="Gegner suchen" value="${esc(m.filters.search)}">${choose("result", "Ergebnis", m.filters.result.value, m.filters.result.options)}${choose("span", "Archivzeitraum", m.filters.span.value, m.filters.span.options)}</div><small>${m.filters.note}</small>`) +
      pager(m.page, m.page.total) +
      (m.rows
        .map((r) =>
          r.kind === "run"
            ? `<button class="sxFocus" data-run="${esc(r.id)}"><span>${esc(r.label)}<small>${r.days}</small></span><b>${r.trail}</b></button>`
            : warHtml(r),
        )
        .join("") || `<p>${m.empty}</p>`) +
      pager(m.page, m.page.total)
    );
  }
  function season(run) {
    const m = seasonModel(run);
    if (m.missing) return m.text;
    return (
      `<h4>${esc(m.label)}</h4>${m.wars.map(warHtml).join("")}` +
      (m.group
        ? `<h4>${m.group.title}</h4>${m.group.clans.map((c) => `<div class="sxFocus"><span>${c.position}. ${esc(c.name)}</span><b>${c.stars} ★ · ${c.wins} Siege</b></div>`).join("")}`
        : `<p>${m.noGroup}</p>`)
    );
  }
  function report(data, detail) {
    const m = reportModel(data, detail);
    if (m.missing) return m.text;
    const player = (p) => (p.link ? `<button data-tag="${esc(p.tag)}">${esc(p.label)}</button>` : esc(p.label));
    const line = (h) => `<span>${player(h.player)} · ${h.stars} ★ · ${h.destruction}</span>`;
    const title =
      `<small>${m.date} · ${m.size} vs. ${m.size} · ${m.result} ${m.status || (m.gaps ? hint("Datenlage", m.gaps) : "")}</small><div class="sxScore"><b>${esc(m.ownName)}</b><strong>${esc(m.versus)}</strong><b>${esc(m.enemyName)}</b></div>` +
      tabs("view", m.views, m.view);
    if (m.view === "score")
      return (
        title +
        `<table><tbody>${m.rows.map(([name, a, b]) => `<tr><td>${a}</td><th>${name}</th><td>${b}</td></tr>`).join("")}</tbody></table><small>${m.note}</small>`
      );
    if (m.view === "log")
      return (
        title +
        `<button data-action="reverse">${m.reverse.label}</button>` +
        pager(m.page, m.page.total) +
        (m.entries.map((a) => `<div class="sxEvent"><small class="${a.own ? "sxGold" : "sxBlue"}">${a.own ? "Eigen" : "Gegner"} · Nr. ${a.order}</small>${player(a.attacker)} → ${line(a.hit)}</div>`).join("") || m.empty) +
        pager(m.page, m.page.total)
      );
    return (
      title +
      tabs("team", m.teams, m.team) +
      tabs("direction", m.directions, m.direction) +
      pager(m.page, m.page.total) +
      (m.entries
        .map((p) => `<div class="sxEvent">${player(p.player)} · RH ${p.th}<small>${p.note}</small>${p.hits.map(line).join("<br>")}</div>`)
        .join("") || m.empty) +
      pager(m.page, m.page.total)
    );
  }
  return { history, season, report };
}
