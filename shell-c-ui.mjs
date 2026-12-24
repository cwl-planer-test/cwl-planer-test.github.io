// GENERIERT aus planner-ui/components/ui.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Reusable presentation components. They take plain data + callbacks and contain NO planning/statistics logic.
import { h, icon, append } from "./shell-dom.mjs?v=1.74.0";

export const button = (label, { onClick, variant = "", iconName = null, disabled = false, key = null, title = null, type = "button" } = {}) =>
  h("button", { class: "pl-btn " + variant, type, onClick, disabled, "data-key": key, title, "aria-disabled": disabled ? "true" : null }, iconName ? icon(iconName) : null, h("span", { text: label }));

export const iconButton = (iconName, label, { onClick, key = null, expanded = null, badge = null } = {}) =>
  h("button", { class: "pl-iconbtn", type: "button", onClick, "aria-label": label, title: label, "data-key": key, "aria-expanded": expanded === null ? null : String(expanded), "aria-haspopup": expanded === null ? null : "true" }, icon(iconName), badge);

/** Small mark inside a player tile. Colour only where it means something: done (good), missed (bad), unclear (warn). */
export const pill = (text, tone = null, attrs = {}) => h("span", { ...attrs, class: "pl-pill" + (attrs.class ? " " + attrs.class : ""), "data-tone": tone }, text);

/** Phones show compact player tiles: the most important values, a tap opens the rest. */
export const compactTiles = () => globalThis.matchMedia?.("(max-width: 599px)").matches === true;

/** Town hall with its picture, same source and limits as the existing page; a picture that cannot be loaded disappears and the level stays.
 * Only inside the real app: the standalone prototype never calls outside hosts. */
export function thBadge(level) {
  const th = Number(level), known = Number.isInteger(th) && th >= 1;
  return h("span", { class: "pl-th", title: known ? "Rathausstufe " + th : "Rathausstufe unbekannt" },
    known && th <= 19 && globalThis.CWLLegacy ? h("img", { class: "pl-th-icon", width: "20", height: "20", loading: "lazy", decoding: "async", alt: "", src: `https://assets.clashk.ing/buildings/home-village/town_hall/level_${th}.webp`, onError: e => e.target.remove() }) : null,
    "RH " + (known ? th : "–"));
}

/** One line about the environment (only set on the test site), so expected failures there do not read as defects. */
export const environmentHint = ctx => { const text = ctx.source.environmentNotice?.(); return text ? h("p", { class: "pl-hint", "data-key": "env-notice", text }) : null; };

/** "1 ausgeführt" / "Ausgeführt 1" for a pill: in a very narrow tile the word gives way to a tick, for screen readers it stays. */
export const donePill = text => { const m = /^(.*?)(\d+)(.*)$/.exec(text); return m ? h("span", { class: "pl-done" }, h("span", { class: "pl-word", text: m[1] }), m[2], h("span", { class: "pl-word", text: m[3] })) : text; };

export const chip = (text, tone = "", iconName = null) => h("span", { class: "pl-chip " + tone }, iconName ? icon(iconName) : null, text);

export function surface({ title = null, actions = null, flush = false, spot = false, cls = "" } = {}, ...children) {
  const el = h("section", { class: "pl-surface" + (flush ? " pl-flush" : "") + (spot ? " pl-spot" : "") + (cls ? " " + cls : "") });
  if (title || actions) el.append(h("div", { class: "pl-sechead" }, title ? h("h2", { text: title }) : h("span"), actions));
  append(el, children);
  return el;
}

/** One row: optional lead icon, title + sub, trailing node. Becomes a <button> when onClick is given. */
export function row({ title, sub = null, lead = null, trail = null, onClick = null, locked = false, key = null, chevron = false, ariaLabel = null }) {
  const main = h("span", { class: "pl-row-main" }, h("span", { class: "pl-row-title", text: title }), sub ? h("span", { class: "pl-row-sub", text: sub }) : null);
  const kids = [lead ? icon(lead, "pl-lead") : null, main, trail, locked ? icon("lock", "pl-lockmark") : null, chevron ? icon("chevron", "pl-chev") : null];
  if (onClick) return h("button", { class: "pl-row" + (locked ? " pl-locked" : ""), type: "button", onClick, "data-key": key, "aria-label": ariaLabel }, kids);
  return h("div", { class: "pl-row" + (locked ? " pl-locked" : ""), "data-key": key }, kids);
}
export const list = (items, cls = "") => h("ul", { class: "pl-list " + cls }, items.map(i => h("li", {}, i)));

export function segmented(options, value, onChange, { label, key = "seg", role = "tablist" } = {}) {
  const el = h("div", { class: "pl-seg", role, "aria-label": label || null });
  for (const o of options) {
    const sel = o.value === value;
    el.append(h("button", { type: "button", role: role === "tablist" ? "tab" : null, "aria-selected": role === "tablist" ? String(sel) : null, "aria-pressed": role === "tablist" ? null : String(sel),
      "data-key": `${key}:${o.value}`, onClick: () => onChange(o.value), text: o.label }));
  }
  return el;
}

/** Browsers expose no caret position for e-mail fields, so a re-render would put the caret at the start. Keeping the
 *  element that is being typed into keeps caret, selection and keyboard. Its handlers stay bound, so they have to
 *  write through functional updates. */
export function keepEmailField(fresh, old) {
  if (!old || old === fresh || old.type !== "email" || fresh.type !== "email" || old.value !== fresh.value) return fresh;
  old.disabled = fresh.disabled;
  fresh.replaceWith(old);
  return old;
}

export function field({ label, id, type = "text", value = "", placeholder = "", hint = null, error = null, onInput = null, key = null, autocomplete = "off", inputmode = null, maxlength = null }) {
  const input = h("input", { class: "pl-input", id, type, value, placeholder, autocomplete, inputmode, maxlength, "data-key": key || id, "aria-invalid": error ? "true" : null, "aria-describedby": (hint || error) ? id + "-hint" : null });
  input.value = value;
  if (onInput) input.addEventListener("input", () => onInput(input.value, input));
  return h("div", { class: "pl-field" }, h("label", { for: id, text: label }), input, (hint || error) ? h("span", { class: "pl-hint" + (error ? " err" : ""), id: id + "-hint", text: error || hint, role: error ? "alert" : null }) : null);
}

export function check(label, checked, onChange, { disabled = false, key = null, ariaLabel = null } = {}) {
  const input = h("input", { type: "checkbox", disabled, "data-key": key, "aria-label": ariaLabel || label });
  input.checked = !!checked;
  input.addEventListener("change", () => onChange(input.checked));
  return h("label", { class: "pl-check" }, input, h("span", { text: label }));
}

export const meter = (ratio, cls = "") => h("div", { class: "pl-meter " + cls, role: "presentation" }, h("i", { style: `width:${Math.max(0, Math.min(1, ratio)) * 100}%` }));

/* ----- States: loading / error / empty / locked ----- */
export const loadingState = (lines = 4) => h("div", { class: "pl-surface", role: "status", "aria-live": "polite", "aria-busy": "true" },
  h("span", { class: "pl-sr", text: "Wird geladen" }), ...Array.from({ length: lines }, (_, i) => h("div", { class: "pl-skel", style: `height:${i === 0 ? 22 : 14}px;width:${[48, 92, 78, 64][i % 4]}%;margin:${i ? 12 : 0}px 0 0` })));

export const errorState = ({ title, message, onRetry = null }) => h("div", { class: "pl-surface pl-state err", role: "alert" }, icon("alert"), h("h2", { text: title }), h("p", { text: message }), onRetry ? button("Erneut versuchen", { onClick: onRetry, iconName: "refresh", key: "retry" }) : null);

export const emptyState = ({ title, message, action = null, iconName = "info" }) => h("div", { class: "pl-surface pl-state" }, icon(iconName), h("h2", { text: title }), h("p", { text: message }), action);

export const lockedPanel = ({ title, reason, cta = null }) => h("div", { class: "pl-lockbox", role: "note" }, icon("lock"), h("div", { style: "flex:1;min-width:0" }, h("b", { text: title }), h("span", { text: reason })), cta);

export const banner = ({ title, text, tone = "", iconName = "info", actions = null }) => h("div", { class: "pl-banner " + tone, role: "note" }, icon(iconName), h("div", { style: "flex:1;min-width:0" }, h("b", { text: title }), text ? h("span", { text }) : null, actions ? h("div", { class: "pl-actions", style: "margin-top:10px" }, actions) : null));

/* ----- Dialog: native <dialog>, focus trap and Escape by the platform, restores focus on close.
   side: next to the list on wide screens (the list stays visible), a normal dialog on phones ----- */
export function openDialog({ title, body, wide = false, side = false, onClose = null, labelledBy = "pl-dialog-title" }) {
  const returnFocus = document.activeElement;
  const dlg = h("dialog", { class: "pl-dialog" + (wide ? " pl-wide" : "") + (side ? " pl-side" : ""), "aria-labelledby": labelledBy });
  const closeBtn = iconButton("close", "Schließen", { onClick: () => dlg.close() });
  dlg.append(h("div", { class: "pl-dialog-head" }, h("h2", { id: labelledBy, text: title }), closeBtn), h("div", { class: "pl-dialog-body" }, body));
  dlg.addEventListener("close", () => { dlg.remove(); onClose?.(); if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); });
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

/* ----- Popover anchored under a button, closes on outside click / Escape ----- */
export function openPopover(anchor, content, { align = "right", onClose = null, label = null, keepFocus = () => true } = {}) {
  const pop = h("div", { class: "pl-pop", role: "dialog", "aria-label": label }, content);
  const host = anchor.closest(".pl-header-in") || document.body;
  host.style.position = "relative";
  host.append(pop);
  const a = anchor.getBoundingClientRect(), hb = host.getBoundingClientRect();
  pop.style.top = (a.bottom - hb.top + 6) + "px";
  const place = () => {
    const w = pop.offsetWidth;
    let left = align === "right" ? a.right - hb.left - w : a.left - hb.left;
    left = Math.max(8 - hb.left + Math.min(hb.left, 0), Math.min(left, innerWidth - hb.left - w - 8));
    pop.style.left = left + "px";
  };
  place();
  // No room below (phone, low on the page): above the button, if it fits there.
  const nav = document.querySelector(".pl-bottomnav")?.getBoundingClientRect(), floor = nav?.height ? nav.top : innerHeight, ht = pop.offsetHeight;
  if (a.bottom + 6 + ht > floor - 8 && a.top - 6 - ht > 8) pop.style.top = (a.top - hb.top - 6 - ht) + "px";
  anchor.setAttribute("aria-expanded", "true");
  const close = () => { pop.remove(); anchor.setAttribute("aria-expanded", "false"); document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", esc, true); if (keepFocus()) anchor.focus({ preventScroll: true }); onClose?.(); };
  const outside = e => { if (!pop.contains(e.target) && !anchor.contains(e.target)) { close(); } };
  const esc = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", esc, true);
  return { close, el: pop };
}

/** Small "i": a tap opens the explanation and keeps it open, a mouse sees it while pointing at it. `content(close)` builds the text when needed. */
export function infoButton(label, content, { key = null } = {}) {
  let pop = null, pinned = false, timer = null;
  const btn = h("button", { class: "pl-info", type: "button", "aria-label": label, "aria-haspopup": "dialog", "aria-expanded": "false", "data-key": key }, icon("info"));
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const leave = () => later(() => { if (!pinned) pop?.close(); }, 250);
  const open = () => {
    if (pop || !btn.isConnected) return;
    pop = openPopover(btn, content(() => pop?.close()), { align: "left", label, keepFocus: () => pinned, onClose: () => { pop = null; pinned = false; } });
    pop.el.addEventListener("pointerenter", () => clearTimeout(timer));
    pop.el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") leave(); });
  };
  btn.addEventListener("click", () => { clearTimeout(timer); if (pop && pinned) { pop.close(); return; } open(); pinned = true; });
  // The explanation hangs at the end of the page: Tab goes from the i to its button and from there back to the i.
  btn.addEventListener("keydown", e => {
    const inner = e.key === "Tab" && !e.shiftKey && pop?.el.querySelector("button");
    if (!inner) return;
    e.preventDefault(); inner.focus();
    inner.addEventListener("keydown", k => { if (k.key === "Tab") { k.preventDefault(); pop?.close(); btn.focus({ preventScroll: true }); } });
  });
  btn.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") later(open, 150); });
  btn.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") leave(); });
  return btn;
}

/** Pointer spotlight for .pl-spot elements (cosmetic; skipped for touch and reduced motion). */
export function enableSpotlight(root) {
  if (matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) return;
  root.addEventListener("pointermove", e => {
    const el = e.target.closest?.(".pl-spot");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", (e.clientX - r.left) + "px");
    el.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });
}

/** A source part that is not connected yet. Honest instead of "empty"/"0": says so and points to the existing app. */
export const isUnwired = (source, part) => Array.isArray(source?.unwired) && source.unwired.includes(part);
export const unwiredNote = (what, href) => h("div", { class: "pl-stack pl-inset", role: "note", "data-key": "unwired" },
  h("p", { class: "pl-muted", text: `${what} ist in der neuen Oberfläche noch nicht angebunden. Die Werte sind nicht leer, sie werden hier nur noch nicht angezeigt.` }),
  h("div", { class: "pl-actions" }, h("a", { class: "pl-btn", href, "data-key": "unwired-open" }, icon("link"), h("span", { text: "In der bestehenden App öffnen" }))));
