// GENERIERT aus planner-ui/components/stats-tabs.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// The four decided Statistik tabs of the shell (Überblick, Spieler, Vergleich, Verlauf) and their second level.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { segmented } from "./shell-c-ui.mjs?v=1.74.0";
import { STATS_TABS, STATS_SECOND, statsTabFor } from "./shell-stats-frame.mjs?v=1.74.0";

export function statsTabs(ctx, sub) {
  const tab = statsTabFor(sub), second = STATS_SECOND[tab];
  return h("div", { class: "pl-stack pl-statsframe" },
    segmented(STATS_TABS.map(([value, label]) => ({ value, label })), tab, v => ctx.navigate("statistik", STATS_TABS.find(t => t[0] === v)[2]), { label: "Statistikbereich", key: "stats-tab" }),
    second ? segmented(second.map(([value, label]) => ({ value, label })), sub || tab, v => ctx.navigate("statistik", v), { label: "Ansicht", key: "stats-second", role: "group" }) : null);
}
