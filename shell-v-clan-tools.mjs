// GENERIERT aus planner-ui/views/clan-tools.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h, icon } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, button, segmented, lockedPanel, banner, isUnwired, unwiredNote } from "./shell-c-ui.mjs?v=1.74.0";
import { can, lockReason } from "./shell-permissions.mjs?v=1.74.0";
import { CLAN_TOOL_ENTRIES, EXISTING_APP_URL } from "./shell-nav-config.mjs?v=1.74.0";
import { managementPanel } from "./shell-c-clan-management.mjs?v=1.74.0";
import { rafflePanel, RAFFLE_COPY } from "./shell-c-raffle-panels.mjs?v=1.74.0";
import { backupPanel } from "./shell-c-settings-panels.mjs?v=1.74.0";

const LEGACY_LINK = EXISTING_APP_URL;
const levelTone = { warn: "warn", info: "" };

/** Overview + sub-pages. In variant A this is reached from "Mehr", in B it is a primary tab (same content). */
export function renderClanTools(ctx) {
  const { state } = ctx;
  const sub = state.sub;
  const page = h("div", { class: "pl-page" });
  const entry = CLAN_TOOL_ENTRIES.find(e => e.id === sub);
  page.append(h("div", { class: "pl-pagehead" }, h("div", {},
    h("span", { class: "pl-eyebrow", text: "Verwaltung" }), h("h1", { text: entry ? entry.title : "Clan-Tools" }),
    h("p", { class: "pl-sub", text: entry ? entry.hint : "Wichtige Werkzeuge für Vize und Eigentümer an einem Ort." })),
    h("div", { class: "pl-actions" }, entry ? button("Alle Clan-Tools", { onClick: () => ctx.navigate("clan-tools"), iconName: "back", variant: "quiet", key: "tools-back" }) : null, ctx.helpButton("clan-tools"))));
  if (!can(state.role, "clanTools")) {
    page.append(lockedPanel({ title: "Clan-Tools", reason: lockReason(state.role, "clanTools"), cta: state.role === "guest" ? button("Anmelden", { variant: "primary", onClick: ctx.openAuth, key: "tools-auth" }) : null }),
      surface({ title: "Was hier liegt" }, list(CLAN_TOOL_ENTRIES.map(e => row({ title: e.title, sub: e.hint, lead: e.icon, locked: true })))));
    return page;
  }
  if (!entry) {
    // Variant B: tool tabs are a segmented control on top; variant A: overview rows.
    page.append(h("div", { class: "pl-split" },
      h("div", { class: "pl-stack" }, surface({ title: isUnwired(ctx.source, "actions") ? "Mitglieder" : "Handlungsbedarf", flush: true }, isUnwired(ctx.source, "actions") ? (list([row({ title: "Beitritte und Austritte prüfen", sub: "Ob etwas offen ist, zeigt die Clanverwaltung.", lead: "info", chevron: true, onClick: () => ctx.navigate("clan-tools", "verwaltung"), key: "act-open" })])) : list(ctx.source.actions.map(a => row({ title: a.title, sub: a.detail, lead: a.level === "warn" ? "alert" : "info", chevron: true, onClick: () => ctx.navigate("clan-tools", "verwaltung"), key: "act:" + a.id }))))),
      h("div", { class: "pl-stack" }, surface({ title: "Werkzeuge", flush: true }, list(CLAN_TOOL_ENTRIES.map(e => {
        const locked = !can(state.role, e.capability);
        return row({ title: e.title, sub: locked ? lockReason(state.role, e.capability) : e.hint, lead: e.icon, chevron: !locked, locked, onClick: locked ? null : () => ctx.navigate("clan-tools", e.id), key: "tool:" + e.id });
      }))))));
    return page;
  }
  if (state.variant === "B") page.append(segmented(CLAN_TOOL_ENTRIES.map(e => ({ value: e.id, label: e.title })), sub, v => ctx.navigate("clan-tools", v), { label: "Clan-Tools", key: "tools-tab" }));
  if (!can(state.role, entry.capability)) { page.append(lockedPanel({ title: entry.title, reason: lockReason(state.role, entry.capability) })); return page; }
  page.append(toolBody(entry.id, ctx));
  return page;
}

function toolBody(id, ctx) {
  const bridge = text => banner({ title: "Bestehendes Modul", iconName: "info", tone: "info", text,
    actions: [h("a", { class: "pl-btn", href: LEGACY_LINK, "data-key": "legacy-open" }, icon("link"), h("span", { text: "Bestehende Ansicht öffnen" }))] });
  if (id === "verwaltung") { const panel = managementPanel(ctx); if (panel) return h("div", { class: "pl-stack" }, surface({}, panel)); }
  if (id === "verwaltung") return h("div", { class: "pl-stack" }, surface({ title: "Handlungsbedarf", flush: true }, isUnwired(ctx.source, "actions") ? unwiredNote("Der Handlungsbedarf", LEGACY_LINK) : list(ctx.source.actions.map(a => row({ title: a.title, sub: a.detail, lead: a.level === "warn" ? "alert" : "info", trail: chip(a.level === "warn" ? "Prüfen" : "Hinweis", levelTone[a.level]) })))),
    bridge("Rangprüfung, Rückkehrer und Mitgliedsmerkmale laufen unverändert im bestehenden Modul. Es wird nichts automatisch befördert oder entfernt."));
  if (id === "goldpass") {
    const tab = ctx.state.goldpassTab === "grind" ? "grind" : "cwl", panel = rafflePanel(ctx, tab);
    if (panel) return h("div", { class: "pl-stack" },
      segmented([{ value: "cwl", label: "CWL-Verlosung" }, { value: "grind", label: "Grind-Verlosung" }], tab, v => ctx.set({ goldpassTab: v }), { label: "Verlosungsart", key: "gp-tab" }),
      surface({ title: "Goldpass-Verlosung" }, h("p", { class: "pl-muted", "data-key": "raffle-lead", text: RAFFLE_COPY[tab].lead }), panel),
      tab === "cwl" ? h("details", { class: "pl-minor", "data-key": "raffle-explain" }, h("summary", { text: RAFFLE_COPY.cwl.explainTitle }), h("p", { class: "pl-muted", text: RAFFLE_COPY.cwl.explain })) : null);
  }
  if (id === "goldpass") return h("div", { class: "pl-stack" }, surface({ title: "Ein Einstieg, zwei Bereiche" }, segmented([{ value: "cwl", label: "CWL" }, { value: "grind", label: "Grind" }], ctx.state.goldpassTab, v => ctx.set({ goldpassTab: v }), { label: "Goldpass-Bereich", key: "gp-tab" }),
    h("p", { class: "pl-muted", style: "margin-top:12px", text: ctx.state.goldpassTab === "cwl" ? "CWL-Verlosungen mit Aktivitätsnachweis, Ziehung und Gewinnübergabe." : "Das laufende öffentliche Grind-Event bleibt unverändert und wird hier nur verlinkt." })),
    bridge("Die Verlosung bleibt bis zum regulären Eventende unangetastet und wird erst danach migriert."));
  if (id === "backup" && ctx.source.settings) return backupPanel(ctx);
  return h("div", { class: "pl-stack" }, surface({ title: "Vollständiges Cloud-Backup" }, h("p", { class: "pl-muted", text: "Sichert Plan, Kriegsstatistiken und CWL-Archive aller deiner Clans als Datei, ohne Passwörter und Zugriffsrechte. Wiederherstellen prüft die Datei vor dem Anwenden." })),
    bridge("Das geprüfte Backup- und Wiederherstellungsmodul (#178) wird unverändert eingebunden. Ein Backup-Einstieg, nur hier."));
}
