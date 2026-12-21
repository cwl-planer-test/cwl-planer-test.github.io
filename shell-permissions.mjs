// GENERIERT aus planner-ui/permissions.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Role -> capability matrix for the UI. This only decides what is SHOWN or LOCKED; the database (RLS)
// stays the authority for every write. Guests never get a cloud workspace.
export const ROLES = Object.freeze(["guest", "viewer", "editor", "owner"]);
export const ROLE_LABEL = Object.freeze({ guest: "Gast", viewer: "Beobachter", editor: "Vize", owner: "Eigentümer" });

const MATRIX = Object.freeze({
  planDraft:        ["guest", "viewer", "editor", "owner"], // temporary plan in the own browser or shared plan view
  planEdit:         ["editor", "owner"],
  kaderEdit:        ["guest", "editor", "owner"],           // guests edit only their local draft
  statsPrivate:     ["viewer", "editor", "owner"],
  clanTools:        ["editor", "owner"],
  clanAdmin:        ["owner"],
  shareAccess:      ["owner"],
  transferOwner:    ["owner"],
  backup:           ["owner"],
  manualApiRefresh: ["editor", "owner"],
  accountWorkspace: ["viewer", "editor", "owner"],  // has a signed-in account/cloud workspace; NOT a write right (see planEdit/kaderEdit)
});

export const can = (role, capability) => Boolean(MATRIX[capability]?.includes(role));
export const capabilities = Object.freeze(Object.keys(MATRIX));

/** Short, concrete reason shown next to a locked feature (never a vague "not available"). */
export function lockReason(role, capability) {
  if (can(role, capability)) return null;
  if (role === "guest") return "Mit Konto und verbundenem Clan verfügbar.";
  if (capability === "clanAdmin" || capability === "shareAccess" || capability === "transferOwner" || capability === "backup") return "Nur für den Eigentümer des Clans.";
  if (capability === "clanTools" || capability === "planEdit" || capability === "manualApiRefresh") return "Für Vize und Eigentümer.";
  return "Mit deiner Rolle nicht verfügbar.";
}

/**
 * Released plan (existing app: planIsLocked / reviewLockedForVize): while the owner has released the plan, Vize cannot lock,
 * edit or unlock played days, change the CWL size/days or delete members directly; roster/rule changes go through the existing
 * proposal flow (NOT rebuilt in the shell, taken over unchanged at integration). The owner is never blocked.
 */
/**
 * The local profile of the existing app (no cloud workspace, `localProfile`) is edited fully, exactly like in the existing app.
 * Guests who looked up a foreign clan keep their locks: that draft is not a profile of their own.
 */
export const canPlanEdit = state => can(state.role, "planEdit") || Boolean(state.localProfile && state.role === "guest");
export const planEditable = state => canPlanEdit(state) && !(state.planLocked && state.role !== "owner");
