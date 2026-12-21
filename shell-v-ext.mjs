// GENERIERT aus planner-ui/views/ext.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, button, chip } from "./shell-c-ui.mjs?v=1.74.0";

export function renderExtension(ctx) {
  const { state } = ctx, id = state.sub, ext = id ? ctx.extensions.registry.get(id) : null;
  const page = h("div", { class: "pl-page", "data-key": "ext-page" });
  const back = button("Zurück", { variant: "quiet", iconName: "back", key: "ext-back", onClick: () => ctx.navigate(state.variant === "A" ? "mehr" : "einstellungen") });
  if (!ext) {
    page.append(surface({ title: "Erweiterung nicht verfügbar" }, h("p", { class: "pl-muted", text: "Diese Erweiterung ist in dieser Umgebung nicht installiert." }), h("div", { class: "pl-actions" }, back)));
    return page;
  }
  if (!ext.roles.includes(state.role)) {
    page.append(surface({ title: ext.label }, h("p", { class: "pl-muted", text: "Für deine Rolle ist diese Erweiterung nicht freigegeben." }), h("div", { class: "pl-actions" }, back)));
    return page;
  }
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Erweiterung" }), h("h1", { text: ext.label }), ext.badge ? chip(ext.badge) : null), back));
  page.append(ctx.extensions.host.show(ext, ctx.extensions.makeCtx));
  return page;
}
