// GENERIERT aus planner-ui/components/extension-list.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { surface, list, row, chip } from "./shell-c-ui.mjs?v=1.74.0";

/** List of registered extensions for the current role; null when there is none (the slot stays empty). */
export function extensionsSurface(ctx) {
  const entries = ctx.extensions.registry.visibleFor(ctx.state.role);
  if (!entries.length) return null;
  return surface({ title: "Erweiterungen", flush: true }, list(entries.map(e => row({
    title: e.label, sub: e.badge ? "Nur in dieser Testumgebung" : null, lead: e.icon, chevron: true, trail: e.badge ? chip(e.badge) : null,
    onClick: () => ctx.navigate("ext", e.id), key: "ext:" + e.id }))));
}
