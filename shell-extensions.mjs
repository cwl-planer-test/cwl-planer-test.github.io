// GENERIERT aus planner-ui/extensions.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Neutral extension point of the shell (no knowledge of any concrete extension, e.g. the TEST lab).
// Contract (docs/APP_SHELL_EXTENSIONS.md): an extension registers itself, the shell never imports it by name.
//   window.CWLShellExtensions.register({ id, label, group:"more", icon?, badge?, roles?, mount(container, ctx) })
// mount may return a cleanup function (or a promise of one). Without registrations nothing is shown.
import { iconNames } from "./shell-dom.mjs?v=1.74.0";
const ID = /^[a-z][a-z0-9-]{1,40}$/;
export const EXTENSION_ROLES = Object.freeze(["owner", "editor", "viewer", "guest"]);
export const DEFAULT_EXTENSION_ROLES = Object.freeze(["owner", "editor", "viewer"]);

function normalize(def) {
  const bad = why => ({ ok: false, why });
  if (!def || typeof def !== "object") return bad("definition");
  if (typeof def.id !== "string" || !ID.test(def.id)) return bad("id");
  if (typeof def.label !== "string" || !def.label.trim() || def.label.trim().length > 40) return bad("label");
  if (def.group !== undefined && def.group !== "more") return bad("group");
  if (typeof def.mount !== "function") return bad("mount");
  if (def.icon !== undefined && (typeof def.icon !== "string" || def.icon.length > 20)) return bad("icon");
  if (def.badge !== undefined && (typeof def.badge !== "string" || !def.badge.trim() || def.badge.length > 8)) return bad("badge");
  let roles = DEFAULT_EXTENSION_ROLES;
  if (def.roles !== undefined) {
    if (!Array.isArray(def.roles) || !def.roles.length || def.roles.some(r => !EXTENSION_ROLES.includes(r))) return bad("roles");
    roles = [...new Set(def.roles)];
  }
  return { ok: true, ext: Object.freeze({ id: def.id, label: def.label.trim(), group: "more", icon: iconNames.includes(def.icon) ? def.icon : "more", badge: def.badge ? def.badge.trim() : null, roles: Object.freeze(roles), mount: def.mount }) };
}

/** Creates (once) the registry on `win`; registrations made earlier via win.CWLShellExtensionQueue are replayed. */
export function installRegistry(win = globalThis) {
  if (win.CWLShellExtensions && win.CWLShellExtensions.__shell === true) return win.CWLShellExtensions;
  const queue = Array.isArray(win.CWLShellExtensionQueue) ? win.CWLShellExtensionQueue.splice(0) : [];
  const items = new Map(), listeners = new Set();
  const api = {
    __shell: true,
    /** Returns true when registered; invalid or duplicate registrations are ignored (never throws, never overrides). */
    register(def) {
      const r = normalize(def);
      if (!r.ok) { try { console.warn("Erweiterung abgelehnt (" + r.why + ")"); } catch { /* no console */ } return false; }
      if (items.has(r.ext.id)) { try { console.warn("Erweiterung bereits registriert: " + r.ext.id); } catch { /* no console */ } return false; }
      items.set(r.ext.id, r.ext);
      for (const fn of [...listeners]) { try { fn(); } catch { /* a listener must not break registration */ } }
      return true;
    },
    list: () => [...items.values()],
    get: id => items.get(id) || null,
    visibleFor: role => [...items.values()].filter(e => e.roles.includes(role)),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  win.CWLShellExtensions = api;
  for (const def of queue) api.register(def);
  return api;
}

/** One mounted extension at a time. The container survives re-renders of the shell; cleanup runs when the route is left. */
export function createExtensionHost(doc = globalThis.document) {
  let current = null;
  const fail = (el, e) => { try { console.warn("Erweiterung konnte nicht geladen werden:", e && e.message || e); } catch { /* no console */ } el.replaceChildren(Object.assign(doc.createElement("p"), { className: "pl-muted", textContent: "Diese Erweiterung konnte nicht geladen werden. Der Rest der App ist nicht betroffen." })); };
  return {
    get activeId() { return current ? current.id : null; },
    show(ext, makeCtx) {
      if (current && current.id === ext.id) return current.el;
      this.leave();
      const el = doc.createElement("div");
      el.className = "pl-ext-host";
      el.setAttribute("data-ext", ext.id);
      const entry = { id: ext.id, el, cleanup: null };
      current = entry;
      try {
        const r = ext.mount(el, makeCtx());
        Promise.resolve(r).then(fn => { if (typeof fn !== "function") return; if (current === entry) entry.cleanup = fn; else { try { fn(); } catch { /* ignore */ } } }).catch(e => fail(el, e));
      } catch (e) { fail(el, e); }
      return el;
    },
    leave() {
      if (!current) return;
      const c = current; current = null;
      try { if (c.cleanup) c.cleanup(); } catch { /* cleanup errors never break navigation */ }
    },
  };
}
