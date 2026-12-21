// GENERIERT aus planner-ui/components/stats-open.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Opens the dialogs of the statistics (player profile, war report, CWL season) from anywhere in the shell. The modules are loaded when the first
// dialog opens (they need the statistics modules of the existing app); all dialogs read the same evidence snapshot of the statistics page.
async function deps(ctx) {
  const [model, profile, war] = await Promise.all([import("./shell-stats-model.mjs?v=1.74.0"), import("./shell-c-stats-profile.mjs?v=1.74.0"), import("./shell-c-stats-war.mjs?v=1.74.0")]);
  const stats = ctx.source.stats;
  { const m = stats.model(); if (!m.ready && !m.loading && m.active) await stats.load(false); } // opened from the Ranked tab: the war history may not be loaded yet
  const getEvidence = () => { const m = stats.model(); return m.ready && m.wars.length ? model.sharedEvidence(m, ctx.now()) : null; };
  return { model, profile, war, stats, getEvidence };
}

export async function openWarDialog(ctx, key) {
  const d = await deps(ctx);
  return d.war.openWarReport({ key, getEvidence: d.getEvidence, loadReport: w => d.stats.loadReport(w), openProfile: tag => openProfileDialog(ctx, { tag, tab: "overview" }) });
}
export async function openSeasonDialog(ctx, runId) {
  const d = await deps(ctx);
  return d.war.openSeason({ runId, getEvidence: d.getEvidence, openWar: key => openWarDialog(ctx, key) });
}
/** tab: overview | players | form | ranked | trend; rankedRow: the Ranked row of that player when the caller has it (Ranked list), otherwise it is read like the old profile does. */
export async function openProfileDialog(ctx, { tag, tab = "overview", query = {}, rankedRow = null }) {
  const d = await deps(ctx);
  const stats = d.stats;
  return d.profile.openStatsProfile({
    getEvidence: d.getEvidence, tag, tab, query, rankedRow,
    actions: stats.currentProfile && stats.linkedClans ? { currentProfile: stats.currentProfile, linkedClans: stats.linkedClans } : null,
    deps: {
      rankedRow: stats.rankedRow ? t => stats.rankedRow(t) : null,
      openRanked: row => { ctx.navigate("statistik", "ranked"); if (row) stats.openRankedPlayer?.(row); },
      openWar: key => openWarDialog(ctx, key),
    },
  });
}
