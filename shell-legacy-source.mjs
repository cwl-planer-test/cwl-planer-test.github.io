// GENERIERT aus planner-ui/legacy-source.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Data source backed by the existing app (read side). The existing app stays the only place that computes, saves and
// syncs; the shell reads its profile through window.CWLLegacy / window.CWLCloud and never writes here (writes are
// added action by action, each with a parity test, see docs/APP_SHELL_PARITY_MATRIX.md section 9).
import { seasonState, emptyWorkspace, freshStats, viewDefaults, dataDefaults } from "./shell-workspace.mjs?v=1.76.0";
import { createUnavailableRosterSource, createUnavailableRefreshSource } from "./shell-roster-source.mjs?v=1.76.0";

const clone = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

/** Role of the signed-in user in the active cloud clan; without a cloud workspace the local profile is a guest draft. */
export function roleOf(cloud) {
  if (!cloud?.active) return "guest";
  if (cloud.isOwner?.()) return "owner";
  if (cloud.isViewer?.()) return "viewer";
  return "editor";
}

/** The plan as the existing app shows it (see CWLLegacy.getPlan). Never recomputed in the shell. */
export function planFromLegacy(plan) {
  if (!plan || !Array.isArray(plan.dayPlans)) return { status: "error", message: "Der Plan wird gerade berechnet.", days: [], counts: {}, playedCounts: {}, notices: [] };
  if (plan.ok === false) {
    const first = plan.conflicts?.[0];
    // The existing page keeps showing its day cards (empty lineups, per-day notices) next to the notice, so playing, resetting and copying stay possible: errorDays carries them.
    return { status: "error", message: (typeof first === "string" ? first : first?.message) || "Der Plan konnte nicht berechnet werden.", days: [], errorDays: clone(plan.dayPlans), counts: {}, playedCounts: {}, notices: [] };
  }
  return { status: "ok", days: clone(plan.dayPlans), counts: clone(plan.counts) || {}, playedCounts: clone(plan.playedCounts) || {}, notices: clone(plan.notices) || [] };
}

/**
 * Clan-scoped data of the existing app's active profile as ONE unit (view state like filters stays in the shell).
 * `profile` is the existing profile object (members, archivedMembers, config{slots,days}, locks[{locked,lineup,snapshots}]).
 * Pure: no DOM, no network, no mutation of its input.
 */
/** Rows of the existing Einsätze view (CWLLegacy.getSummary). Missing numbers stay null, never 0. */
export function summaryFromLegacy(rows) {
  if (!Array.isArray(rows)) return null;
  const n = v => (Number.isFinite(v) ? v : null);
  return rows.filter(r => r && typeof r === "object" && r.id != null).map(r => ({ id: String(r.id), name: String(r.name || ""), current: r.current === true, participating: r.participating === true, fixed: r.fixed === true,
    count: n(r.count), played: n(r.played), open: n(r.open), unknown: n(r.unknown) || 0, missed: n(r.missed) || 0, fromAttacks: r.fromAttacks === true }));
}

/**
 * Full read model of the Einsätze view (CWLLegacy.getSummaryDetail): filters, sort, banner, rows with chips; the old view renders from the same
 * functions. Every number the app does not know stays null (never 0); texts come from the app unchanged.
 */
export function summaryDetailFromLegacy(v) {
  if (!v || typeof v !== "object" || !Array.isArray(v.rows)) return null;
  const n = x => (Number.isFinite(x) ? x : null), t = x => (x == null ? "" : String(x));
  const chip = c => ({ day: n(c?.day), played: c?.played === true, status: t(c?.status), resultLabel: t(c?.resultLabel), title: t(c?.title) });
  return {
    cloud: v.cloud === true, total: n(v.total) ?? v.rows.length, compactFilters: v.compactFilters === true, days: n(v.days), offseason: v.offseason === true,
    banner: v.banner && typeof v.banner.text === "string" ? { text: v.banner.text, suggestion: v.banner.suggestion ? { day: n(v.banner.suggestion.day), summary: t(v.banner.suggestion.summary), body: t(v.banner.suggestion.body) } : null } : null,
    legend: t(v.legend), rotation: { badge: t(v.rotation?.badge) || "–", kind: ["ok", "warn", "err"].includes(v.rotation?.kind) ? v.rotation.kind : "ok", text: t(v.rotation?.text) },
    rows: v.rows.filter(r => r && r.id != null).map(r => ({
      id: String(r.id), name: t(r.name), townHall: n(r.townHall), fixed: r.fixed === true, rotationLabel: t(r.rotationLabel), active: r.active === true, available: n(r.available), deviation: t(r.deviation),
      played: n(r.played), open: n(r.open), count: n(r.count), unknown: n(r.unknown) || 0, missed: n(r.missed) || 0, unclear: r.unclear === true,
      current: r.current && typeof r.current === "object" ? { executed: n(r.current.executed) ?? 0, hitRate: n(r.current.hitRate), threes: n(r.current.threes), averageStars: n(r.current.averageStars) } : null,
      target: r.target && typeof r.target === "object" ? { exact: n(r.target.exact), status: t(r.target.status), source: t(r.target.source) } : null,
      goal: r.goal && typeof r.goal === "object" ? { status: t(r.goal.status), label: t(r.goal.label), tone: t(r.goal.tone), unknown: r.goal.unknown === true, stars: n(r.goal.stars), attackCount: n(r.goal.attackCount), futureAttacks: n(r.goal.futureAttacks) } : null,
      reserve: r.reserve === true, chips: Array.isArray(r.chips) ? r.chips.map(chip) : [] })),
  };
}

/** Account page read model of the existing app (CWLCloud.account.getModel). Unknown stays unknown; absent module = not available. */
export function accountFromLegacy(v) {
  if (!v || typeof v !== "object") return { available: false, signedIn: false, clans: [], access: { ready: false, members: [], invites: [], blocks: [] }, audit: null };
  const t = x => (x == null ? null : String(x)), arr = x => (Array.isArray(x) ? x : []);
  return { available: true, signedIn: v.signedIn === true, email: t(v.email), userId: t(v.userId), recovery: v.recovery === true, forgot: v.forgot === true, invitePending: v.invitePending === true,
    clanId: t(v.clanId), role: ["owner", "editor", "viewer"].includes(v.role) ? v.role : null, hasClan: v.hasClan === true, busy: v.busy === true, alias: String(v.alias || ""), sync: String(v.sync || ""), presence: String(v.presence || ""),
    clans: arr(v.clans).filter(c => c && c.id).map(c => ({ id: String(c.id), name: String(c.name || ""), tag: t(c.tag), role: ["owner", "editor", "viewer"].includes(c.role) ? c.role : null })),
    access: { ready: v.access?.ready === true,
      members: arr(v.access?.members).filter(m => m && m.userId).map(m => ({ userId: String(m.userId), role: String(m.role || ""), name: t(m.name), you: m.you === true, canRemove: m.canRemove === true, canChangeRole: m.canChangeRole === true })),
      invites: arr(v.access?.invites).filter(i => i && i.id).map(i => ({ id: String(i.id), role: String(i.role || ""), label: t(i.label), reusable: i.reusable === true, useCount: Number.isFinite(i.useCount) ? i.useCount : 0, expiresAt: t(i.expiresAt), mine: i.mine === true, canManage: i.canManage === true })),
      blocks: arr(v.access?.blocks).filter(b => b && b.userId).map(b => ({ userId: String(b.userId), name: t(b.name), permanent: b.permanent === true, canUndo: b.canUndo === true })) },
    notice: String(v.notice || ""), resetSent: v.resetSent === true,
    invite: v.invite && typeof v.invite === "object" ? { open: v.invite.open === true, title: String(v.invite.title || ""), intro: String(v.invite.intro || ""), role: String(v.invite.role || ""), error: String(v.invite.error || ""), errorIsError: v.invite.errorIsError === true,
      ready: v.invite.ready === true, signedIn: v.invite.signedIn === true, name: String(v.invite.name || ""), mode: v.invite.mode === "signup" ? "signup" : "login", busy: v.invite.busy === true } : null,
    canInvite: v.canInvite === true, lastInvite: v.lastInvite ? { reusable: v.lastInvite.reusable === true } : null,
    audit: v.audit && typeof v.audit === "object" ? { empty: v.audit.empty === true, unavailable: v.audit.unavailable === true, planning: arr(v.audit.planning).map(auditEntry), other: arr(v.audit.other).map(auditEntry) } : null };
}
const auditEntry = e => ({ key: e?.key == null ? null : String(e.key), who: String(e?.who || ""), preview: String(e?.preview || ""), lines: Array.isArray(e?.lines) ? e.lines.map(String) : [] });

/** Cloud save badge and the open Vize draft of the existing app. Absent = null (the shell then shows nothing, never "saved"). */
export function reviewFromLegacy(r) {
  if (!r || typeof r !== "object") return null;
  return { isEditor: r.isEditor === true, planReleased: r.planReleased === true, hasDraft: r.hasDraft === true, planningOk: r.planningOk !== false,
    changes: Array.isArray(r.changes) ? r.changes.map(String) : [], pending: Number.isInteger(r.pending) ? r.pending : 0,
    isOwner: r.isOwner === true, paused: r.paused === true,
    suggestions: Array.isArray(r.suggestions) ? r.suggestions.filter(x => x && typeof x.id === "string").map(x => ({ id: x.id, status: String(x.status || ""), author: x.author ? String(x.author) : null, submittedAt: x.submittedAt || null, changes: Array.isArray(x.changes) ? x.changes.map(String) : [] })) : [] };
}
export function saveStatusFromLegacy(v) {
  if (!v || typeof v !== "object" || !String(v.text || "").trim()) return null;
  return { text: String(v.text), error: v.error === true, conflict: v.conflict === true, offline: v.offline === true };
}

/** Local browser storage trouble of the existing app (null = fine). Only the safe actions are offered. */
export function storageIssueFromLegacy(v) {
  if (!v || typeof v !== "object" || !String(v.kind || "")) return null;
  const allowed = ["export", "retry", "accept", "import"];
  return { kind: String(v.kind), message: String(v.message || ""), actions: Array.isArray(v.actions) ? v.actions.filter(a => allowed.includes(a)) : [] };
}

/** One line per archived plan (no player data); details stay in the existing app. */
export function archivesFromLegacy(list) {
  return (Array.isArray(list) ? list : []).filter(a => a && typeof a === "object").map(a => ({
    id: String(a.id), label: String(a.label || "CWL"), slots: Number.isInteger(a.slots) ? a.slots : null, days: Number.isInteger(a.days) ? a.days : null,
    playedCount: Number.isInteger(a.playedCount) ? a.playedCount : null, complete: a.complete === true, sourceSeason: a.sourceSeason || null, createdAt: Number.isFinite(a.createdAt) ? a.createdAt : null }));
}

/** Plan page tools as the existing app computes them (CWLLegacy.getPlanTools): buttons, labels and the performance lines per player. Unknown stays unknown. */
export function planToolsFromLegacy(v) {
  if (!v || typeof v !== "object") return null;
  const t = x => (x == null ? "" : String(x));
  const performance = {};
  for (const [id, p] of Object.entries(v.performance && typeof v.performance === "object" ? v.performance : {})) {
    if (!p || typeof p !== "object") continue;
    performance[id] = { local: p.local === true, metric: p.metric == null ? null : t(p.metric), lines: (Array.isArray(p.lines) ? p.lines : []).filter(l => l && typeof l === "object").map(l => ({ cls: t(l.cls), label: t(l.label), title: t(l.title), ...(["good", "medium", "low"].includes(l.tone) ? { tone: l.tone } : {}), ...(Number.isFinite(l.value) ? { value: Math.max(0, Math.min(100, l.value)) } : {}),
      ...(l.gap && typeof l.gap === "object" ? { gap: { text: t(l.gap.text), reason: t(l.gap.reason), hitrate: Number.isFinite(l.gap.hitrate?.rate) && l.gap.hitrate.attacks > 0 ? { rate: l.gap.hitrate.rate, attacks: l.gap.hitrate.attacks } : null } } : {}) })) };
  }
  return { status: t(v.status), planning: v.planning?.text ? { stale: v.planning.state === "stale", text: t(v.planning.text) } : null, manage: { visible: v.manage?.visible === true, label: t(v.manage?.label) }, apiLinked: v.apiLinked === true,
    metric: { enabled: v.metric?.enabled === true, value: ["cw", "cwl", "hitrate", "current-cwl"].includes(v.metric?.value) ? v.metric.value : "combined" },
    dayView: v.dayView === "all" ? "all" : "single", liveRefresh: v.liveRefresh === true, performance };
}

/** "Auswahl erklärt" of one day (CWLLegacy.getWhy). */
export function whyFromLegacy(v) {
  if (!v || typeof v !== "object") return null;
  const t = x => (x == null ? "" : String(x));
  return { day: Number(v.day), title: t(v.title), locked: v.locked === true, explanation: t(v.explanation),
    rows: (Array.isArray(v.rows) ? v.rows : []).map(r => ({ id: t(r.id), name: t(r.name), role: t(r.role), before: Number(r.before) || 0, soon: Number(r.soon) || 0, townHall: Number.isInteger(r.townHall) ? r.townHall : null, weight: t(r.weight), selected: r.selected === true })),
    whatIf: { available: v.whatIf?.available === true, people: (Array.isArray(v.whatIf?.people) ? v.whatIf.people : []).map(p => ({ id: t(p.id), name: t(p.name), inLineup: p.inLineup === true })) } };
}

/** Live CWL workspace as the existing app's cwl-live module describes it (CWLCloud.live.model): one entry per war day. Unknown stays unknown (null / empty text). */
export function liveDayFromLegacy(d) {
  const t = x => (x == null ? "" : String(x)), num = x => (Number.isFinite(x) ? x : null);
  if (!d || typeof d !== "object") return { available: false, day: null, text: "" };
  if (d.available !== true) return { available: false, day: num(d.day), text: t(d.text) };
  const side = s => ({ label: t(s?.label), name: t(s?.name), badge: s?.badge ? t(s.badge) : null, badgeAlt: t(s?.badgeAlt) });
  const row = r => r?.kind === "attack"
    ? { kind: "attack", attacked: r.attacked === true, stars: num(r.stars), starIcons: t(r.starIcons), starsLabel: t(r.starsLabel), percent: t(r.percent), player: { rh: t(r.player?.rh), name: t(r.player?.name) },
        target: r.target ? { rh: t(r.target.rh), name: t(r.target.name) } : null, pendingText: t(r.pendingText) }
    : { kind: "roster", rh: t(r?.rh), name: t(r?.name), tag: t(r?.tag) };
  const team = x => ({ title: t(x?.title), summary: t(x?.summary), rows: (Array.isArray(x?.rows) ? x.rows : []).map(row), empty: x?.empty ? t(x.empty) : null });
  const rv = d.review && typeof d.review === "object" ? d.review : null;
  const w = d.workspace && typeof d.workspace === "object" ? d.workspace : null;
  return {
    available: true, day: num(d.day), state: t(d.state), warTag: d.warTag ? t(d.warTag) : null, title: t(d.title), stateLabel: t(d.stateLabel), stateOk: d.stateOk === true,
    scoreboard: { aria: t(d.scoreboard?.aria), own: side(d.scoreboard?.own), enemy: side(d.scoreboard?.enemy), ownScore: t(d.scoreboard?.ownScore), enemyScore: t(d.scoreboard?.enemyScore), caption: t(d.scoreboard?.caption),
      destruction: d.scoreboard?.destruction ? { own: t(d.scoreboard.destruction.own), enemy: t(d.scoreboard.destruction.enemy) } : null },
    enemyHalls: (Array.isArray(d.enemyHalls) ? d.enemyHalls : []).map(x => ({ label: t(x?.label), count: num(x?.count) ?? 0 })),
    review: rv ? { kind: t(rv.kind), text: t(rv.text), heading: t(rv.heading), out: (rv.out || []).map(t), in: (rv.in || []).map(t), stamp: t(rv.stamp), completed: rv.completed ? { text: t(rv.completed.text) } : null, copyLabel: rv.copyLabel ? t(rv.copyLabel) : null } : null,
    clash: d.clash && typeof d.clash === "object" ? { visible: (d.clash.visible || []).map(v => ({ kind: v.kind === "exit" ? "exit" : "present", tag: t(v.tag), name: t(v.name), rh: t(v.rh), label: t(v.label), aria: t(v.aria) })), enter: (d.clash.enter || []).map(t), enterLabel: t(d.clash.enterLabel),
      swap: { heading: t(d.clash.swap?.heading), hint: t(d.clash.swap?.hint), cards: (d.clash.swap?.cards || []).map(x => ({ tag: t(x.tag), name: t(x.name), rh: t(x.rh), label: t(x.label) })) } } : null,
    statusLine: t(d.statusLine), teams: { own: team(d.teams?.own), enemy: team(d.teams?.enemy) },
    workspace: w ? { phase: t(w.phase), defaultView: t(w.defaultView), tabs: (w.tabs || []).map(x => ({ key: t(x.key), label: t(x.label) })), counts: Array.isArray(w.counts) ? w.counts.map(x => ({ label: t(x.label), value: t(x.value) })) : null,
      notes: w.notes && typeof w.notes === "object" ? Object.fromEntries(Object.entries(w.notes).map(([k, x]) => [k, t(x)])) : {}, emptyOpen: t(w.emptyOpen), pendingCount: num(w.pendingCount) ?? 0 } : null,
  };
}
/** Overview of the running CWL (notices, missed-attack review with owner decisions, jump buttons) as cwl-live describes it. */
export function liveOverviewFromLegacy(o) {
  if (!o || typeof o !== "object") return null;
  const t = x => (x == null ? "" : String(x)), num = x => (Number.isFinite(x) ? x : null);
  const a = o.attention && typeof o.attention === "object" ? o.attention : null;
  const r = o.review && typeof o.review === "object" ? o.review : null;
  return {
    title: t(o.title), status: t(o.status),
    attention: a ? { kind: ["open", "confirmed", "stale"].includes(a.kind) ? a.kind : "stale", acknowledged: a.acknowledged === true, key: a.key ? t(a.key) : null, headline: t(a.headline), names: a.names ? t(a.names) : null, note: t(a.note),
      action: a.action ? { kind: a.action.kind === "reset" ? "reset" : "ack", label: t(a.action.label) } : null } : null,
    review: r ? { key: t(r.key), open: r.open === true, day: num(r.day), dayChoices: Array.isArray(r.dayChoices) ? r.dayChoices.map(c => ({ day: num(c.day), pressed: c.pressed === true })) : null, summary: t(r.summary), intro: t(r.intro), empty: t(r.empty),
      rows: (Array.isArray(r.rows) ? r.rows : []).map(x => ({ tag: t(x.tag), name: t(x.name), message: t(x.message), protectedDays: x.protectedDays ? t(x.protectedDays) : null, constraints: x.constraints ? t(x.constraints) : null, decision: x.decision ? t(x.decision) : null,
        history: x.history ? { summary: t(x.history.summary), items: (x.history.items || []).map(t) } : null, actions: (x.actions || []).map(b => ({ action: t(b.action), label: t(b.label) })), apply: (x.apply || []).map(b => ({ day: num(b.day), label: t(b.label) })) })) } : null,
    jumps: (Array.isArray(o.jumps) ? o.jumps : []).map(j => ({ phase: t(j.phase), label: t(j.label), day: num(j.day), visible: j.visible === true })),
  };
}
/** Season/recap view models of cwl-season-view.mjs (group table or opponents, rounds, players). Unknown values stay as text, never numbers. */
function seasonViewsFromLegacy(v) {
  const t = x => (x == null ? "" : String(x)), side = s => ({ badge: t(s?.badge), name: t(s?.name) });
  const arr = a => (Array.isArray(a) ? a : []);
  const g = v?.group, r = v?.rounds, p = v?.players;
  const group = g?.kind === "table" ? { kind: "table", title: t(g.title), summary: t(g.summary), explainTitle: t(g.explainTitle), explainText: t(g.explainText), headers: arr(g.headers).map(t),
      rows: arr(g.rows).map(x => ({ position: t(x.position), tag: t(x.tag), own: x.own === true, badge: t(x.badge), name: t(x.name), wins: t(x.wins), stars: t(x.stars), bonusStars: Number.isInteger(x.bonusStars) ? x.bonusStars : 0, destruction: t(x.destruction) })) }
    : { kind: "opponents", title: t(g?.title), summary: t(g?.summary), explainTitle: t(g?.explainTitle), explainText: t(g?.explainText), empty: t(g?.empty), opponents: arr(g?.opponents).map(x => ({ badge: t(x.badge), name: t(x.name), label: t(x.label) })) };
  const rounds = r?.kind === "group" ? { kind: "group", intro: t(r.intro), rounds: arr(r.rounds).map(x => ({ heading: t(x.heading), known: t(x.known), empty: t(x.empty),
      matches: arr(x.matches).map(m => (m.available === true ? { available: true, own: m.own === true, clan: side(m.clan), score: t(m.score), state: t(m.state), opponent: side(m.opponent) } : { available: false, text: t(m.text) })) })) }
    : { kind: "own", rounds: arr(r?.rounds).map(x => (x.available === true ? { available: true, heading: t(x.heading), state: t(x.state), stateLabel: t(x.stateLabel), own: side(x.own), score: t(x.score), opponent: side(x.opponent), teamSize: t(x.teamSize), attacks: t(x.attacks) } : { available: false, heading: t(x.heading), text: t(x.text) })) };
  const players = p?.kind === "table" ? { kind: "table", intro: t(p.intro), explainTitle: t(p.explainTitle), explainText: t(p.explainText), headers: arr(p.headers).map(t), rows: arr(p.rows).map(x => ({ name: t(x.name), rh: t(x.rh), days: t(x.days), attacks: t(x.attacks), stars: t(x.stars), average: t(x.average) })) } : { kind: "empty", text: t(p?.text) };
  return { group, rounds, players };
}
/** Post-CWL recap (Plan page) or CWL pause as the existing cwl-live module describes it. */
function recapFromLegacy(r) {
  if (!r || typeof r !== "object") return null;
  const t = x => (x == null ? "" : String(x));
  if (r.kind === "between") return { kind: "between", scope: t(r.scope), summary: t(r.summary), title: t(r.title), text: t(r.text) };
  if (r.kind !== "postseason") return null;
  const c = r.recap && typeof r.recap === "object" ? r.recap : null;
  return { kind: "postseason", scope: t(r.scope), season: t(r.season), warMode: r.warMode === "battle" ? "battle" : "preparation", battleOngoing: r.battleOngoing === true, summary: t(r.summary), transition: t(r.transition),
    recap: c ? { kicker: t(c.kicker), title: t(c.title), status: t(c.status), complete: c.complete === true, hint: t(c.hint), tabs: (Array.isArray(c.tabs) ? c.tabs : []).map(x => ({ id: t(x.id), label: t(x.label) })), views: seasonViewsFromLegacy(c.views) } : null };
}
/** Season page (Plan → CWL aktuell): caption, hint for the Plan shortcut and the three views. */
export function seasonPageFromLegacy(v) {
  const none = { state: "offline", connected: false, caption: "", message: "", shortcut: false, hint: "", tabs: [], views: null, fresh: false };
  if (!v || typeof v !== "object") return none;
  const t = x => (x == null ? "" : String(x)), state = ["offline", "empty", "ready"].includes(v.state) ? v.state : "offline";
  return { state, connected: v.connected === true, caption: t(v.caption), message: t(v.message), shortcut: v.shortcut === true, hint: t(v.hint), fresh: v.fresh === true, season: t(v.season),
    tabs: (Array.isArray(v.tabs) ? v.tabs : []).map(x => ({ id: t(x.id), label: t(x.label) })), views: state === "ready" ? seasonViewsFromLegacy(v.views) : null };
}
/** Current normal clan war (Plan page card) as cwl-current-war.mjs describes it. Unknown values stay "–"/text; badge URLs are https only. */
export function currentWarFromLegacy(m) {
  if (!m || typeof m !== "object" || !["preparation", "inWar", "warEnded"].includes(m.state)) return null;
  const t = x => (x == null ? "" : String(x)), arr = a => (Array.isArray(a) ? a : []);
  const badge = u => (typeof u === "string" && /^https:\/\//i.test(u) ? u : null);
  const kpi = k => ({ name: t(k?.name), value: t(k?.value), description: t(k?.description) });
  const star = n => (Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0);
  const attack = a => ({ stars: star(a?.stars), text: t(a?.text) });
  const side = x => ({ name: t(x?.name), badgeUrl: badge(x?.badgeUrl) });
  const hl = m.highlights;
  return { key: t(m.key), state: m.state, placement: m.placement === "top" ? "top" : "bottom", title: t(m.title), status: t(m.status), fetched: t(m.fetched),
    head: { clan: side(m.head?.clan), opponent: side(m.head?.opponent), clanStars: t(m.head?.clanStars), opponentStars: t(m.head?.opponentStars), scoreLabel: t(m.head?.scoreLabel) },
    kpis: arr(m.kpis).map(kpi),
    highlights: hl && typeof hl === "object" ? { kpis: arr(hl.kpis).map(kpi), topLabel: t(hl.topLabel), top: hl.top ? attack(hl.top) : null, topEmpty: t(hl.topEmpty) } : null,
    events: m.events && typeof m.events === "object" ? { summary: t(m.events.summary), items: arr(m.events.items).map(e => ({ side: t(e?.side), order: Number.isInteger(e?.order) ? e.order : null, attack: attack(e?.attack) })) } : null,
    teams: arr(m.teams).map(x => ({ key: t(x?.key), summary: t(x?.summary), empty: t(x?.empty), entries: arr(x?.entries).map(e => ({ position: Number.isInteger(e?.position) ? e.position : null, name: t(e?.name), townHall: t(e?.townHall), count: t(e?.count), note: t(e?.note),
      attacks: arr(e?.attacks).map(a => ({ label: t(a?.label), stars: a?.stars === null || a?.stars === undefined ? null : star(a.stars), percent: a?.percent == null ? null : t(a.percent), target: t(a?.target) })) })) })),
    info: { summary: t(m.info?.summary), text: t(m.info?.text) } };
}
/** Ranked tab (cwl-ranked-view.mjs): leaderboard with filters and the tournament detail of one player. Unknown values arrive as "–" text, never as numbers. */
export function rankedFromLegacy(m) {
  const none = { active: false, loaded: false, selected: false, list: null, detail: null, search: "", backLabel: "" };
  if (!m || typeof m !== "object") return none;
  const t = x => (x == null ? "" : String(x)), arr = a => (Array.isArray(a) ? a : []);
  const tabs = a => arr(a).map(x => ({ id: t(x?.id), label: t(x?.label), pressed: x?.pressed === true }));
  const opts = a => arr(a).map(x => ({ value: t(x?.value), label: t(x?.label), selected: x?.selected === true }));
  const facts = a => arr(a).map(x => ({ label: t(x?.label), text: t(x?.text), samples: t(x?.samples) }));
  const fight = f => (f?.kind === "credit" ? { kind: "credit", trophies: t(f.trophies), text: t(f.text) }
    : { kind: "fight", tone: ["triple", "received"].includes(f?.tone) ? f.tone : "", title: t(f?.title), subtitle: t(f?.subtitle), stars: t(f?.stars), starsLabel: t(f?.starsLabel), destruction: t(f?.destruction), trophies: t(f?.trophies) });
  const body = b => {
    if (b?.kind === "history") return { kind: "history", rows: arr(b.rows).map(r => ({ seasonId: t(r?.seasonId), groupTag: t(r?.groupTag), current: r?.current === true, title: t(r?.title), sub: t(r?.sub), total: t(r?.total), subRight: t(r?.subRight) })) };
    if (b?.kind === "log") return { kind: "log", sideTabs: tabs(b.sideTabs), layoutTabs: tabs(b.layoutTabs), columns: Array.isArray(b.columns) ? b.columns.map(c => ({ side: t(c?.side), title: t(c?.title), count: t(c?.count), shown: c?.shown === true, layout: c?.layout === "list" ? "list" : "tiles", note: t(c?.note), items: arr(c?.items).map(fight) })) : null };
    return { kind: "overview", note: t(b?.note), sides: arr(b?.sides).map(x => ({ side: t(x?.side), title: t(x?.title), facts: facts(x?.facts) })) };
  };
  const l = m.list && typeof m.list === "object" ? m.list : null, d = m.detail && typeof m.detail === "object" ? m.detail : null;
  return { active: m.active === true, loaded: m.loaded === true, selected: m.selected === true, search: t(m.search), backLabel: t(m.backLabel),
    list: l ? { mode: t(l.mode), sync: t(l.sync), modes: tabs(l.modes), seasons: opts(l.seasons), tiers: opts(l.tiers), townHalls: opts(l.townHalls), sorts: opts(l.sorts), status: t(l.status),
      rows: arr(l.rows).map(r => ({ key: t(r?.key), position: Number.isInteger(r?.position) ? r.position : 0, name: t(r?.name), context: t(r?.context), stats: arr(r?.stats).map(x => ({ label: t(x?.label), value: t(x?.value) })) })) } : null,
    detail: d ? { name: t(d.name), context: t(d.context), headline: arr(d.headline).map(x => ({ label: t(x?.label), value: t(x?.value) })), tabs: tabs(d.tabs), status: t(d.status), body: body(d.body) } : null };
}
/** Archive of past CWLs (cwl-group-archive.mjs model): seasons with four panes each. Unknown stays text/"–", never a number. */
function archiveEvidenceFromLegacy(e) {
  const t = x => (x == null ? "" : String(x)), arr = a => (Array.isArray(a) ? a : []);
  if (!e || typeof e !== "object") return null;
  return { title: t(e.title), summary: t(e.summary), notes: t(e.notes), empty: t(e.empty), tableLabel: t(e.tableLabel), headers: arr(e.headers).map(t),
    rows: arr(e.rows).map(r => ({ name: t(r.name), tag: t(r.tag), role: t(r.role), target: t(r.target), planned: t(r.planned), actual: t(r.actual), attacks: t(r.attacks), stars: t(r.stars), bonus: t(r.bonus) })),
    dayView: e.dayView ? { key: t(e.dayView.key), summary: t(e.dayView.summary), note: t(e.dayView.note), tableLabel: t(e.dayView.tableLabel), headers: arr(e.dayView.headers).map(t), rows: arr(e.dayView.rows).map(r => ({ name: t(r.name), tag: t(r.tag), cells: arr(r.cells).map(t) })) } : null };
}
function archiveLineupFromLegacy(l) {
  const t = x => (x == null ? "" : String(x));
  return l ? { key: t(l.key), heading: t(l.heading), status: t(l.status), rows: (Array.isArray(l.rows) ? l.rows : []).map(r => ({ name: t(r.name), meta: t(r.meta) })) } : null;
}
function archivePaneFromLegacy(p) {
  const t = x => (x == null ? "" : String(x)), arr = a => (Array.isArray(a) ? a : []);
  if (!p || typeof p !== "object") return { kind: "empty", text: "" };
  if (p.kind === "rounds" || p.kind === "players") { const v = seasonViewsFromLegacy(p.kind === "rounds" ? { rounds: p.view } : { players: p.view }); return { kind: p.kind, view: p.kind === "rounds" ? v.rounds : v.players }; }
  if (p.kind === "group") return { kind: "group", provisional: t(p.provisional),
    table: { headers: arr(p.table?.headers).map(t), rows: arr(p.table?.rows).map(r => ({ position: t(r.position), own: r.own === true, badge: t(r.badge), name: t(r.name), wins: t(r.wins), stars: t(r.stars), destruction: t(r.destruction) })) },
    matches: { key: t(p.matches?.key), summary: t(p.matches?.summary), rounds: arr(p.matches?.rounds).map(r => ({ key: t(r.key), heading: t(r.heading), empty: t(r.empty), note: t(r.note), lineup: archiveLineupFromLegacy(r.lineup),
      matches: arr(r.matches).map(m => (m.available === true ? { available: true, own: m.own === true, clan: { badge: t(m.clan?.badge), name: t(m.clan?.name) }, score: t(m.score), state: t(m.state), opponent: { badge: t(m.opponent?.badge), name: t(m.opponent?.name) } } : { available: false, text: t(m.text) })) })) } };
  if (p.kind === "plans") return { kind: "plans", plans: arr(p.plans).map(x => ({ id: t(x.id), key: t(x.key), open: x.open === true, summary: t(x.summary), description: t(x.description), deleteLabel: t(x.deleteLabel), evidence: archiveEvidenceFromLegacy(x.evidence),
    rosters: x.rosters ? { key: t(x.rosters.key), summary: t(x.rosters.summary), days: arr(x.rosters.days).map(d => ({ key: t(d.key), heading: t(d.heading), players: arr(d.players).map(t) })) } : null })) };
  if (p.kind === "evidence") return { kind: "evidence", evidence: archiveEvidenceFromLegacy(p.evidence) };
  return { kind: "empty", text: t(p.text) };
}
export function archiveFromLegacy(v) {
  const t = x => (x == null ? "" : String(x));
  const none = { available: false, state: "empty", connected: false, busy: false, loadError: false, refreshVisible: false, loadingText: "", emptyText: "", errorText: "", tabs: [], entries: [] };
  if (!v || typeof v !== "object") return none;
  return { available: true, state: ["loading", "empty", "list"].includes(v.state) ? v.state : "empty", connected: v.connected === true, busy: v.busy === true, loadError: v.loadError === true, refreshVisible: v.refreshVisible === true,
    loadingText: t(v.loadingText), emptyText: t(v.emptyText), errorText: t(v.errorText), tabs: (Array.isArray(v.tabs) ? v.tabs : []).map(x => ({ id: t(x.id), label: t(x.label) })),
    entries: (Array.isArray(v.entries) ? v.entries : []).map(e => ({ id: t(e.id), label: t(e.label), meta: t(e.meta), statusLabel: t(e.statusLabel), intro: t(e.intro),
      panes: Object.fromEntries(Object.entries(e.panes && typeof e.panes === "object" ? e.panes : {}).map(([k, p]) => [k, archivePaneFromLegacy(p)])) })) };
}
export function liveFromLegacy(v) {
  const none = { mode: "off", fetching: false, offlineReason: "", season: "", fresh: false, active: false, days: {}, overview: null, recap: null };
  if (!v || typeof v !== "object") return none;
  const days = {};
  for (const [k, d] of Object.entries(v.days && typeof v.days === "object" ? v.days : {})) { const n = Number(k); if (Number.isInteger(n) && n >= 1) days[n] = liveDayFromLegacy(d); }
  return { mode: ["postseason", "between", "empty", "live"].includes(v.mode) ? v.mode : "off", fetching: v.fetching === true, offlineReason: v.offlineReason ? String(v.offlineReason) : "",
    season: v.season ? String(v.season) : "", fresh: v.fresh === true, active: v.active === true, days, overview: liveOverviewFromLegacy(v.overview), recap: recapFromLegacy(v.recap) };
}

/** Notifications (bell + dialog) as the existing app's model gives them (CWLCloud.notifications). Authorized, ID-only read markers stay in the existing module. */
export function notificationsFromLegacy(v) {
  const none = { available: false, unreadCount: 0, filter: "all", entries: [], note: "", empty: "", markAllEnabled: false };
  if (!v || typeof v !== "object" || v.available !== true) return none;
  const t = x => (x == null ? "" : String(x));
  return { available: true, unreadCount: Number.isInteger(v.unreadCount) ? v.unreadCount : 0, filter: v.filter === "action" ? "action" : "all", note: t(v.note), empty: t(v.empty), markAllEnabled: v.markAllEnabled === true,
    entries: (Array.isArray(v.entries) ? v.entries : []).map(e => ({ key: t(e.key), who: t(e.who), at: t(e.at), action: e.action === true, unread: e.unread === true, lines: (Array.isArray(e.lines) ? e.lines : []).map(t) })) };
}

/** Order, sort choices, row metrics and tool access of the Kader list as the existing app computes them (CWLLegacy.getMembersView). Unknown stays unknown. */
export function memberViewFromLegacy(v) {
  if (!v || typeof v !== "object" || !Array.isArray(v.order)) return null;
  const t = x => (x == null ? "" : String(x)), opts = a => (Array.isArray(a) ? a : []).filter(o => o && o.value != null).map(o => ({ value: String(o.value), label: t(o.label) }));
  const perf = {};
  for (const [id, p] of Object.entries(v.perf && typeof v.perf === "object" ? v.perf : {})) {
    if (!p || typeof p !== "object") continue;
    perf[id] = p.local === true ? { local: true, label: t(p.label) }
      : { local: false, title: t(p.title), tone: ["good", "medium", "low", "unknown"].includes(p.tone) ? p.tone : "unknown", score: t(p.score), unitText: t(p.unitText), qualityNote: t(p.qualityNote), basis: t(p.basis), source: t(p.source), basisDetail: t(p.basisDetail) };
  }
  return { cloud: v.cloud === true, viewer: v.viewer === true, restricted: v.restricted === true, strengthManual: v.strengthManual === true, sort: t(v.sort), sortOptions: opts(v.sortOptions),
    metric: v.metric == null ? null : t(v.metric), metricOptions: opts(v.metricOptions), coverage: t(v.coverage),
    bulk: { rotation: opts(v.bulk?.rotation), townHall: (Array.isArray(v.bulk?.townHall) ? v.bulk.townHall : []).filter(Number.isInteger), strength: opts(v.bulk?.strength) },
    order: v.order.map(String), perf };
}

export function workspaceFromLegacy({ profile, cloud, plan, summary, review, saveStatus, storageIssue, memberView, planTools, loading = false } = {}) {
  if (!profile || typeof profile !== "object") return emptyWorkspace();
  const role = roleOf(cloud), slots = profile.config?.slots;
  const locks = Array.isArray(profile.locks) ? profile.locks : [];
  const lockedLineups = {}, lockedSnapshots = {};
  locks.forEach((lock, i) => {
    if (lock?.locked === true && Array.isArray(lock.lineup) && lock.lineup.length) {
      lockedLineups[i + 1] = [...lock.lineup];
      lockedSnapshots[i + 1] = clone(lock.snapshots || {});
    }
  });
  const tag = cloud?.active ? (cloud.getActiveClanTag?.() || "—") : "—";
  return {
    // A cloud clan is named as in the clan list: restored and mirrored clans carry the original name inside their plan.
    clan: { tag, name: String((cloud?.active && cloud.getActiveClanName?.()) || profile.name || "Clan") }, role,
    // Which list this is (Cloud clan or local profile): a selection or open dialog of one list never carries over to another.
    scope: cloud?.active ? "c:" + String(cloud.getActiveClanId?.() || "") : "l:" + String(profile.id || profile.name || ""),
    members: clone(profile.members) || [], archivedMembers: clone(profile.archivedMembers) || [],
    // The existing plan always runs with the configured slot count; it counts as the size in use (source: config).
    cwl: seasonState(Number.isInteger(slots) && slots > 0 ? { size: slots, confirmed: true } : null),
    days: Number.isInteger(profile.config?.days) && profile.config.days >= 1 && profile.config.days <= 7 ? profile.config.days : 7,
    planSource: "app", plan: planFromLegacy(plan), loading: Boolean(loading), archives: archivesFromLegacy(profile.archives), summary: summaryFromLegacy(summary), review: reviewFromLegacy(review), saveStatus: saveStatusFromLegacy(saveStatus), storageIssue: storageIssueFromLegacy(storageIssue), memberView: memberViewFromLegacy(memberView), planTools: planToolsFromLegacy(planTools),
    lockedLineups, lockedSnapshots,
    planLocked: Boolean(cloud?.active && cloud.isPlanLocked?.()),
    localProfile: !cloud?.active,
  };
}

/** Data status entries from the existing modules. A time is never invented: a kind without a known fetch is left out. */
export function syncFromLegacy(cloud, stats) {
  if (!cloud?.active) return [];
  const times = cloud.getFetchTimes?.() || {}, model = stats?.getModel?.(), health = model?.collectorHealth, out = [];
  const entry = (id, label, lastSuccessAt, lastError, source) => out.push({ id, label, lastSuccessAt: lastSuccessAt || null, lastError: lastError || null, expectedIntervalMs: null, source });
  if (times.rosterAt) entry("roster", "Mitgliederliste", times.rosterAt, null, "Abgleich mit Clash in diesem Browser");
  if (times.live) entry("cwl", "CWL bei Clash", times.live.at, times.live.error, "Abruf in diesem Browser");
  if (health?.last_success_at || health?.last_error) entry("wars", "Kriegsdaten", health.last_success_at, health.last_error ? "Der letzte automatische Abgleich ist fehlgeschlagen." : null, "Automatische Erfassung des Clans");
  return out;
}

/**
 * Source for the shell inside the existing app page. `win` is the page window (injectable for tests).
 * Unavailable parts stay honest: no clan list, no access list, no management cases, no public lookup, no refresh.
 */
const ACCOUNT_COMMANDS = ["selectClan", "refresh", "logout", "saveAlias", "createClan", "join", "createInvite", "copyNewInvite", "changeRole", "removeMember", "unblock", "copyInvite", "editInvite", "revokeInvite", "leaveClan", "deleteClan", "signIn", "signUp", "forgotOpen", "forgotBack", "forgotSend", "recover", "inviteName", "inviteJoin", "inviteAuth", "inviteClose"];
const INACTIVE_STATS = Object.freeze({ ready: false, loading: false, active: false, clanId: null, version: 0, error: null, wars: [], attacks: [], missedEvents: [], groups: [], conflicts: [], memberTags: [], memberProfiles: [], collector: null });

export function createLegacySource(win = globalThis) {
  // Die Oberfläche kann vor dem Cloud-Modul starten (das lädt länger). Dann wird nachgeholt, sobald es sich meldet – sonst bliebe
  // z. B. das CWL-Archiv für die ganze Sitzung leer. `run(api, late)` läuft genau einmal; zurück kommt die Abmeldung.
  const whenCloud = (get, run) => {
    let off = null;
    const api = get();
    if (api) { off = run(api, false); return () => { off?.(); }; }
    const ready = () => { const now = get(); if (!now) return; win.removeEventListener?.("cwl:cloud-ready", ready); off = run(now, true); };
    win.addEventListener?.("cwl:cloud-ready", ready);
    return () => { win.removeEventListener?.("cwl:cloud-ready", ready); off?.(); };
  };
  const read = () => workspaceFromLegacy({ profile: win.CWLLegacy?.getProfile?.(), cloud: win.CWLCloud, plan: win.CWLLegacy?.getPlan?.(), summary: win.CWLLegacy?.getSummary?.(), review: win.CWLLegacy?.getReview?.(), saveStatus: win.CWLLegacy?.getSaveStatus?.(), storageIssue: win.CWLLegacy?.getStorageIssue?.(), memberView: win.CWLLegacy?.getMembersView?.(), planTools: win.CWLLegacy?.getPlanTools?.(), loading: win.document?.documentElement?.classList?.contains("cloud-startup-pending") });
  const withViewState = (data, statsState = "empty") => ({ ...emptyWorkspace(statsState), stats: freshStats(statsState, { wars: [], attacks: [] }), ...viewDefaults(), ...dataDefaults(), ...data });
  return {
    kind: "cloud",
    get version() { return win.CWLLegacy?.version || null; }, clans: [], access: [], actions: [],
    /** Address of the prefilled public form of the existing app; absent when the app does not offer it. */
    get bugReport() { return win.CWLLegacy?.bugReportUrl || null; }, unwired: ["actions", "report"], // not connected yet: views say so instead of showing empty/0
    roster: createUnavailableRosterSource(),
    // "Aktualisieren" on the statistics reloads the clan's war history through the existing statistics module (same query, same reconciliation).
    refresher: { kind: "cloud", modes: ["db"], async run(mode) { const api = win.CWLCloudStats; if (mode !== "db" || !api?.load) throw new Error("refresh_unavailable"); await api.load(true); return { at: Date.now(), ids: [] }; } },
    /** Times of the last successful fetches of the open cloud clan (data status in the header). Only what is really known. */
    syncStatus: () => syncFromLegacy(win.CWLCloud, win.CWLCloudStats),
    /** Read model of the statistics module of the existing app (statistics tab of the shell); absent when that module is not there. */
    stats: {
      model: () => win.CWLCloudStats?.getModel?.() ?? INACTIVE_STATS,
      subscribe: cb => { win.addEventListener?.("cwl:stats-model", cb); win.addEventListener?.("cwl:stats-import", cb); return () => { win.removeEventListener?.("cwl:stats-model", cb); win.removeEventListener?.("cwl:stats-import", cb); }; },
      /** ClashPerk import area: access, running state, feedback and coverage texts of the statistics module; files go through the same import path as its file picker. */
      importInfo: () => win.CWLCloudStats?.getImportInfo?.() ?? null,
      importFiles: files => win.CWLCloudStats?.importFiles?.(files) ?? Promise.resolve({ ok: false, message: "Der Import ist gerade nicht verfügbar." }),
      load: force => win.CWLCloudStats?.load?.(force === true) ?? Promise.resolve(),
      /** Current API profile of a player and other accessible clans (profile dialog): same requests and texts as the buttons of the existing profile; null = nothing to show (clan or session changed). */
      currentProfile: tag => win.CWLCloudStats?.currentProfile?.(tag) ?? Promise.resolve({ ok: false, text: "Aktuelle Profile sind hier nicht verfügbar." }),
      linkedClans: tag => win.CWLCloudStats?.linkedClans?.(tag) ?? Promise.resolve({ ok: false, text: "Weitere Clan-Daten derzeit nicht abrufbar. Bitte Anmeldung und Berechtigungen prüfen." }),
      /** War report of the archive (same read and consistency check as the old report dialog); rejects when it is not readable. */
      loadReport: w => win.CWLCloudStats?.loadReport?.(w) ?? Promise.reject(new Error("report_unavailable")),
      /** Current Ranked row of a player (profile tab "Ranked") and "Turnier & Kampflog" (opens the Ranked tournament of that row). */
      rankedRow: tag => win.CWLCloudStats?.rankedRow?.(tag) ?? Promise.resolve(null),
      openRankedPlayer: row => win.CWLCloudStats?.openRankedPlayer?.(row),
      overviewRanked: () => win.CWLCloudStats?.overviewRanked?.() ?? null,
      overviewRankedWeek: week => win.CWLCloudStats?.overviewRankedWeek?.(week),
      overviewRankedHonor: () => win.CWLCloudStats?.overviewRankedHonor?.() ?? null,
      /** All current Ranked rows of the clan (Ranked duel of the comparison): {ok, rows} or {ok:false}. */
      rankedRows: () => win.CWLCloudStats?.rankedRows?.() ?? Promise.resolve({ ok: false }),
    },
    initialWorkspace() { const d = read(); return d.clan ? withViewState(d) : { ...emptyWorkspace(), loading: Boolean(d.loading) }; },
    switchWorkspace() { const d = read(); return d.clan ? withViewState(d) : emptyWorkspace(); },
    /** Writes go through the existing app (same rules, same save path); every call answers {ok, reason?}. */
    commands: {
      confirmDay: (day, ids) => win.CWLLegacy?.commands?.confirmDay?.(day, ids) ?? { ok: false, reason: "unavailable" },
      unlockDay: day => win.CWLLegacy?.commands?.unlockDay?.(day) ?? { ok: false, reason: "unavailable" },
      editMember: (id, field, value) => win.CWLLegacy?.commands?.editMember?.(id, field, value) ?? { ok: false, reason: "unavailable" },
      openConflict: () => win.CWLLegacy?.commands?.openConflict?.() ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      recovery: action => win.CWLLegacy?.commands?.recovery?.(action) ?? { ok: false, reason: "unavailable" },
      toggleRelease: () => win.CWLLegacy?.commands?.toggleRelease?.() ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      decideSuggestion: (id, action) => win.CWLLegacy?.commands?.decideSuggestion?.(id, action) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      submitDraft: opts => win.CWLLegacy?.commands?.submitDraft?.(opts) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      updateMember: (id, patch) => win.CWLLegacy?.commands?.updateMember?.(id, patch) ?? { ok: false, reason: "unavailable" },
    },
    /** Data fields only (never view state), for in-place refresh after the existing app changed. */
    memberDetail: id => win.CWLLegacy?.getMemberDetail?.(id) ?? null,
    /** Clan & Konto of the existing app: the same read model and functions as its account page (cloud-sync.mjs). */
    account: {
      model: () => accountFromLegacy(win.CWLCloud?.account?.getModel?.()),
      subscribe: cb => { win.addEventListener?.("cwl:account-model", cb); return () => win.removeEventListener?.("cwl:account-model", cb); },
      commands: Object.fromEntries(ACCOUNT_COMMANDS.map(n => [n, (...a) => win.CWLCloud?.account?.commands?.[n]?.(...a) ?? Promise.resolve({ ok: false, reason: "unavailable" })])),
    },
    /** Second instances of existing views (season, archive of past CWL seasons) in containers of the shell: same functions, same data path. */
    embed: {
    },
    /** CWL-Goldpass and Grind raffles: same view modules, requests and access rule as the existing page (owner of a Clash-linked clan). Nothing is drawn by the shell itself. */
    raffle: {
      context: kind => win.CWLCloud?.embed?.[kind === "grind" ? "activityContext" : "goldpassContext"]?.() ?? null,
      create: (kind, opts) => kind === "grind" ? win.CWLCloud.embed.campaign(opts) : win.CWLCloud.embed.goldpass({ ...opts, getProfile: () => win.CWLLegacy?.getProfile?.() }),
    },
    /**
     * Clanverwaltung (leader of a clan linked to Clash; the Vize reads the same evidence with `readOnly`): the same data functions, rules and review logic as the existing page. Access is decided
     * by the existing cloud module; `context()` is null whenever the page would not offer the view.
     */
    management: {
      context() { const c = win.CWLCloud; return c?.active && c.canReadManagement?.() && c.hasApiClan?.() ? { owner: c.isOwner?.() === true, readOnly: c.isOwner?.() !== true, clanId: c.getActiveClanId(), clanTag: c.getActiveClanTag?.(), session: c.getActivitySession?.() } : null; },
      fetchRoster: () => win.CWLCloud.fetchManagementRoster(),
      saveReview: (...a) => win.CWLCloud.saveManagementReview(...a),
      saveRules: (...a) => win.CWLCloud.saveManagementRules(...a),
      logic: () => ({ cm: win.CWLClanManagement, rules: win.CWLPlanRules, missed: win.CWLClanMissedReview }),
      normalCw: els => win.CWLNormalCwUI?.create?.(els) ?? null,
      activityMembers: () => win.CWLCloud.embed.activityMembers(),
    },
    /**
     * Settings pages: CWL base data (same functions and locks as the two fields), local profiles and local backup files of the offline planner
     * (same buttons and prompts), Cloud backup (second instances of the portable backup and of the plan restore points, same module and RPCs).
     */
    settings: {
      config: () => win.CWLLegacy?.getConfig?.() ?? null,
      setConfig: (field, value) => win.CWLLegacy?.commands?.setConfig?.(field, value) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      profiles: () => win.CWLLegacy?.getProfiles?.() ?? null,
      localProfile: (action, arg) => win.CWLLegacy?.commands?.localProfile?.(action, arg) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      importBackup: file => win.CWLLegacy?.commands?.importBackup?.(file) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      backup: elements => win.CWLCloud?.embed?.backup?.(elements) ?? null,
    },
    /** Intelligenter Planer (Beta): the existing app's context, preview, setting and publish functions (same release lock, roles and guards); context() is null without a grant. */
    strategic: {
      context: () => win.CWLCloud?.strategic?.context?.() ?? null,
      load: (...a) => win.CWLCloud?.strategic?.load?.(...a) ?? Promise.reject(new Error("strategic_unavailable")),
      setMode: (...a) => win.CWLCloud?.strategic?.setMode?.(...a) ?? Promise.reject(new Error("strategic_unavailable")),
      publish: (...a) => win.CWLCloud?.strategic?.publish?.(...a) ?? Promise.reject(new Error("strategic_unavailable")),
      subscribe: cb => whenCloud(() => win.CWLCloud?.strategic, (api, late) => { const off = api.subscribe(cb); if (late) cb(); return off; }),
    },
    /** Clash comparison of the Kader page on the shell's own nodes (same functions as the existing page: compare, apply, emergency editing, automatic comparison). */
    rosterSync: { embed: els => win.CWLCloud?.embed?.roster?.(els) ?? null },
    /** Archive of past CWLs: the one instance of the existing archive module (model, load, refresh from Clash, delete a saved plan). */
    archive: {
      model: () => archiveFromLegacy(win.CWLCloud?.archive?.model?.()),
      subscribe: cb => whenCloud(() => win.CWLCloud?.archive, (api, late) => { const off = api.subscribe(cb); if (late) cb(); return off; }),
      open: () => { whenCloud(() => win.CWLCloud?.archive, api => { api.open?.(); }); },
      refresh: async () => (await win.CWLCloud?.archive?.commands?.refresh?.()) ?? { ok: false, reason: "unavailable" },
      deletePlan: async id => (await win.CWLCloud?.archive?.commands?.deletePlan?.(id)) ?? { ok: false, reason: "unavailable" },
    },
    /** Ranked tab of the statistics: the one Ranked view of the existing module (model, load, filters, tournament detail). */
    ranked: {
      model: () => rankedFromLegacy(win.CWLCloudStats?.ranked?.model?.()),
      subscribe: cb => { win.addEventListener?.("cwl:ranked", cb); return () => win.removeEventListener?.("cwl:ranked", cb); },
      open: () => { whenCloud(() => win.CWLCloudStats?.ranked, api => { api.open?.(); }); },
      command: (name, ...args) => win.CWLCloudStats?.ranked?.commands?.[name]?.(...args) ?? null,
    },
    /** Current normal clan war (card on the Plan page): same model the existing card draws from; refresh is the same button action. */
    currentWar: {
      model: () => currentWarFromLegacy(win.CWLCloud?.currentWar?.model?.()),
      subscribe: cb => { win.addEventListener?.("cwl:currentwar", cb); return () => win.removeEventListener?.("cwl:currentwar", cb); },
      refresh: () => { if (!win.CWLCloud?.currentWar?.refresh) return { ok: false, reason: "unavailable" }; win.CWLCloud.currentWar.refresh(); return { ok: true }; },
    },
    /** Season page (Plan → CWL aktuell): same model function as the existing page draws from; refresh is the same button action. */
    season: {
      model: () => seasonPageFromLegacy(win.CWLCloud?.season?.model?.()),
      subscribe: cb => { win.addEventListener?.("cwl:season", cb); return () => win.removeEventListener?.("cwl:season", cb); },
      refresh: () => { if (!win.CWLCloud?.season?.refresh) return { ok: false, reason: "unavailable" }; win.CWLCloud.season.refresh(); return { ok: true }; },
    },
    /** Notifications of the header bell: same model and commands as the dialog of the existing page (changes of other members, proposals to review). */
    live: {
      model: () => liveFromLegacy(win.CWLCloud?.live?.model?.()),
      subscribe: cb => { win.addEventListener?.("cwl:live", cb); return () => win.removeEventListener?.("cwl:live", cb); },
      copySwaps: day => win.CWLCloud?.live?.commands?.copySwaps?.(day) ?? { ok: false, reason: "unavailable" },
      ack: key => win.CWLCloud?.live?.commands?.ack?.(key) ?? { ok: false, reason: "unavailable" },
      resetAck: key => win.CWLCloud?.live?.commands?.resetAck?.(key) ?? { ok: false, reason: "unavailable" },
      selectMissDay: day => win.CWLCloud?.live?.commands?.selectMissDay?.(day) ?? { ok: false, reason: "unavailable" },
      setMissOpen: open => win.CWLCloud?.live?.commands?.setMissOpen?.(open) ?? { ok: false, reason: "unavailable" },
      decide: (tag, action) => win.CWLCloud?.live?.commands?.decide?.(tag, action) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      pause: (tag, day) => win.CWLCloud?.live?.commands?.pause?.(tag, day) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
    },
    notifications: {
      model: () => notificationsFromLegacy(win.CWLCloud?.notifications?.model?.()),
      subscribe: cb => { win.addEventListener?.("cwl:notifications", cb); return () => win.removeEventListener?.("cwl:notifications", cb); },
      setFilter: f => win.CWLCloud?.notifications?.commands?.setFilter?.(f) ?? { ok: false, reason: "unavailable" },
      markRead: keys => win.CWLCloud?.notifications?.commands?.markRead?.(keys) ?? { ok: false, reason: "unavailable" },
      markVisible: () => win.CWLCloud?.notifications?.commands?.markVisible?.() ?? { ok: false, reason: "unavailable" },
    },
    /** Plan page tools: reset / new CWL / archive, swap text, performance display, day view, CWL data, "Auswahl erklärt" with what-if; same functions as the plan page of the existing app. */
    planTools: {
      manage: () => win.CWLLegacy?.commands?.plan?.manage?.() ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      copyChanges: day => win.CWLLegacy?.commands?.plan?.copyChanges?.(day) ?? { ok: false, reason: "unavailable" },
      // the same detailed text as "Gesamtplan kopieren" of the existing page (statuses, changes, numbered lineups)
      copyFullPlan: () => win.CWLLegacy?.commands?.plan?.copyFullPlan?.() ?? { ok: false, reason: "unavailable" },
      setMetric: value => win.CWLLegacy?.commands?.plan?.setMetric?.(value) ?? { ok: false, reason: "unavailable" },
      setDayView: mode => win.CWLLegacy?.commands?.plan?.setDayView?.(mode) ?? { ok: false, reason: "unavailable" },
      refreshLive: () => win.CWLLegacy?.commands?.plan?.refreshLive?.() ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      why: day => whyFromLegacy(win.CWLLegacy?.getWhy?.(day)),
      whyWhatIf: (day, id, status) => (win.CWLLegacy?.getWhyWhatIf?.(day, id, status) ?? []).filter(i => i && ["line", "heading", "foot"].includes(i.kind)).map(i => ({ kind: i.kind, text: String(i.text ?? ""), conflict: i.conflict === true })),
    },
    /** Roster tools of the Kader page: add, many, import, template, selection tools (local lists), remove, display sort/metric; same functions as the buttons of the existing page. */
    // Set by a build for a special environment (the test site); the live app has none.
    environmentNotice: () => win.CWLEnvironmentNotice || null,
    members: {
      add: name => win.CWLLegacy?.commands?.members?.add?.(name) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      addMany: text => win.CWLLegacy?.commands?.members?.addMany?.(text) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      importFile: file => win.CWLLegacy?.commands?.members?.importFile?.(file) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      template: () => win.CWLLegacy?.commands?.members?.template?.() ?? { ok: false, reason: "unavailable" },
      bulk: (field, value, ids) => win.CWLLegacy?.commands?.members?.bulk?.(field, value, ids) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      removeSelected: ids => win.CWLLegacy?.commands?.members?.removeSelected?.(ids) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      removeAll: () => win.CWLLegacy?.commands?.members?.removeAll?.() ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      removeOne: id => win.CWLLegacy?.commands?.members?.removeOne?.(id) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      move: (id, delta) => win.CWLLegacy?.commands?.members?.move?.(id, delta) ?? Promise.resolve({ ok: false, reason: "unavailable" }),
      setSort: value => win.CWLLegacy?.commands?.members?.setSort?.(value) ?? { ok: false, reason: "unavailable" },
      setMetric: value => win.CWLLegacy?.commands?.members?.setMetric?.(value) ?? { ok: false, reason: "unavailable" },
    },
    /** Einsätze details (filters, sort, 8★ goal, current CWL, day chips) from the same model as the existing view. */
    summaryDetail: opts => summaryDetailFromLegacy(win.CWLLegacy?.getSummaryDetail?.(opts || {})),
    readWorkspace: read,
    // Besides the app's render feed: the cold start can end without any render (expired session, no session, watchdog),
    // so the "loading" flag of <html> is watched directly. A start that ends must always release the shell.
    subscribe(cb) {
      const off = win.CWLLegacy?.subscribe ? win.CWLLegacy.subscribe(cb) : () => {};
      const html = win.document?.documentElement, Observer = win.MutationObserver;
      if (!html || !Observer) return off;
      const pending = () => html.classList.contains("cloud-startup-pending");
      let was = pending();
      const mo = new Observer(() => { const now = pending(); if (now !== was) { was = now; cb(); } });
      mo.observe(html, { attributes: true, attributeFilter: ["class"] });
      return () => { off(); mo.disconnect(); };
    },
  };
}
