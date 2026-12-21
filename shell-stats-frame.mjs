// GENERIERT aus planner-ui/stats-frame.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// The four decided Statistik tabs (Überblick, Spieler, Vergleich, Verlauf) over the six panels of the existing statistics module.
// "CW & CWL" / "Spielerform" (Spieler) and "Verlauf & Kriegsarchiv" / "Ranked" (Verlauf) are second-level choices: nothing is dropped.
export const STATS_TABS = Object.freeze([["ueberblick", "Überblick", null], ["spieler", "Spieler", "spieler"], ["vergleich", "Vergleich", "vergleich"], ["verlauf", "Verlauf", "verlauf"]]);
export const STATS_SECOND = Object.freeze({
  spieler: [["spieler", "CW & CWL"], ["form", "Spielerform"]],
  verlauf: [["verlauf", "Verlauf & Kriegsarchiv"], ["ranked", "Ranked"]],
});
export const STATS_SECTION = Object.freeze({ "": "overview", spieler: "players", form: "form", vergleich: "compare", verlauf: "history", ranked: "ranked" });
export const statsTabFor = sub => ({ spieler: "spieler", form: "spieler", vergleich: "vergleich", verlauf: "verlauf", ranked: "verlauf" })[sub ?? ""] ?? "ueberblick";
