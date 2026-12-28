// GENERIERT aus planner-ui/nav-config.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Route table and the two navigation variants. Routes (and deep links) are IDENTICAL in both variants,
// only their placement differs, so the final decision A/B is a configuration change, not a rewrite.
import { can, lockReason } from "./shell-permissions.mjs?v=1.76.0";

export const ROUTES = Object.freeze({
  plan:          { id: "plan",          title: "Plan",          icon: "plan",      capability: "planDraft" },
  kader:         { id: "kader",         title: "Kader",         icon: "kader",     capability: "kaderEdit" },
  einsaetze:     { id: "einsaetze",     title: "Einsätze",      icon: "einsaetze", capability: "planDraft" },
  statistik:     { id: "statistik",     title: "Statistik",     icon: "statistik", capability: "statsPrivate" },
  "clan-tools":  { id: "clan-tools",    title: "Clan-Tools",    icon: "tools",     capability: "clanTools" },
  "clan-konto":  { id: "clan-konto",    title: "Clan & Konto",  icon: "user",      capability: "planDraft" },
  einstellungen: { id: "einstellungen", title: "Einstellungen", icon: "gear",      capability: "planDraft" },
  hilfe:         { id: "hilfe",         title: "Hilfe",         icon: "help",      capability: "planDraft" },
  install:       { id: "install",       title: "Als App installieren", icon: "install", capability: "planDraft" },
  archiv:        { id: "archiv",        title: "CWL-Archiv",    icon: "archive",   capability: "planDraft" },
  updates:       { id: "updates",       title: "Update-Verlauf", icon: "info",    capability: "planDraft" },
  ext:           { id: "ext",           title: "Erweiterung",   icon: "more",      capability: "planDraft" },
  mehr:          { id: "mehr",          title: "Mehr",          icon: "more",      capability: "planDraft" },
});

export const CLAN_TOOL_ENTRIES = Object.freeze([
  { id: "verwaltung", title: "Clanverwaltung", hint: "Handlungsbedarf und Regeln", icon: "tools", capability: "clanTools" },
  { id: "goldpass",   title: "Goldpass",       hint: "CWL- und Grind-Verlosungen",                    icon: "gold",  capability: "clanTools" },
  { id: "backup",     title: "Backup",         hint: "Vollständiges Cloud-Backup und Wiederherstellung", icon: "backup", capability: "backup" },
]);

export const NAV_VARIANTS = Object.freeze(["A", "B"]);
export const NAV_MODES = Object.freeze(["auto", "A", "B"]);

/** Product decision 18.12.: B (own Clan-Tools tab) for people who manage the clan, A (Mehr) for everyone else. */
export function variantForRole(role) { return role === "owner" || role === "editor" ? "B" : "A"; }
/** `mode` is the configured choice ("auto" follows the role); the result is always a concrete variant. */
export function resolveVariant(mode, role) { return mode === "A" || mode === "B" ? mode : variantForRole(role); }

/** Placement per variant. `primary` is the bottom bar (mobile) and top bar (desktop). */
export function buildNavigation(variant, role) {
  if (!NAV_VARIANTS.includes(variant)) throw new RangeError("Unbekannte Navigationsvariante");
  const item = id => {
    const r = ROUTES[id];
    return { ...r, locked: !can(role, r.capability), lockReason: lockReason(role, r.capability) };
  };
  const tools = CLAN_TOOL_ENTRIES.map(e => ({ ...e, route: "clan-tools/" + e.id, locked: !can(role, e.capability), lockReason: lockReason(role, e.capability) }));
  if (variant === "A") {
    return {
      variant,
      primary: ["plan", "kader", "einsaetze", "statistik", "mehr"].map(item),
      header: ["hilfe", "einstellungen"].map(item),
      // Clan-Tools come FIRST in "Mehr" and carry hints, so they stay one tap away.
      more: [
        { title: "Clan-Tools", entries: tools },
        { title: "Konto", entries: [item("clan-konto")] },
        { title: "Rückblick", entries: [item("archiv")] },
        { title: "Hilfe und App", entries: [item("hilfe"), item("install"), item("updates")] },
      ],
    };
  }
  return {
    variant,
    primary: ["plan", "kader", "einsaetze", "statistik", "clan-tools"].map(item),
    header: ["hilfe", "clan-konto", "einstellungen"].map(item),
    more: [],
    toolTabs: tools,
  };
}

/** "#/clan-tools/goldpass" -> {route:"clan-tools", sub:"goldpass"}; unknown routes fall back to plan. */
/** Existing (unchanged) cloud app, resolved from this module so it works from any preview path. No data is handed over. */
export const EXISTING_APP_URL = new URL("./cloud-app.html?shell=0", import.meta.url).href;

/** Allowed sub-routes per route (deep links). Everything else falls back to the route itself. */
const SUBROUTES = Object.freeze({ "clan-tools": CLAN_TOOL_ENTRIES.map(e => e.id), "clan-konto": ["altdaten", "konto"], einstellungen: ["regeln", "profile", "backup"], einsaetze: ["alle"], plan: ["saison"], kader: ["planung"], statistik: ["spieler", "form", "vergleich", "verlauf", "ranked"] });

export function parseHash(hash) {
  let parts;
  try { parts = String(hash || "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent); }
  catch { return { route: "plan", sub: null }; } // malformed %-escape: safe fallback instead of an exception
  const route = Object.hasOwn(ROUTES, parts[0]) ? parts[0] : "plan";
  const sub = route === "hilfe" ? (/^[a-z0-9-]{1,40}$/.test(parts[1] || "") ? parts[1] : null) : route === "ext" ? (/^[a-z][a-z0-9-]{1,40}$/.test(parts[1] || "") ? parts[1] : null) : (SUBROUTES[route]?.includes(parts[1]) ? parts[1] : null);
  return { route, sub };
}

/** Which primary item is highlighted for a route in a variant ("mehr" owns everything not in the bar in A). */
export function activePrimary(variant, route) {
  const nav = buildNavigation(variant, "owner").primary.map(p => p.id);
  if (nav.includes(route)) return route;
  return variant === "A" ? "mehr" : null;
}
