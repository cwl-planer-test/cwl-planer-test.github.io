// GENERIERT aus planner-ui/theme.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Dark / Light / System. Pure helpers plus a small controller.
// Legacy preferences (key cwl_planer_ui_v1: arena, dark, light, system, cyber, cyberlight) are READ and
// mapped, never rewritten. New choices go to cwl_planer_ui_v2 so a rollback keeps the old setting intact.
export const THEME_MODES = Object.freeze(["dark", "light", "system"]);
export const LEGACY_KEY = "cwl_planer_ui_v1";
export const THEME_KEY = "cwl_planer_ui_v2";
const LEGACY_MAP = Object.freeze({ arena: "dark", dark: "dark", cyber: "dark", light: "light", cyberlight: "light", system: "system" });

export const migrateLegacyTheme = pref => (typeof pref === "string" && Object.hasOwn(LEGACY_MAP, pref)) ? LEGACY_MAP[pref] : "dark";
export const resolveTheme = (mode, prefersDark) => mode === "light" ? "light" : mode === "dark" ? "dark" : (prefersDark ? "dark" : "light");

export function readStoredMode(storage) {
  try {
    const v2 = JSON.parse(storage.getItem(THEME_KEY) || "null")?.mode;
    if (THEME_MODES.includes(v2)) return v2;
  } catch { /* corrupt value: fall through to legacy */ }
  try {
    const v1 = JSON.parse(storage.getItem(LEGACY_KEY) || "null")?.theme;
    if (v1 !== undefined) return migrateLegacyTheme(v1);
  } catch { /* ignore */ }
  return "dark";
}

export function createThemeController({ doc = document, storage = globalThis.localStorage, matchMedia = globalThis.matchMedia } = {}) {
  const mql = matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  let mode = readStoredMode(storage || { getItem() { return null; } });
  const listeners = new Set();
  const apply = () => {
    const resolved = resolveTheme(mode, mql ? mql.matches : true);
    doc.documentElement.dataset.theme = resolved;
    doc.documentElement.dataset.themeMode = mode;
    const meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = resolved === "dark" ? "#0b0b0c" : "#f4f1ea";
    for (const fn of listeners) fn({ mode, resolved });
    return resolved;
  };
  mql?.addEventListener?.("change", () => { if (mode === "system") apply(); });
  apply();
  return {
    get mode() { return mode; },
    get resolved() { return doc.documentElement.dataset.theme; },
    set(next) {
      if (!THEME_MODES.includes(next)) throw new RangeError("Unbekannter Darstellungsmodus");
      mode = next;
      try { storage?.setItem(THEME_KEY, JSON.stringify({ mode })); } catch { /* private mode: keep in memory */ }
      return apply();
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
