// GENERIERT aus planner-ui/stats-adapter.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Thin adapter onto cwl-stats-core.mjs (existing, tested). Unknown stays unknown: no value is turned into 0 here.
import { computeWarStats, computePlayerDuel } from "./cwl-stats-core.mjs?v=1.74.0";

/** `asOf` (ms) is required: the caller owns the clock (fixed in tests/preview, real time in a live path). */
export function buildOverview({ wars, attacks }, { type = "all", last = 50, asOf } = {}) {
  if (!Number.isFinite(asOf)) throw new TypeError("buildOverview: asOf (Zeitpunkt der Auswertung) fehlt");
  const s = computeWarStats(wars, attacks, { type, last, asOf });
  const rows = (s.rows || []).map(r => ({ tag: r.tag, name: r.name, th: r.th, attacks: r.attacks, hitRate: r.hitRate, averageStars: r.averageStars, threes: r.threes, missed: r.missedKnown ?? null }));
  return { wars: s.totalWars, attacks: s.attacks, hitRate: s.hitRate, averageStars: s.averageStars, complete: s.complete !== false, missingCoverage: Boolean(s.missingCoverage), rows, best: s.best || null };
}

/** Weekly 3-star rate series for the sparkline, computed from the same rows (no extra model). */
export function weeklyHitRate({ wars, attacks }) {
  const byWar = new Map();
  for (const a of attacks) { const w = byWar.get(a.war_key) || { n: 0, t: 0 }; w.n++; if (a.stars === 3) w.t++; byWar.set(a.war_key, w); }
  return wars.slice().sort((a, b) => a.started_at.localeCompare(b.started_at)).map(w => ({ at: w.started_at, rate: byWar.get(w.war_key)?.n ? Math.round(100 * byWar.get(w.war_key).t / byWar.get(w.war_key).n) : null }));
}

export function duel(data, a, b) {
  const r = computePlayerDuel(data.wars, data.attacks, a, b, { type: "all", last: 50 });
  return r;
}
