// GENERIERT aus planner-ui/views/clan-konto-live.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Clan & Konto (native) for the live app: the read model and every command come from the existing account module
// (CWLCloud.account, same functions as its account page, confirmations as shell dialogs). The shell decides nothing about rights.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, chip, button, field, banner, emptyState } from "./shell-c-ui.mjs?v=1.74.0";

const ROLE_TXT = { owner: "Besitzer", editor: "Vize", viewer: "Beobachter" };
const roleTone = r => (r === "owner" ? "gold" : r === "editor" ? "good" : "");
export const ACCOUNT_FORM = () => ({ join: { code: "", name: "" }, create: { name: "", tag: "" }, invite: { kind: "reusable", label: "", duration: "7d", role: "viewer" }, alias: null, open: {}, auth: { email: "", password: "", name: "", forgotEmail: "", newPw: "", newPw2: "" } });
const EXPLAIN = "Die App-Rolle bestimmt deine Rechte: Beobachter lesen mit, Vizes können im erlaubten Umfang mitplanen. Nur der Besitzer kann einen gemeinsamen Plan-Sicherungsstand wiederherstellen oder den Clanplaner löschen. Das ändert keine Clash-Ränge. Sicherungen findest du in den Einstellungen unter Backup & Import.";
const fmtDate = iso => new Date(iso).toLocaleString("de-AT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const select = (label, key, value, options, onChange, disabled = false) => h("label", { class: "pl-field" }, h("span", { text: label }),
  h("select", { class: "pl-select", "data-key": key, "aria-label": label, disabled, onChange: e => onChange(e.target.value) }, options.map(([v, l]) => h("option", { value: v, selected: v === value ? "" : null, text: l }))));

export function renderAccountLive(ctx) {
  const { state } = ctx, src = ctx.source.account, m = src.model(), cmd = src.commands;
  const form = { ...ACCOUNT_FORM(), ...(state.accountForm || {}) };
  const setForm = patch => ctx.set(s => ({ accountForm: { ...ACCOUNT_FORM(), ...(s.accountForm || {}), ...patch } }));
  // Typing must not rebuild the page (an email field would lose its caret): keystrokes are stored silently and every
  // command reads the current values, not the ones of the last render.
  const live = () => ({ ...ACCOUNT_FORM(), ...(ctx.state.accountForm || {}) });
  const typed = change => ctx.set(s => ({ accountForm: change({ ...ACCOUNT_FORM(), ...(s.accountForm || {}) }) }), "silent");
  // Open/closed state of the disclosures survives re-renders (the model refreshes by itself).
  const isOpen = (key, dflt = false) => (key in (form.open || {}) ? form.open[key] : dflt);
  const disclosure = (key, dflt, ...kids) => h("details", { class: key.startsWith("acc-audit:") ? "pl-minor pl-audit" : "pl-minor", "data-key": key, open: isOpen(key, dflt) ? "" : null, onToggle: e => { if (e.target.open !== isOpen(key, dflt)) setForm({ open: { ...(form.open || {}), [key]: e.target.open } }); } }, ...kids);
  const run = async (p, okText) => { const r = await p; if (!r.ok) ctx.toast(r.message || "Das hat gerade nicht geklappt. Bitte versuche es erneut."); else if (okText && r.done !== false) ctx.toast(okText); return r; };
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Konto" }), h("h1", { text: "Clan & Konto" }),
    h("p", { class: "pl-sub", text: "Deine Clans, Zugänge und gemeinsame Änderungen." })), h("div", { class: "pl-actions" }, ctx.helpButton("clan-konto"))));
  if (!m.available) { page.append(emptyState({ title: "Gerade nicht verfügbar", message: "Das Konto-Modul der App ist nicht geladen. Bitte lade die Seite neu.", iconName: "alert" })); return page; }
  if (!m.signedIn) { page.append(authPanel(ctx, m, form, setForm, run, cmd)); return page; }

  const sync = m.hasClan && m.sync ? h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "acc-sync", text: m.sync }) : null;
  const account = surface({ title: "Konto" },
    h("p", { class: "pl-muted", "data-key": "acc-identity", text: m.email || "" }),
    h("div", { class: "pl-actions", style: "margin-top:10px" }, button("Vom Cloud-Konto abmelden", { key: "acc-logout", onClick: () => run(cmd.logout()) }),
      m.hasClan ? button("↻ Gemeinsamen Stand prüfen", { key: "acc-refresh", title: "Prüft die neuesten gespeicherten Clanänderungen. Offene eigene Bearbeitungen bleiben geschützt.", onClick: () => run(cmd.refresh()) }) : null),
    h("p", { class: "pl-hint", text: "„Gemeinsamen Stand prüfen“ lädt neue gespeicherte Planänderungen, sofern keine eigene Bearbeitung offen ist. Clash-Spieler werden separat im Kader abgeglichen." }));

  const clanKind = c => (c.role === "owner" ? "Mein Clan" : c.role === "editor" ? "Gemeinsam · Vize" : "Gemeinsam · Beobachter");
  const roleLine = m.role === "owner" ? "Mein Clan · Besitzer" : m.role === "editor" ? "Gemeinsamer Clan · Vize (Bearbeiten)" : m.role === "viewer" ? "Gemeinsamer Clan · Beobachter (Lesen)" : "";
  const clans = surface({ title: "Meine Clans", flush: true },
    m.clans.length ? list(m.clans.map(c => row({ title: c.name, sub: `${c.tag || "ohne Tag"} · ${clanKind(c)}`, lead: "tools", key: "acc-clan:" + c.id,
      trail: c.id === m.clanId ? chip("Aktiv", "good", "check") : chip(ROLE_TXT[c.role] || "", roleTone(c.role)),
      onClick: c.id === m.clanId || m.busy ? null : () => run(cmd.selectClan(c.id)), ariaLabel: c.id === m.clanId ? null : `Zu ${c.name} wechseln` })))
      : h("p", { class: "pl-muted pl-inset", text: "Noch kein Clan verknüpft. Erstelle deinen eigenen Bereich oder gib einen Einladungscode ein." }),
    m.hasClan ? h("div", { class: "pl-inset" }, h("p", { class: "pl-muted", role: "status", "aria-live": "polite", "data-key": "acc-role", text: roleLine }),
      h("p", { class: "pl-hint", text: EXPLAIN }), sync, m.presence ? h("p", { class: "pl-hint", "aria-live": "polite", "data-key": "acc-presence", text: m.presence }) : null) : null);

  const alias = m.hasClan ? surface({ title: "Dein Anzeigename im Planer" }, h("div", { class: "pl-actions" },
    field({ label: "Dein Anzeigename im Planer", id: "acc-alias", value: form.alias ?? m.alias, placeholder: "z.B. Clanführer", key: "acc-alias", onInput: v => typed(f => ({ ...f, alias: v })) }),
    button("Speichern", { key: "acc-alias-save", onClick: async () => { const r = await run(cmd.saveAlias(live().alias ?? m.alias)); if (r.ok) setForm({ alias: null }); } }))) : null;

  const members = m.hasClan ? surface({ title: `Planer-Zugänge (${m.access.members.length})`, flush: true },
    h("p", { class: "pl-hint pl-inset" }, "Diese Personen können euren CWL-Planer öffnen. Die hier vergebenen Rechte gelten nur für diese App, nicht für die Ränge in Clash of Clans."),
    !m.access.ready ? h("p", { class: "pl-muted pl-inset", text: "Zugriffe werden geladen …" }) : m.access.members.length ? list(m.access.members.map(p => {
      const name = (p.name || ROLE_TXT[p.role] || "Clanmitglied") + (p.you ? " (du)" : "");
      const trail = p.canRemove ? h("span", { class: "pl-ctl" }, p.canChangeRole ? select("Berechtigung für " + name, "acc-role:" + p.userId, p.role, [["editor", "Vize · Bearbeiten"], ["viewer", "Beobachter · Lesen"]], v => run(cmd.changeRole(p.userId, v), "✓ Berechtigung geändert")) : null,
        button("Entfernen", { variant: "danger", key: "acc-remove:" + p.userId, onClick: () => run(cmd.removeMember(p.userId)) }))
        : h("span", { class: "pl-muted", text: p.role === "owner" ? "Besitzer · volle Rechte" : p.role === "editor" ? "Vize · bearbeiten" : "Beobachter · lesen" });
      return row({ title: name, lead: "user", trail, key: "acc-member:" + p.userId });
    })) : h("p", { class: "pl-muted pl-inset", text: "Noch keine Personen mit Zugriff." })) : null;

  const invites = m.hasClan && m.canInvite ? surface({ title: `Aktive Einladungslinks (${m.access.invites.length})`, flush: true },
    m.access.invites.length ? list(m.access.invites.map(i => {
      const title = (i.label ? i.label + " · " : "") + (i.reusable ? "Gruppenlink" : "Einmaliger Link") + " · " + (i.role === "editor" ? "Vize" : "Beobachter");
      const sub = (i.reusable ? "Beliebig viele Beitritte" + (i.useCount ? " · " + i.useCount + " beigetreten" : "") : "Einmalige Einladung") + (i.expiresAt ? " · gültig bis " + fmtDate(i.expiresAt) : " · gültig bis Widerruf") + (i.mine ? " · von dir" : " · anderer Clanführer");
      return row({ title, sub, lead: "link", key: "acc-invite:" + i.id, trail: i.canManage ? h("span", { class: "pl-ctl" },
        button("Link kopieren", { key: "acc-invite-copy:" + i.id, title: "Einladungslink " + (i.label || i.id) + " erneut kopieren", onClick: () => run(cmd.copyInvite(i.id)) }),
        i.reusable ? button("Bearbeiten", { key: "acc-invite-edit:" + i.id, onClick: () => run(cmd.editInvite(i.id)) }) : null,
        button("Widerrufen", { variant: "danger", key: "acc-invite-revoke:" + i.id, onClick: () => run(cmd.revokeInvite(i.id)) })) : null });
    })) : h("p", { class: "pl-muted pl-inset", text: "Keine offenen Einladungen." })) : null;

  const blocks = m.hasClan && m.canInvite ? surface({ title: `Entfernte & gesperrte Zugänge (${m.access.blocks.length})`, flush: true },
    h("p", { class: "pl-hint pl-inset" }, "Entfernen entzieht den Zugriff und macht vorherige Links für diese Person ungültig. Eine neue Einladung ist möglich. Bei einer dauerhaften Sperre ist jeder neue Beitritt bis zur Freigabe ausgeschlossen."),
    m.access.blocks.length ? list(m.access.blocks.map(b => row({ title: (b.permanent ? "Gesperrt: " : "Entfernt: ") + (b.name || "Unbekannte Person"), sub: b.permanent ? "Alle künftigen Einladungen gesperrt" : "Vorherige Einladungen ungültig", lead: "lock", key: "acc-block:" + b.userId,
      trail: b.canUndo ? button(b.permanent ? "Sperre aufheben" : "Frühere Links freigeben", { key: "acc-unblock:" + b.userId, onClick: () => run(cmd.unblock(b.userId)) }) : null })))
      : h("p", { class: "pl-muted pl-inset", text: "Keine entfernten oder gesperrten Zugänge." })) : null;

  const connect = surface({ title: "Mit einem Clan verbinden" }, h("p", { class: "pl-muted", text: "Für einen bestehenden Clan gibst du den Einladungscode ein. Für deinen eigenen Clan kannst du die Verbindung selbst erstellen." }),
    h("div", { class: "pl-stack", style: "margin-top:10px" },
      field({ label: "Einladungscode eingeben", id: "acc-join-code", value: form.join.code, placeholder: "Code vom Clanführer", key: "acc-join-code", onInput: v => typed(f => ({ ...f, join: { ...f.join, code: v } })), maxlength: 24 }),
      field({ label: "Dein Ingame-Name (für den Beitritt erforderlich)", id: "acc-join-name", value: form.join.name, placeholder: "Dein Name in Clash of Clans", key: "acc-join-name", hint: "Dieser Name wird den Clanführern bei deinen Berechtigungen angezeigt.", onInput: v => typed(f => ({ ...f, join: { ...f.join, name: v } })), maxlength: 60 }),
      h("div", { class: "pl-actions" }, button("Mit Code beitreten", { key: "acc-join", variant: "primary", onClick: async () => { const r = await run(cmd.join({ code: live().join.code, name: live().join.name })); if (r.ok) setForm({ join: { code: "", name: "" } }); } })),
      disclosure("acc-create-details", !m.hasClan, h("summary", { text: "Eigenen oder weiteren Clan hinzufügen" }),
        h("p", { class: "pl-hint", text: "Einmalig den Clash-Clan-Tag eingeben. Danach findest du den Clan oben unter „Meine Clans“." }),
        field({ label: "Clanname", id: "acc-create-name", value: form.create.name, placeholder: "z. B. Mein Clash-Clan", key: "acc-create-name", onInput: v => typed(f => ({ ...f, create: { ...f.create, name: v } })), maxlength: 100 }),
        field({ label: "Clash-Clan-Tag", id: "acc-create-tag", value: form.create.tag, placeholder: "z. B. #2P8YQ9J", key: "acc-create-tag", onInput: v => typed(f => ({ ...f, create: { ...f.create, tag: v } })) }),
        h("div", { class: "pl-actions", style: "margin-top:10px" }, button("Clan hinzufügen", { key: "acc-create", onClick: async () => { const r = await run(cmd.createClan({ name: live().create.name, tag: live().create.tag })); if (r.ok) setForm({ create: { name: "", tag: "" } }); } })))));

  const inv = form.invite;
  const share = m.hasClan && m.canInvite ? surface({ title: "Zugriff teilen" }, h("p", { class: "pl-muted", text: "Teile einen Link zum gemeinsamen CWL-Planer. Bestimme, wie lange er gilt und ob neue Personen nur lesen oder mitplanen dürfen." }),
    h("div", { class: "pl-stack", style: "margin-top:10px" },
      select("Einladung", "acc-invite-kind", inv.kind, [["reusable", "Gruppenlink · beliebig viele Beitritte"], ["single", "Einmaliger Link · 7 Tage"]], v => setForm({ invite: { ...live().invite, kind: v } })),
      inv.kind === "reusable" ? [field({ label: "Bezeichnung (optional)", id: "acc-invite-label", value: inv.label, placeholder: "z. B. Clan-Discord", key: "acc-invite-label", maxlength: 60, onInput: v => typed(f => ({ ...f, invite: { ...f.invite, label: v } })) }),
        select("Gültigkeit", "acc-invite-duration", inv.duration, [["never", "Bis zum Widerruf"], ["7d", "7 Tage"], ["24h", "24 Stunden"]], v => setForm({ invite: { ...live().invite, duration: v } }))] : null,
      select("Berechtigung für neue Mitglieder", "acc-invite-role", inv.role, [["viewer", "Beobachter – nur ansehen"], ["editor", "Vize – bearbeiten"]], v => setForm({ invite: { ...live().invite, role: v } })),
      h("div", { class: "pl-actions" }, button("Einladungslink erstellen", { key: "acc-invite-make", variant: "primary", onClick: () => { const i = live().invite; run(cmd.createInvite({ reusable: i.kind === "reusable", label: i.label, role: i.role, duration: i.duration })); } })),
      m.lastInvite ? h("div", { class: "pl-stack", "data-key": "acc-invite-out" }, h("p", { class: "pl-muted", role: "status", text: m.lastInvite.reusable ? "Gruppenlink erstellt · beliebig viele Beitritte während der eingestellten Gültigkeit. Link jetzt kopieren und teilen." : "Einmaliger Einladungslink erstellt · 7 Tage gültig. Link jetzt kopieren." }),
        h("div", { class: "pl-actions" }, button("Einladungslink kopieren", { key: "acc-invite-copy-new", onClick: () => run(cmd.copyNewInvite()) }))) : null,
      h("p", { class: "pl-hint", text: "Neue Einladungslinks findest du später unter „Aktive Einladungslinks“." }))) : null;

  const entry = e => disclosure("acc-audit:" + (e.key || e.who), false, h("summary", {}, h("b", { text: e.who }), h("span", { class: "pl-muted", text: " " + e.preview })), h("ul", {}, e.lines.map(l => h("li", { text: l }))));
  const audit = m.hasClan ? surface({ title: "Änderungsverlauf", cls: "pl-audit-section" }, h("p", { class: "pl-muted", text: "Planänderungen und Freigaben zuerst. Weitere Aktivitäten aufklappen." }),
    h("p", { class: "pl-hint", text: "Bis zu 150 Profilereignisse, die letzte gespeicherte Freigabe und für die Clanführung bis zu 40 Vorschläge." }),
    !m.audit || m.audit.empty ? h("p", { class: "pl-muted", text: m.audit ? "Noch keine gemeinsamen Änderungen." : "Noch keine Änderungen." }) : h("div", { class: "pl-stack", "data-key": "acc-audit" },
      m.audit.planning.length ? m.audit.planning.map(entry) : h("p", { class: "pl-hint", text: "In den zuletzt geladenen Einträgen sind keine konkreten Planänderungen belegt." }),
      m.audit.other.length ? disclosure("acc-audit-other", false, h("summary", { text: `Weitere Aktivitäten (${m.audit.other.length})` }), m.audit.other.map(entry)) : null,
      m.audit.unavailable ? h("p", { class: "pl-hint", text: "Freigaben oder Vorschlagsverlauf konnten nicht vollständig geladen werden." }) : null)) : null;

  const danger = m.hasClan ? surface({ title: "Erweiterte Zugriffsverwaltung" }, h("p", { class: "pl-muted", text: "Hier kannst du den gemeinsam genutzten Planer verlassen oder als Besitzer endgültig löschen. Beim Löschen gehen alle gemeinsamen Planungsdaten und Zugänge verloren." }),
    h("div", { class: "pl-actions", style: "margin-top:10px" }, m.role !== "owner" ? button("Planer verlassen", { key: "acc-leave", onClick: () => run(cmd.leaveClan()) }) : button("Gemeinsamen Planer endgültig löschen", { variant: "danger", key: "acc-delete", onClick: () => run(cmd.deleteClan()) }))) : null;

  page.append(h("div", { class: "pl-split" }, h("div", { class: "pl-stack" }, account, clans, alias, members, invites, blocks), h("div", { class: "pl-stack" }, share, connect, audit, danger)));
  return page;
}

/** Sign in / register, password reset and the new password after a reset link: same functions as the old login dialog. */
function authPanel(ctx, m, form, setForm, run, cmd) {
  const a = form.auth, now = () => ({ ...ACCOUNT_FORM().auth, ...ctx.state.accountForm?.auth });
  const set = patch => setForm({ auth: { ...now(), ...patch } });
  const type = patch => ctx.set(s => ({ accountForm: { ...ACCOUNT_FORM(), ...(s.accountForm || {}), auth: { ...ACCOUNT_FORM().auth, ...s.accountForm?.auth, ...patch } } }), "silent");
  if (m.recovery) {
    const save = async () => { const r = await run(cmd.recover({ password: now().newPw, confirm: now().newPw2 }), "✓ Passwort geändert. Bitte neu anmelden."); if (r.ok) set({ newPw: "", newPw2: "" }); };
    return surface({ title: "Neues Passwort festlegen" }, h("form", { class: "pl-stack", onSubmit: e => { e.preventDefault(); save(); } },
      h("p", { class: "pl-muted", text: "Dein Wiederherstellungslink wurde bestätigt. Vergib jetzt ein neues Passwort." }),
      field({ label: "Neues Passwort (mindestens 8 Zeichen)", id: "acc-new-pw", type: "password", value: a.newPw, key: "acc-new-pw", autocomplete: "new-password", onInput: v => type({ newPw: v }) }),
      field({ label: "Neues Passwort wiederholen", id: "acc-new-pw2", type: "password", value: a.newPw2, key: "acc-new-pw2", autocomplete: "new-password", onInput: v => type({ newPw2: v }) }),
      h("div", { class: "pl-actions" }, button("Passwort speichern", { variant: "primary", type: "submit", key: "acc-recover" }))));
  }
  if (m.forgot) {
    const send = () => run(cmd.forgotSend(now().forgotEmail || now().email));
    return surface({ title: "Passwort zurücksetzen" }, h("form", { class: "pl-stack", onSubmit: e => { e.preventDefault(); send(); } },
      h("p", { class: "pl-muted", text: "Gib die E-Mail-Adresse deines CWL-Kontos ein. Du erhältst einen Link, über den du ein neues Passwort festlegen kannst." }),
      field({ label: "E-Mail-Adresse", id: "acc-forgot-email", type: "email", value: a.forgotEmail || a.email, placeholder: "name@beispiel.at", key: "acc-forgot-email", autocomplete: "email", inputmode: "email", onInput: v => type({ forgotEmail: v }) }),
      h("div", { class: "pl-actions" }, button("Link anfordern", { variant: "primary", type: "submit", key: "acc-forgot-send" }), button("Zurück zur Anmeldung", { key: "acc-forgot-back", onClick: () => run(cmd.forgotBack()) })),
      m.resetSent ? h("p", { class: "pl-hint", role: "status", "data-key": "acc-reset-sent", text: "Falls zu dieser E-Mail-Adresse ein Konto besteht, wird ein Wiederherstellungslink gesendet. Bitte auch den Spamordner prüfen." }) : null));
  }
  const creds = () => { const c = now(); return { email: c.email, password: c.password, name: c.name }; };
  return surface({ title: "Anmelden oder registrieren" }, h("form", { class: "pl-stack", onSubmit: e => { e.preventDefault(); run(cmd.signIn(creds())).then(r => { if (r?.ok) set({ password: "" }); return r; }); } },
    m.invitePending ? banner({ title: "Einladung", text: "Du wurdest zu einem gemeinsamen Clan eingeladen. Melde dich an oder erstelle ein Konto. Nach der Anmeldung wirst du dem Clan hinzugefügt.", tone: "info" }) : null,
    m.invitePending ? field({ label: "Dein Ingame-Name für den Clan", id: "acc-auth-name", value: a.name, placeholder: "Dein Name in Clash of Clans", key: "acc-auth-name", maxlength: 60, autocomplete: "nickname", onInput: v => type({ name: v }) }) : null,
    field({ label: "E-Mail", id: "acc-email", type: "email", value: a.email, key: "acc-email", autocomplete: "email", onInput: v => type({ email: v }) }),
    field({ label: "Passwort (mindestens 8 Zeichen)", id: "acc-password", type: "password", value: a.password, key: "acc-password", autocomplete: "current-password", onInput: v => type({ password: v }) }),
    h("div", { class: "pl-actions" }, button("Anmelden", { variant: "primary", type: "submit", key: "acc-login" }), button("Registrieren", { key: "acc-signup", onClick: () => run(cmd.signUp(creds())).then(r => { if (r?.ok) set({ password: "" }); return r; }) }), button("Passwort vergessen?", { variant: "quiet", key: "acc-forgot", onClick: () => run(cmd.forgotOpen()) })),
    m.notice ? h("p", { class: "pl-hint", role: "status", "data-key": "acc-notice", text: m.notice }) : null,
    h("p", { class: "pl-hint", text: "Du kannst die App ohne Account weiter lokal nutzen. Nach dem Login gilt ausschließlich der gemeinsame Cloud-Stand; lokale Profile werden nicht automatisch hochgeladen." })));
}
