// GENERIERT aus planner-ui/components/live-overview.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Overview of the running CWL, natively in the shell: attack notices (open in the last hour / confirmed missed), the missed-attack
// review with the owner's decisions and verified pauses, jump buttons to the current war and the preparation.
// Texts, rules and buttons come from the existing cwl-live module (`source.live`); the shell only renders them and calls the same
// actions as the buttons of the plan page. Owner decisions and pauses ask for confirmation in the existing dialog (also in the shell).
import { h, append } from "./shell-dom.mjs?v=1.74.0";
import { button, surface, banner } from "./shell-c-ui.mjs?v=1.74.0";
/** Append children; null/undefined/false are skipped (native Element.append would write the text "null"). */
const put = (el, ...kids) => append(el, kids);

/** A jump leads to the war day itself: the day bar moves to the top, its card follows directly below (on phones it would otherwise start out of view). */
const showDay = () => requestAnimationFrame(() => document.querySelector(".pl-app .pl-planbar")?.scrollIntoView({ block: "start" }));

/** The overview card at the top of the plan page, or null when there is nothing to show (no live CWL, postseason). */
export function liveOverview(ctx) {
  const { state } = ctx, live = state.live;
  if (live?.mode === "empty" && live.offlineReason) return banner({ title: "CWL-Daten", text: live.offlineReason, tone: "warn", iconName: "alert" });
  const o = live?.mode === "live" ? live.overview : null;
  if (!o) return null;
  const api = ctx.source.live, body = h("div", { class: "pl-stack pl-live-overview", "data-key": "live-overview" });
  const jumps = o.jumps.filter(j => j.visible);
  put(body, h("div", { class: "pl-live-ov-line" }, h("p", { class: "pl-muted pl-live-ov-status", text: o.status }),
    jumps.length ? h("div", { class: "pl-actions pl-live-jumps" }, jumps.map(j => button(j.label, { key: "live-jump:" + j.phase, onClick: () => { ctx.set({ selectedDay: j.day }); showDay(); } }))) : null));
  const a = o.attention;
  if (a) put(body, h("div", { class: "pl-live-attention", "data-kind": a.kind, "data-acknowledged": a.acknowledged ? "true" : null, role: "status" },
    h("b", { text: a.headline }), a.names ? h("span", { class: "pl-live-attention-names", text: a.names }) : null, h("span", { class: "pl-hint", text: a.note }),
    a.action ? button(a.action.label, { key: "live-ack", variant: a.action.kind === "ack" ? "primary" : "", onClick: () => (a.action.kind === "reset" ? api.resetAck(a.key) : api.ack(a.key)) }) : null));
  const r = o.review;
  if (r) {
    const rows = r.rows.length ? r.rows.map(x => h("li", { class: "pl-live-miss", "data-tag": x.tag },
      h("b", { text: x.name + " " }), h("span", { class: "pl-live-tag", text: x.tag }), h("span", { class: "pl-muted", text: x.message }),
      x.protectedDays ? h("span", { class: "pl-hint", text: "Geschützt: " + x.protectedDays }) : null,
      x.constraints ? h("span", { class: "pl-hint", text: "Regeln beachten: " + x.constraints }) : null,
      x.decision ? h("span", { class: "pl-hint", text: x.decision }) : null,
      x.history ? h("details", { class: "pl-live-history", "data-key": `live-history:${x.tag}` }, h("summary", { text: x.history.summary }), h("ul", {}, x.history.items.map(t => h("li", { text: t })))) : null,
      x.actions.length ? h("div", { class: "pl-actions" }, x.actions.map(b => button(b.label, { key: `live-decide:${x.tag}:${b.action}`, onClick: () => api.decide(x.tag, b.action) }))) : null,
      x.apply.length ? h("div", { class: "pl-actions" }, x.apply.map(b => button(b.label, { key: `live-pause:${x.tag}:${b.day}`, variant: "primary", onClick: () => api.pause(x.tag, b.day) }))) : null))
      : [h("li", { class: "pl-muted", text: r.empty })];
    const det = h("details", { class: "pl-live-review-box", "data-key": "live-miss-review", open: r.open }, h("summary", { text: r.summary }), h("p", { class: "pl-hint", text: r.intro }), h("ul", { class: "pl-live-list" }, rows));
    det.addEventListener("toggle", () => { if (det.open !== r.open) api.setMissOpen(det.open); });
    put(body, r.dayChoices ? h("div", { class: "pl-seg", role: "group", "aria-label": "Bestätigten CWL-Tag auswählen" }, r.dayChoices.map(c => h("button", { type: "button", "aria-pressed": String(c.pressed), "data-key": "live-miss-day:" + c.day, onClick: () => api.selectMissDay(c.day), text: "Tag " + c.day }))) : null, det);
  }
  return surface({ title: o.title }, body);
}
