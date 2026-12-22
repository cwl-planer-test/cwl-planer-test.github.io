// GENERIERT aus planner-ui/components/invite-welcome.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Invitation dialog (native): shows the state of the existing app's invitation flow (CWLCloud.account model.invite) and drives the same
// functions (join, sign in / register for an invitation, discard). Closing the dialog discards the pending invitation, like the old one.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { button, field, openDialog, keepEmailField } from "./shell-c-ui.mjs?v=1.74.0";

let dlg = null, bodyEl = null, local = { mode: null, email: "", password: "" }, closing = false;

export function syncInviteDialog(ctx) {
  const src = ctx.source.account; if (!src) return;
  const inv = src.model().invite;
  if (!inv?.open) { if (dlg) { closing = true; dlg.close(); } return; }
  if (!dlg) {
    local = { mode: null, email: "", password: "" }; closing = false; bodyEl = h("div", { class: "pl-stack", "data-key": "invite-body" });
    dlg = openDialog({ title: inv.title || "Du wurdest eingeladen", body: bodyEl, labelledBy: "pl-invite-title", onClose: () => { const discard = !closing; dlg = null; bodyEl = null; closing = false; if (discard) src.commands.inviteClose(); } });
  }
  const active = document.activeElement, key = active && bodyEl.contains(active) ? active.getAttribute("data-key") : null, caret = key && "selectionStart" in active ? active.selectionStart : null;
  dlg.querySelector("#pl-invite-title").textContent = inv.title || "Du wurdest eingeladen";
  bodyEl.replaceChildren(...render(ctx, src, inv));
  if (key) { let el = [...bodyEl.querySelectorAll("[data-key]")].find(e => e.getAttribute("data-key") === key); if (el) { el = keepEmailField(el, active); el.focus({ preventScroll: true }); if (caret !== null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch { /* not a text field */ } } }
}

function render(ctx, src, inv) {
  const rerender = () => syncInviteDialog(ctx), cmd = src.commands, out = [];
  out.push(h("span", { class: "pl-eyebrow", text: "Einladung zum CWL-Planer" }), h("p", { class: "pl-muted", "data-key": "invite-intro", text: inv.intro }));
  if (inv.role) out.push(h("p", { class: "pl-chip gold", "data-key": "invite-role", text: inv.role }));
  if (inv.error) out.push(h("p", { class: "pl-hint " + (inv.errorIsError ? "err" : ""), role: inv.errorIsError ? "alert" : "status", "data-key": "invite-error", text: inv.error }));
  if (inv.ready) {
    out.push(field({ label: "Dein Name im Planer", id: "pl-invite-name", value: inv.name, placeholder: "So sehen dich die anderen Mitplaner", key: "invite-name", maxlength: 60, onInput: v => cmd.inviteName(v), hint: "Dieser Name wird den anderen Personen mit Zugriff angezeigt." }));
    if (inv.signedIn) out.push(h("div", { class: "pl-actions" }, button("Beitreten", { variant: "primary", key: "invite-join", disabled: inv.busy, onClick: () => cmd.inviteJoin() })));
    else if (!local.mode) out.push(h("p", { class: "pl-hint", text: "Zum Beitreten benötigst du ein kostenloses CWL-Planer-Konto." }),
      h("div", { class: "pl-actions" }, button("Anmelden", { variant: "primary", key: "invite-login", onClick: () => { local.mode = "login"; rerender(); } }), button("Konto erstellen", { key: "invite-signup", onClick: () => { local.mode = "signup"; rerender(); } })));
    else {
      const submit = () => cmd.inviteAuth({ mode: local.mode, email: local.email, password: local.password });
      out.push(h("form", { class: "pl-stack", onSubmit: e => { e.preventDefault(); submit(); } }, h("h3", { text: local.mode === "signup" ? "Konto erstellen" : "Anmelden" }),
        field({ label: "E-Mail-Adresse", id: "pl-invite-email", type: "email", value: local.email, key: "invite-email", autocomplete: "email", onInput: v => { local.email = v; } }),
        field({ label: "Passwort", id: "pl-invite-pw", type: "password", value: local.password, key: "invite-password", autocomplete: local.mode === "signup" ? "new-password" : "current-password", onInput: v => { local.password = v; } }),
        h("div", { class: "pl-actions" }, button(local.mode === "signup" ? "Konto erstellen" : "Anmelden", { variant: "primary", key: "invite-auth-submit", type: "submit", disabled: inv.busy }), button("Andere Option wählen", { variant: "quiet", key: "invite-auth-back", onClick: () => { local.mode = null; rerender(); } }))));
    }
  }
  out.push(h("p", { class: "pl-hint", text: "Der Link gibt Zugriff auf den gemeinsamen Planer, nicht auf deinen Clash-of-Clans-Account." }));
  return out;
}
