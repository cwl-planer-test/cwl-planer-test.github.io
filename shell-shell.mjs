// GENERIERT aus planner-ui/shell.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// App shell: header, navigation (variant A/B), data-status popover, gear quick menu, dialogs, route outlet.
// Knows nothing about planning or statistics; views are lazy modules that receive a context.
import { h, icon } from "./shell-dom.mjs?v=1.74.0";
import { iconButton, openDialog, openPopover, button, chip, list, row, segmented, surface, banner, lockedPanel } from "./shell-c-ui.mjs?v=1.74.0";
import { buildNavigation, activePrimary } from "./shell-nav-config.mjs?v=1.74.0";
import { describeFreshness, worstLevel, manualRefreshPolicy } from "./shell-data-status.mjs?v=1.74.0";
import { THEME_OPTIONS } from "./shell-v-einstellungen.mjs?v=1.74.0";
import { ROLE_LABEL } from "./shell-permissions.mjs?v=1.74.0";
import { extensionsSurface } from "./shell-c-extension-list.mjs?v=1.74.0";
import { saveStatusLine, storageIssueBanner } from "./shell-c-save-status.mjs?v=1.74.0";

const LEVEL_TEXT = { fresh: "Aktuell", aging: "Etwas älter", stale: "Veraltet", error: "Fehler beim Abruf", unknown: "Stand unbekannt" };


const hhmm = t => new Date(t).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
function statusRow(f) {
  return h("div", { class: "pl-statusrow" }, h("span", { class: "pl-dot " + f.level }),
    h("div", { style: "min-width:0" }, h("b", { text: f.label }),
      h("div", { class: "pl-hint", text: f.summary + (f.lastSuccessAt ? " · " + hhmm(f.lastSuccessAt) + " Uhr" : "") }),
      h("div", { class: "pl-hint", text: f.nextExpectedAt ? "Nächster Abruf erwartet: " + hhmm(f.nextExpectedAt) + " Uhr" : "Rhythmus nicht bekannt, kein nächster Abruf angezeigt." }),
      f.source ? h("div", { class: "pl-hint", text: "Quelle: " + f.source }) : null,
      f.simulated ? h("div", { class: "pl-hint", text: "Simulierter Stand der Vorschau, kein echter Abruf." }) : null));
}

export function createShell(root, ctx) {
  const state0 = ctx.state;
  const header = h("header", { class: "pl-header" });
  const statusbar = h("div", { class: "pl-statusbar", "data-key": "statusbar" });
  const main = h("main", { class: "pl-main", id: "pl-main", tabindex: "-1" });
  const bottom = h("nav", { class: "pl-bottomnav", "aria-label": "Hauptnavigation mobil" });
  root.replaceChildren(h("div", { class: "pl-app" }, header, statusbar, main, bottom));

  const navButton = (item, current, cls = "") => {
    const b = h("button", { class: "pl-navbtn " + cls, type: "button", "data-key": "nav:" + item.id, "data-route": item.id, "aria-current": item.id === current ? "page" : null, onClick: () => ctx.navigate(item.id) },
      icon(item.icon), h("span", { text: item.title }), item.locked ? icon("lock", "pl-lockmark") : null);
    return b;
  };

  function renderChrome() {
    const state = ctx.state;
    const nav = buildNavigation(state.variant, state.role);
    const current = activePrimary(state.variant, state.route);
    const freshness = ctx.syncStatus().map(s => describeFreshness(s, ctx.now()));
    const worst = worstLevel(freshness);
    const syncBtn = h("button", { class: "pl-sync", type: "button", "data-key": "sync", "aria-haspopup": "true", "aria-expanded": "false", onClick: e => openSyncPopover(e.currentTarget) },
      h("span", { class: "pl-dot " + worst }), h("span", { class: "pl-sync-text", text: LEVEL_TEXT[worst] }), h("span", { class: "pl-sr", text: "Datenstand: " + LEVEL_TEXT[worst] + ". Details öffnen." }));
    const clanBtn = state.clan || state.role === "guest" ? h("button", { class: "pl-clanchip", type: "button", "data-key": "clanchip", onClick: () => openClanSwitch(), "aria-label": state.clan ? `Clan ${state.clan.name}, wechseln` : "Clan wählen" }, icon("swap"), h("span", { text: state.clan ? state.clan.name : "Clan wählen" })) : null;
    const gear = iconButton("gear", "Einstellungen", { key: "gear", expanded: false, onClick: e => openGearMenu(e.currentTarget) });
    const n = state.notifications, bell = n?.available ? iconButton("bell", "Benachrichtigungen" + (n.unreadCount ? ` · ${n.unreadCount} ungelesen` : ""), { key: "hdr-notify", onClick: () => ctx.openNotifications(),
      badge: n.unreadCount ? h("span", { class: "pl-notify-count", "data-key": "notify-count", text: n.unreadCount > 99 ? "99+" : String(n.unreadCount) }) : null }) : null;
    const right = [syncBtn, ...(bell ? [bell] : []), ...nav.header.filter(i => i.id === "hilfe").map(() => iconButton("help", "Hilfe", { key: "hdr-help", onClick: () => ctx.openHelpContext(state.route) })),
      ...(state.variant === "B" ? [iconButton("user", state.role === "guest" ? "Anmelden und Clan & Konto" : "Clan & Konto", { key: "hdr-account", onClick: () => ctx.navigate("clan-konto") })] : []), gear];
    header.replaceChildren(h("div", { class: "pl-header-in" },
      h("a", { class: "pl-brand", href: "#/plan", "aria-label": "CWL Planer, zum Plan" }, h("span", { class: "pl-mark" }, icon("bolt")), h("span", { text: "CWL" }), h("small", { class: "pl-muted", style: "font-size:10px;letter-spacing:.13em;font-weight:550;margin-left:-4px", text: "PLANER" })),
      clanBtn, h("span", { class: "pl-spacer" }),
      h("nav", { class: "pl-nav", "aria-label": "Hauptnavigation" }, h("ul", {}, nav.primary.map(i => h("li", {}, navButton(i, current))))),
      h("span", { class: "pl-spacer" }), ...right));
    bottom.replaceChildren(h("ul", {}, nav.primary.map(i => h("li", {}, navButton(i, current)))));
    const bar = [storageIssueBanner(ctx), saveStatusLine(ctx)].filter(Boolean);
    statusbar.replaceChildren(...bar);
    statusbar.hidden = !bar.length;
    root.dataset.variant = state.variant;
  }

  function openSyncPopover(anchor) {
    const state = ctx.state, freshness = ctx.syncStatus().map(s => describeFreshness(s, ctx.now()));
    const body = h("div", {}, h("div", { class: "pl-pop-title" }, h("b", { text: "Datenstand" }), h("div", { class: "pl-hint", text: "Letzter erfolgreicher Abruf je Datenart." })),
      ...(freshness.length ? freshness.map(statusRow) : [h("p", { class: "pl-hint", style: "padding:0 14px", text: state.clan ? "Für diesen Clan ist noch kein Abrufzeitpunkt bekannt." : "Noch kein Datenstand: Es ist kein Clan geladen." })]),  h("div", { class: "pl-pop-title", style: "display:grid;gap:8px" }, ...refreshActions(state, () => pop.close())));
    const pop = openPopover(anchor, body);
  }
  function refreshActions(state, close) {
    const out = [];
    for (const [mode, label] of [["db", "Aus Datenbank neu laden"], ["api", "Bei Clash abrufen"]]) {
      if (!ctx.refreshModes.includes(mode)) continue; // only offer what this data source can really do
      if (mode === "api" && !["editor", "owner"].includes(state.role)) continue;
      const pol = manualRefreshPolicy({ mode, role: state.role, lastRefreshAt: state.lastRefresh[mode], newerKnownAvailable: ctx.newerKnown(), now: ctx.now() });
      out.push(h("div", {}, button(label, { disabled: !pol.allowed, key: "refresh-" + mode, iconName: "refresh", onClick: () => { close(); ctx.refresh(mode); } }), !pol.allowed && pol.reason ? h("div", { class: "pl-hint", text: pol.reason }) : null));
    }
    if (!out.length) out.push(h("p", { class: "pl-hint", text: "Als Gast wird der Stand beim Laden des Clans abgerufen." }));
    return out;
  }
  function openGearMenu(anchor) {
    const state = ctx.state;
    const body = h("div", { class: "pl-stack" }, h("div", { class: "pl-pop-title" }, h("b", { text: "Darstellung" })),
      h("div", { style: "padding:0 6px" }, segmented(THEME_OPTIONS, ctx.theme.mode, v => { ctx.theme.set(v); ctx.set({ themeMode: v }); pop.close(); }, { label: "Darstellung", key: "gear-theme", role: "group" })),
      list([row({ title: "Clan wechseln", lead: "swap", onClick: () => { pop.close(); openClanSwitch(); }, key: "gear-clan" }), row({ title: "Clan & Konto", lead: "user", onClick: () => { pop.close(); ctx.navigate("clan-konto"); }, key: "gear-account" }), row({ title: "Hilfe", lead: "help", onClick: () => { pop.close(); ctx.navigate("hilfe"); }, key: "gear-help" }), row({ title: "Alle Einstellungen", lead: "gear", chevron: true, onClick: () => { pop.close(); ctx.navigate("einstellungen"); }, key: "gear-all" })]),
      h("div", { class: "pl-hint", style: "padding:0 10px 6px", text: state.role === "guest" ? "Gast" : ROLE_LABEL[state.role] + " · " + (state.clan?.name || "kein Clan") }));
    const pop = openPopover(anchor, body);
  }
  function openClanSwitch() {
    const state = ctx.state;
    const body = state.role === "guest"
      ? h("div", { class: "pl-stack" }, h("p", { class: "pl-muted", text: "Als Gast hast du einen gespeicherten Clan in diesem Browser. Für einen anderen Tag setzt du den Entwurf bewusst zurück." }), button("Anderen Tag eingeben", { variant: "primary", key: "sw-guest", onClick: () => { dlg.close(); ctx.confirmResetGuest(); } }))
      : h("div", { class: "pl-stack" }, list(ctx.clanChoices().map(c => row({ title: c.name, sub: [c.tag || "ohne Tag", ROLE_LABEL[c.role], c.lastSeen ? "zuletzt " + c.lastSeen : null].filter(Boolean).join(" · "), lead: "tools", trail: c.active ? chip("Aktiv", "good", "check") : null, key: "sw:" + (c.tag || c.id), onClick: () => { dlg.close(); ctx.switchClanChoice(c); } }))),
        button("Clan verbinden", { iconName: "link", key: "sw-connect", onClick: () => { dlg.close(); ctx.navigate("clan-konto"); } }));
    const dlg = openDialog({ title: "Clan wechseln", body });
  }

  return { main, renderChrome, openClanSwitch };
}

/** "Mehr" page (variant A only): Clan-Tools first, with hints; then account and help. */
export function renderMehr(ctx) {
  const nav = buildNavigation("A", ctx.state.role);
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Verwaltung" }), h("h1", { text: "Mehr" }), h("p", { class: "pl-sub", text: "Clan-Tools, Konto und Hilfe." }))));
  const groups = nav.more.map((g, gi) => surface({ title: g.title, flush: true, spot: gi === 0 }, list(g.entries.map(e => row({ title: e.title, sub: e.locked ? e.lockReason : (e.hint || null), lead: e.icon, locked: e.locked, chevron: !e.locked,
    onClick: e.route ? () => ctx.navigate(...e.route.split("/")) : () => ctx.navigate(e.id), key: "more:" + (e.route || e.id) })))));
  const extList = extensionsSurface(ctx);
  page.append(h("div", { class: "pl-split" }, groups[0], h("div", { class: "pl-stack" }, ...groups.slice(1), ...(extList ? [extList] : []))));
  return page;
}
