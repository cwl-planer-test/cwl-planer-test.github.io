// GENERIERT aus planner-ui/views/clan-konto.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h, icon } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, button, field, banner, lockedPanel, isUnwired, unwiredNote } from "./shell-c-ui.mjs?v=1.74.0";
import { EXISTING_APP_URL } from "./shell-nav-config.mjs?v=1.74.0";
import { can, lockReason, ROLE_LABEL } from "./shell-permissions.mjs?v=1.74.0";
import { inspectLegacyBackup, toGuestDraft, MAX_BACKUP_BYTES } from "./shell-legacy-migration.mjs?v=1.74.0";

const roleTone = r => r === "owner" ? "gold" : r === "editor" ? "good" : "";

export async function renderClanKonto(ctx) {
  const { state } = ctx;
  if (ctx.source.account) { const { renderAccountLive } = await import("./shell-v-clan-konto-live.mjs?v=1.74.0"); return renderAccountLive(ctx); }
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Konto" }), h("h1", { text: "Clan & Konto" }),
    h("p", { class: "pl-sub", text: state.role === "guest" ? "Du bist als Gast unterwegs." : "Deine Clans, Zugriff und Kontoeinstellungen." })), h("div", { class: "pl-actions" }, ctx.helpButton("clan-konto"))));

  const clans = surface({ title: "Meine Clans", flush: true }, state.role === "guest"
    ? h("div", { style: "padding:14px", class: "pl-stack" }, h("p", { class: "pl-muted", text: "Als Gast bleibt dein Entwurf nur in diesem Browser. Er wird nicht in die Cloud gespeichert und nicht automatisch in ein Konto übernommen. Melde dich an, um Clans zu verbinden." }), h("div", { class: "pl-actions" }, button("Anmelden oder registrieren", { variant: "primary", onClick: ctx.openAuth, key: "ck-auth" }), state.guest.source ? button("Entwurf zurücksetzen", { onClick: ctx.confirmResetGuest, key: "ck-guest-reset" }) : null))
    : list(state.clans.map(c => row({ title: c.name, sub: `${c.tag} · ${c.members} Mitglieder`, lead: "tools", trail: [chip(ROLE_LABEL[c.role], roleTone(c.role)), c.tag === state.clan?.tag ? chip("Aktiv", "good", "check") : null], onClick: () => ctx.switchClan(c.tag), key: "clan:" + c.tag, ariaLabel: `${c.name} wechseln` }))));

  const connect = surface({ title: "Weiteren Clan verbinden" }, h("p", { class: "pl-muted", text: "Größe und Saisondaten kommen aus Clash. Der Tag allein macht dich nicht zum Eigentümer." }),
    state.role === "guest" ? lockedPanel({ title: "Dauerhaft verbinden", reason: lockReason("guest", "accountWorkspace") }) : h("div", { class: "pl-actions", style: "margin-top:10px" }, button("Weiteren Clan verbinden", { onClick: ctx.openConnectClan, iconName: "link", key: "ck-connect" })));

  const access = surface({ title: "Zugriff teilen", flush: true }, isUnwired(ctx.source, "access") ? unwiredNote("Die Zugriffsverwaltung", EXISTING_APP_URL) : can(state.role, "shareAccess")
    ? [list(ctx.source.access.map(a => row({ title: a.you ? a.name + " (Eigentümer)" : a.name, sub: ROLE_LABEL[a.role], lead: "user", trail: chip(ROLE_LABEL[a.role], roleTone(a.role)) }))), h("div", { class: "pl-actions", style: "padding:14px" }, button("Einladung erstellen", { iconName: "share", key: "ck-invite", onClick: () => ctx.toast("Einladungen laufen über das bestehende Modul (Prototyp).") }))]
    : h("div", { style: "padding:14px" }, lockedPanel({ title: "Zugriff und Rollen", reason: lockReason(state.role, "shareAccess") })));

  const transfer = surface({ title: "Clan übertragen" }, can(state.role, "transferOwner")
    ? [h("p", { class: "pl-muted", text: "Konzept (#103): Der Eigentümerwechsel soll bewusst, bestätigt und mit Historie erfolgen. Das Fachkonzept liegt vor, die Funktion ist noch nicht freigegeben." }), h("div", { class: "pl-actions", style: "margin-top:10px" }, button("Noch nicht verfügbar", { disabled: true, key: "ck-transfer" }))]
    : lockedPanel({ title: "Eigentümerwechsel", reason: lockReason(state.role, "transferOwner") }));

  const account = surface({ title: "Konto" }, list([
    row({ title: "E-Mail ändern", sub: "Später", lead: "mail", locked: true }), row({ title: "Passwort ändern", sub: "Später", lead: "lock", locked: true }), row({ title: "Mit Google anmelden", sub: "Später, keine OAuth-Umstellung jetzt", lead: "user", locked: true })]));

  page.append(h("div", { class: "pl-split" }, h("div", { class: "pl-stack" }, ...(state.sub === "altdaten" ? [legacyPanel(ctx), clans, connect] : [clans, connect, legacyPanel(ctx)])), h("div", { class: "pl-stack" }, access, transfer, account)));
  return page;
}

/** One-time, read-only bridge for old offline backups. Never uploads, deletes or overwrites anything. */
function legacyPanel(ctx) {
  const { state } = ctx;
  const res = state.legacy.result;
  const input = h("input", { type: "file", accept: ".json,application/json", class: "pl-sr", id: "legacy-file", "data-key": "legacy-file", onChange: async e => {
    const f = e.target.files?.[0]; if (!f) return;
    const result = f.size > MAX_BACKUP_BYTES ? { ok: false, code: "too_large", message: "Die Datei ist zu groß für ein Planer-Backup." } : inspectLegacyBackup(await f.text());
    ctx.set(s => ({ legacy: { ...s.legacy, result, fileName: f.name } }));
  } });
  const body = [h("p", { class: "pl-muted", text: "Einmaliger Übergang für deine alten Offline-Daten. Wähle dein Backup oder prüfe die Daten in diesem Browser. Es wird nur gelesen. Nichts wird hochgeladen, gelöscht oder überschrieben." }),
    state.legacy.localFound ? h("div", { class: "pl-actions", style: "margin-top:10px" }, button("Daten in diesem Browser prüfen", { onClick: ctx.scanLegacyLocal, iconName: "search", key: "legacy-scan" })) : null,
    h("div", { class: "pl-actions", style: "margin-top:10px" }, input, h("label", { class: "pl-btn", for: "legacy-file", tabindex: "0", role: "button", onKeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } } }, icon("upload"), h("span", { text: "Backup-Datei wählen" })))];
  if (res && !res.ok) body.push(h("p", { class: "pl-hint err", role: "alert", style: "margin-top:10px", text: res.message }));
  if (res?.ok) body.push(h("div", { style: "margin-top:10px" }, list(res.profiles.map(p => row({ title: p.name, sub: `${p.participating} von ${p.memberCount} im Plan · ${p.archiveCount} Archive`, lead: "archive",
    trail: state.role === "guest" ? button("Als Entwurf öffnen", { key: "legacy-open:" + p.index, onClick: () => ctx.adoptLegacy(toGuestDraft(res.raw[p.index])) }) : chip("Nur Vorschau"), })))),
    state.role !== "guest" ? h("p", { class: "pl-hint", text: "Bestehende Cloud-Clans werden nie überschrieben. Ein Altbackup lässt sich nur als Gast-Entwurf öffnen; in dein Konto wird nichts automatisch übernommen." }) : null);
  return surface({ title: "Altdaten übernehmen", cls: "pl-legacy" }, ...body);
}
