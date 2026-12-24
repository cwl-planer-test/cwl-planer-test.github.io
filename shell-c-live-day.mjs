// GENERIERT aus planner-ui/components/live-day.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Live CWL part of one war-day card, natively in the shell: scoreboard, enemy town halls, Clash comparison of the lineup,
// and the day views (open attacks / our team / opponent / plan). Every text and number comes from the existing cwl-live module
// (`source.live`, model `CWLCloud.live.model`); the shell only renders it and calls the same copy-swaps action as the legacy button.
import { h, icon, append } from "./shell-dom.mjs?v=1.74.0";
import { chip, banner, button, iconButton } from "./shell-c-ui.mjs?v=1.74.0";
/** Append children; null/undefined/false are skipped (native Element.append would write the text "null"). */
const put = (el, ...kids) => append(el, kids);

const safeUrl = u => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);
const viewKey = d => String(d.warTag || d.day) + "|" + d.state;

/** Pure: the tab that is selected for a day (remembered choice if it still exists, else the phase default). */
export function liveSelectedView(state, d) {
  const w = d?.workspace;
  if (!w) return null;
  const want = state.liveView?.[viewKey(d)];
  return w.tabs.some(t => t.key === want) ? want : w.defaultView;
}

function badge(side) {
  const url = safeUrl(side.badge);
  const fallback = () => h("span", { class: "pl-live-badge pl-live-badge-ph", "aria-hidden": "true", text: "🛡️" });
  if (!url) return fallback();
  const img = h("img", { class: "pl-live-badge", src: url, alt: side.badgeAlt, loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.replaceWith(fallback()), { once: true });
  return img;
}

function attackRow(r) {
  return h("li", { class: "pl-tile pl-live-attack" + (r.attacked ? "" : " pending"), "data-attacked": String(r.attacked) },
    h("span", { class: "pl-live-result" },
      h("span", { class: "pl-live-stars" + (r.attacked ? "" : " none"), role: "img", "aria-label": r.starsLabel, text: r.starIcons }),
      h("span", { class: "pl-live-percent" + (r.attacked ? "" : " none"), text: r.percent })),
    h("span", { class: "pl-live-fight" },
      h("span", { class: "pl-live-player" }, h("span", { class: "pl-live-rh", text: r.player.rh }), h("b", { text: r.player.name })),
      r.attacked ? h("span", { class: "pl-live-target" }, h("span", { class: "pl-live-vs", text: "vs" }), h("span", { class: "pl-live-rh", text: r.target.rh }), h("span", { text: r.target.name }))
        : h("span", { class: "pl-live-pending-text", text: r.pendingText })));
}
const rosterRow = r => h("li", { class: "pl-tile pl-live-roster" }, h("span", { class: "pl-live-rh", text: r.rh }), h("span", { class: "pl-live-name", text: r.name }), h("span", { class: "pl-live-tag", text: r.tag }));

function teamList(team, { onlyPending = false } = {}) {
  const rows = onlyPending ? team.rows.filter(r => r.kind === "attack" && !r.attacked) : team.rows;
  if (!rows.length) return null;
  return h("ul", { class: "pl-live-list pl-tiles" }, rows.map(r => (r.kind === "attack" ? attackRow(r) : rosterRow(r))));
}

function reviewBlock(ctx, d) {
  const rv = d.review;
  if (!rv) return null;
  if (["pending", "stale", "unavailable"].includes(rv.kind)) return h("p", { class: "pl-live-review pl-muted", "data-kind": rv.kind, role: "status", text: rv.text });
  return h("div", { class: "pl-live-review", "data-kind": rv.kind },
    h("b", { class: "pl-live-review-head", text: rv.heading }),
    rv.kind === "changes" ? h("div", { class: "pl-live-swap" },
      h("span", { class: "pl-live-out", text: "↓ Raus: " + rv.out.join(", ") }), h("span", { class: "pl-live-in", text: "↑ Rein: " + rv.in.join(", ") })) : null,
    h("span", { class: "pl-hint pl-live-stamp", text: "Stand " + rv.stamp }),
    rv.completed ? h("span", { class: "pl-hint pl-live-completed", text: rv.completed.text }) : null,
    rv.copyLabel ? button(rv.copyLabel, { key: "live-copy:" + d.day, iconName: "share", onClick: () => ctx.source.live.copySwaps(d.day) }) : null);
}

/** Our score is green while we lead and red while we trail; level or unknown stays neutral. */
export function lead(ownScore, enemyScore) {
  const [own, foe] = [ownScore, enemyScore].map(v => (/^\d+$/.test(String(v ?? "")) ? Number(v) : NaN));
  return own > foe ? "ahead" : own < foe ? "behind" : null;
}

/** The live part of the card of day `day`, or null when the app has nothing for it (no clan, postseason, no CWL data). */
export function liveDaySection(ctx, day) {
  const { state } = ctx, live = state.live, d = live?.mode === "live" ? live.days?.[day] : null;
  if (!d) return null;
  if (!d.available) return h("section", { class: "pl-live-day pl-live-wait", "data-day": String(day) }, h("span", { class: "pl-eyebrow", text: "CWL-Gegner" }), " ", h("span", { class: "pl-muted", text: d.text }));
  const sb = d.scoreboard, w = d.workspace, sel = liveSelectedView(state, d);
  const side = s => h("span", { class: "pl-live-side" }, badge(s), h("span", { class: "pl-live-side-label", text: s.label }), h("b", { class: "pl-live-clan", text: s.name }));
  const sec = h("section", { class: "pl-live-day", "data-day": String(day), "data-state": d.state, "aria-label": "CWL-Stand Tag " + day });
  // Two groups: the war itself and what is still to do. Side by side on wide screens, one below the other on the phone.
  const info = h("div", { class: "pl-live-info" }), work = h("div", { class: "pl-live-work" });
  sec.append(info);
  put(info,
    h("div", { class: "pl-live-head" }, h("span", { class: "pl-eyebrow", text: d.title }), chip(d.stateLabel, d.stateOk ? "good" : "gold")),
    h("div", { class: "pl-live-board", role: "group", "aria-label": sb.aria },
      side(sb.own),
      h("span", { class: "pl-live-mid" }, h("span", { class: "pl-live-score", "aria-hidden": "true" }, h("b", { "data-lead": lead(sb.ownScore, sb.enemyScore), text: sb.ownScore }), h("i", { text: ":" }), h("b", { text: sb.enemyScore })), h("span", { class: "pl-hint", text: sb.caption })),
      side(sb.enemy)),
    sb.destruction ? h("p", { class: "pl-hint pl-live-destruction", text: "Zerstörung: " + sb.destruction.own + " : " + sb.destruction.enemy }) : null,
    h("p", { class: "pl-live-halls", "aria-label": "Rathausverteilung der gegnerischen Aufstellung" }, h("span", { class: "pl-hint", text: "Gegner-Aufstellung" }),
      d.enemyHalls.map(x => h("span", { class: "pl-live-hall" }, x.label + " ", h("b", { text: "×" + x.count })))),
    reviewBlock(ctx, d),
    h("p", { class: "pl-hint pl-live-status", text: d.statusLine }));
  if (!w) { // unknown phase: show both sides without tabs
    for (const t of [d.teams.own, d.teams.enemy]) put(sec, h("details", { class: "pl-live-team", "data-key": `live-team:${day}:${t.title}` }, h("summary", {}, h("span", { text: t.title }), h("span", { class: "pl-hint", text: t.summary })), teamList(t) || h("p", { class: "pl-muted", text: t.empty || "" })));
    return sec;
  }
  const tabs = h("div", { class: "pl-seg pl-live-tabs", role: "group", "aria-label": "Kriegstag-Ansicht" });
  for (const t of w.tabs) put(tabs, h("button", { type: "button", "aria-pressed": String(t.key === sel), "data-key": `live-tab:${day}:${t.key}`, "data-live-view": t.key,
    onClick: () => ctx.set(s => ({ liveView: { ...(s.liveView || {}), [viewKey(d)]: t.key } })), text: t.label }));
  sec.append(work);
  put(work, w.counts ? h("p", { class: "pl-live-counts" }, w.counts.map(c => h("span", {}, c.label + " ", h("b", { text: c.value })))) : null, tabs, h("p", { class: "pl-hint pl-live-note", role: "status", text: w.notes[sel] || "" }));
  if (sel === "own" || sel === "enemy") {
    const t = sel === "own" ? d.teams.own : d.teams.enemy;
    put(work, h("div", { class: "pl-live-team", "data-team": sel, "aria-label": t.title }, h("p", { class: "pl-live-team-head" }, h("b", { text: t.title }), h("span", { class: "pl-hint", text: t.summary })), teamList(t) || h("p", { class: "pl-muted pl-live-empty", text: t.empty || "" })));
  } else if (sel === "open") {
    put(work, teamList(d.teams.own, { onlyPending: true }) || h("p", { class: "pl-muted pl-live-empty", text: w.emptyOpen }));
  }
  return sec;
}

export const tagKey = t => String(t || "").trim().toUpperCase().replace(/^#?/, "#");
const swapKey = (day, tag) => day + "|" + tag;

/** Plan lineup of a day in Clash order with the comparison marks of the existing app (already in Clash / out with replacements).
 *  `items` = [{ tag, li }] of the planned players, `tileFor(tag)` = the full tile of any other known player (same values as everywhere); without a Clash comparison the planned order stays. Incoming candidates are
 *  not shown as chips: they appear in the list of the player who leaves (as in the existing page). */
export function clashLineupItems(ctx, day, items, tileFor = () => null) {
  const { state } = ctx, d = state.live?.mode === "live" ? state.live.days?.[day] : null, c = d?.available ? d.clash : null;
  if (!c) return items.map(x => x.li);
  const byTag = new Map(items.map(x => [tagKey(x.tag), x.li])), out = [];
  for (const v of c.visible) {
    if (v.kind === "present") { const li = byTag.get(tagKey(v.tag)); if (li) { li.classList.add("pl-live-present"); put(li, h("span", { class: "pl-live-state", text: v.label })); out.push(li); } }
    else out.push(...exitItem(ctx, day, v, c, tileFor));
  }
  return out;
}

/* The replacement list is a small window over the tiles (as in the existing page): nothing moves, one window at a time. It belongs to the state, so new Clash data keep it open. */
let openSwap = null, swapPlace = null;
function closeSwap(focus = false) {
  const w = openSwap;
  if (!w) return;
  openSwap = swapPlace = null;
  // Taken out directly instead of re-rendering: a tap beside the window still reaches the button it hit.
  w.ctx.set(s => (s.liveSwap === w.key ? { liveSwap: null } : {}), "silent");
  w.panel.remove(); w.li.classList.remove("swapping"); w.toggle.setAttribute("aria-expanded", "false");
  if (focus) w.toggle.focus({ preventScroll: true });
}
let swapListening = false;
function listenForClose() {
  if (swapListening) return;
  swapListening = true;
  const gone = () => !openSwap || !openSwap.panel.isConnected;
  // pointerup, not pointerdown: scrolling the page with a finger does not close the window
  document.addEventListener("pointerup", e => { if (!gone() && !openSwap.panel.contains(e.target) && !openSwap.toggle.contains(e.target)) closeSwap(); }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !gone() && !document.querySelector("dialog[open]")) { e.preventDefault(); closeSwap(true); } }, true);
}
/** Below the tile, or above it where that side has more room; the choice stays while the window is open. Phones use the full width of the lineup. */
function placeSwap(li, panel, key) {
  const list = li.parentElement?.getBoundingClientRect(), r = li.getBoundingClientRect();
  if (!list?.width) return;
  const width = list.width < 560 ? list.width : Math.min(list.width, Math.max(480, r.width * 2 + 10));
  panel.style.width = width + "px";
  panel.style.left = Math.min(r.left - list.left, list.width - width) + "px";
  if (swapPlace?.key !== key) {
    const nav = document.querySelector(".pl-bottomnav")?.getBoundingClientRect(), floor = nav?.height ? nav.top : innerHeight, head = document.querySelector(".pl-header")?.getBoundingClientRect().bottom || 0;
    const below = floor - r.bottom - 14, above = r.top - head - 14, up = panel.scrollHeight > below && above > below;
    swapPlace = { key, up, max: Math.max(240, Math.min(520, up ? above : below)) };
  }
  panel.style.top = swapPlace.up ? "auto" : r.bottom - list.top + 8 + "px";
  panel.style.bottom = swapPlace.up ? list.bottom - r.top + 8 + "px" : "auto";
  panel.style.maxHeight = swapPlace.max + "px";
}

function exitItem(ctx, day, v, c, tileFor) {
  const key = swapKey(day, v.tag), open = ctx.state.liveSwap === key;
  const simple = x => h("li", { class: "pl-tile" }, h("span", { class: "pl-row-title", text: x.name }), h("span", { class: "pl-th", text: x.rh }));
  const full = x => { const card = (x.tag && tileFor(x.tag)) || simple(x); card.classList.remove("pl-tile-fold"); return card; }; // inside the window always with all values
  // The player keeps their own tile with all values, outlined red; the whole tile opens the list of incoming players.
  const toggle = h("button", { type: "button", class: "pl-live-exit-btn", "aria-haspopup": "dialog", "aria-expanded": String(open), "aria-label": v.aria, "data-key": `live-exit:${day}:${v.tag}`,
    onClick: () => { if (toggle.getAttribute("aria-expanded") === "true") closeSwap(); else ctx.set({ liveSwap: key }); } });
  const li = tileFor(v.tag) || simple(v);
  li.classList.add("pl-live-exit"); li.classList.toggle("swapping", open); li.dataset.tag = v.tag;
  put(li, h("span", { class: "pl-live-state out", text: v.label }), toggle);
  if (!open) return [li];
  const leaving = full(v); // phone: the small tile shows only the most important values, the window all of them for comparison
  leaving.classList.add("pl-live-leaving"); leaving.querySelector(".pl-row-title").prepend(h("span", { class: "pl-live-out", text: "↓ Raus: " }));
  // its own entry of the list (taken out of the flow), so the rules of the small phone tile do not reach the cards in it
  const panel = h("li", { class: "pl-live-swap-panel", role: "dialog", "aria-label": c.swap.heading, "data-key": `live-swap:${day}:${v.tag}` },
    h("ul", { class: "pl-tiles pl-live-leaving-list" }, leaving),
    h("div", { class: "pl-live-swap-head" }, h("b", { text: c.swap.heading }), iconButton("close", "Wechselanzeige schließen", { onClick: () => closeSwap(true) })),
    h("ul", { class: "pl-tiles" }, c.swap.cards.map(x => { const card = full(x); card.classList.add("pl-live-incoming"); put(card, h("span", { class: "pl-live-state in", text: x.label })); return card; })),
    h("p", { class: "pl-hint", text: c.swap.hint }));
  openSwap = { ctx, key, li, panel, toggle };
  listenForClose();
  new ResizeObserver(() => placeSwap(li, panel, key)).observe(li);
  return [li, panel];
}
