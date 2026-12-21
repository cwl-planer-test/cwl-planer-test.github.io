// GENERIERT aus planner-ui/components/notification-dialog.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Notifications of the header bell: the latest relevant clan changes (other members' changes, released plan, proposals), with the
// filter "Handlungsbedarf", read markers per entry and "Sichtbare als gelesen". Model, texts and commands come from the existing app
// (`source.notifications`, same module as the dialog of the existing page); the shell only renders them. Nothing is stored here.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { openDialog, button, chip, segmented } from "./shell-c-ui.mjs?v=1.74.0";

const SILENT = new Set(["unavailable"]);
const fmt = at => { const d = new Date(at); return Number.isFinite(d.getTime()) ? d.toLocaleString("de-AT", { dateStyle: "short", timeStyle: "short" }) : ""; };

/** Pure: what the dialog shows for a model (used by the dialog and testable without a browser). */
export function notificationView(m) {
  return { filters: [{ value: "all", label: "Alle" }, { value: "action", label: "Handlungsbedarf" }], note: m.note, empty: m.entries.length ? null : m.empty,
    entries: m.entries.map(e => ({ ...e, time: fmt(e.at), label: e.action ? "Freigabe prüfen" : null })), markAllEnabled: m.markAllEnabled };
}

export function openNotificationDialog(ctx) {
  const api = ctx.source.notifications;
  if (!api || !ctx.state.notifications?.available) { ctx.toast("Benachrichtigungen gibt es nur im Cloud-Clan."); return null; }
  const body = h("div", { class: "pl-stack pl-notify", "data-key": "notify-body" });
  const run = res => { if (res && !res.ok && !SILENT.has(res.reason)) ctx.toast(ctx.commandMessage(res.reason)); return res; };
  let dlg = null;
  const render = () => {
    const m = api.model();
    if (!m.available) { dlg?.close(); return; } // scope lost (clan or account changed): nothing of the old clan stays on screen
    const v = notificationView(m), focusKey = body.contains(document.activeElement) ? document.activeElement?.dataset?.key : null;
    body.replaceChildren(
      segmented(v.filters, m.filter, f => run(api.setFilter(f)), { label: "Meldungen filtern", key: "notify-filter", role: "group" }),
      h("p", { class: "pl-hint", "data-key": "notify-note", text: v.note }),
      v.empty ? h("p", { class: "pl-muted", "data-key": "notify-empty", text: v.empty })
        : h("ul", { class: "pl-list pl-notify-list", "data-key": "notify-list" }, v.entries.map(e => h("li", { class: "pl-notify-item", "data-unread": String(e.unread), "data-key": "notify:" + e.key },
            h("div", { class: "pl-notify-head" }, h("b", { text: e.who }), h("time", { datetime: e.at, text: e.time }), e.unread ? chip("neu", "gold") : null),
            e.label ? h("p", { class: "pl-notify-action", text: e.label }) : null,
            h("ul", {}, e.lines.map(l => h("li", { text: l }))),
            e.unread ? button("Gelesen", { key: "notify-read:" + e.key, onClick: () => run(api.markRead([e.key])) }) : null))),
      h("div", { class: "pl-actions" },
        button("Sichtbare als gelesen", { key: "notify-mark-all", disabled: !v.markAllEnabled, onClick: () => run(api.markVisible()) }),
        button("Änderungslog öffnen", { key: "notify-audit", onClick: () => { dlg?.close(); ctx.navigate("clan-konto"); requestAnimationFrame(() => setTimeout(() => document.querySelector("#app-shell-root .pl-audit-section")?.scrollIntoView?.({ block: "start" }), 60)); } })));
    if (focusKey) (body.querySelector(`[data-key="${CSS.escape(focusKey)}"]`) || body.querySelector('[data-key="notify-mark-all"]:not([disabled])') || body.querySelector("button"))?.focus({ preventScroll: true });
  };
  const off = api.subscribe(render);
  render();
  dlg = openDialog({ title: "Benachrichtigungen", body, onClose: off });
  return dlg;
}
