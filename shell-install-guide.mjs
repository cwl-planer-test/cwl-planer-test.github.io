// GENERIERT aus planner-ui/install-guide.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Installation guide (view-install of the existing app). Texts are identical to the existing guide; a parity test compares them.
export const PLATFORMS = Object.freeze([{ id: "ios", label: "iPhone / iPad" }, { id: "android", label: "Android" }, { id: "desktop", label: "PC / Laptop" }]);

/** Pure device detection from plain values (injectable for tests): {ios, android, installed}. */
export function detectInstallEnvironment({ userAgent = "", platform = "", maxTouchPoints = 0, standalone = false, displayStandalone = false } = {}) {
  return { ios: /iPhone|iPad|iPod/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1), android: /Android/i.test(userAgent), installed: Boolean(displayStandalone || standalone === true) };
}

const GUIDES = {
  ios: { title: "Zum Home-Bildschirm hinzufügen", text: "Auf iPhone und iPad gibt es keinen automatischen Installationsdialog. Die Einrichtung erfolgt einmal über das Teilen-Menü.",
    steps: ["Diesen gemeinsamen CWL-Planer in Safari öffnen.", "Auf Teilen tippen und „Zum Home-Bildschirm hinzufügen“ wählen.", "„Als Web-App öffnen“ aktivieren und auf „Hinzufügen“ tippen."] },
  android: { title: "Auf Android installieren", text: "Viele Android-Browser bieten die Installation automatisch an. Auch ohne diese Meldung geht es über das Browsermenü; die Bezeichnung kann variieren.",
    steps: ["Diesen gemeinsamen CWL-Planer in Chrome, Samsung Internet oder Firefox auf Android öffnen.", "Wenn der Browser „Installieren“ anbietet, kannst du die Meldung nutzen. Sonst im Browsermenü „Installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.", "„CWL Cloud“ vom Startbildschirm starten und dich unter „Clan & Konto“ anmelden."] },
  desktop: { title: "Am Computer installieren", text: "Je nach Desktop-Browser ist eine direkte Installation oder eine Verknüpfung möglich.",
    steps: ["Diesen gemeinsamen CWL-Planer im Desktop-Browser öffnen.", "Im Browsermenü „App installieren“ auswählen (falls angeboten) oder eine Verknüpfung erstellen.", "Die Cloud-App starten und dich unter „Clan & Konto“ anmelden."] },
};
export const INSTALLED_GUIDE = Object.freeze({ title: "App bereits installiert", text: "Du verwendest die CWL Cloud bereits als eigenständige App. Wähle oben ein Gerät, um eine andere Installationsanleitung zu sehen.", steps: [] });
export const INSTALL_CHECK = "Speichere den gemeinsamen Planer mit „Clan & Konto“ und „Statistik“ als App auf deinem Gerät.";
export const INSTALL_TROUBLE = "Installierte App ohne Anmeldung oder Statistik?";

/** `override` = platform picked by the user (then "already installed" no longer hides the steps, like in the existing app). */
export function installGuide(env, override = null) {
  const platform = override || (env.ios ? "ios" : env.android ? "android" : "desktop");
  if (env.installed && !override) return { platform, ...INSTALLED_GUIDE };
  return { platform, ...GUIDES[platform], steps: [...GUIDES[platform].steps] };
}
export const INSTALL_TROUBLE_TEXT = "Dann ist vermutlich eine ältere oder die lokale Planer-Ansicht gespeichert. Öffne diesen gemeinsamen Planer im Browser, entferne die bisherige Startbildschirm-Verknüpfung und füge diese Seite erneut hinzu. Deine gespeicherten Cloud-Daten bleiben erhalten.";
