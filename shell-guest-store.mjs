// GENERIERT aus planner-ui/guest-store.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Browser-local guest draft (decision 18.12., #356): persists across sessions in THIS browser only.
// No cloud sync, no guest backup/export, no automatic transfer into an account, explicit reset only.
// It uses its OWN key. The old Offline-Planer data (`cwl_planer_mobile_v9`) and every cloud key are never read or written here.
export const GUEST_STORAGE_KEY = "cwl_planer_guest_v1";
export const GUEST_SCHEMA_VERSION = 1;
export const MAX_GUEST_BYTES = 400 * 1024;
const SIZES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

import { getRules } from "./shell-plan-adapter.mjs?v=1.74.0";
const str = (v, n) => String(v ?? "").slice(0, n);
function cleanMember(m) {
  if (!m || typeof m !== "object" || !m.id) return null;
  return {
    id: str(m.id, 40), name: str(m.name || "Spieler", 40), playerTag: m.playerTag ? str(m.playerTag, 16) : "",
    townHall: Number.isInteger(m.townHall) && m.townHall >= 1 && m.townHall <= 30 ? m.townHall : null,
    participating: m.participating !== false, fixed: Boolean(m.fixed),
    priority: Number.isFinite(m.priority) ? Math.max(-10, Math.min(10, m.priority)) : 0,
    threeStar: getRules().STRENGTH_KEYS.includes(m.threeStar) ? m.threeStar : "unknown",
    statuses: Array.isArray(m.statuses) && m.statuses.length === 7 ? m.statuses.map(s => str(s, 12)) : Array(7).fill("auto"),
    clanRole: ["leader", "coLeader", "admin", "member"].includes(m.clanRole) ? m.clanRole : "member",
  };
}

/** Only these fields are ever stored. A season size is kept only if it was confirmed by a source. */
export function toStoredDraft({ clan, members, cwl, source, loadedAt }) {
  return {
    v: GUEST_SCHEMA_VERSION, source: source === "legacy" ? "legacy" : "tag",
    clan: { tag: str(clan?.tag, 16), name: str(clan?.name, 80) },
    members: (members || []).map(cleanMember).filter(Boolean).slice(0, 80),
    cwl: cwl?.sizeConfirmed && SIZES.includes(cwl.size) ? { sizeConfirmed: true, size: cwl.size } : { sizeConfirmed: false, size: null },
    loadedAt: Number.isFinite(loadedAt) ? loadedAt : null,
  };
}

export function createGuestStore({ storage = globalThis.localStorage, now = () => Date.now() } = {}) {
  let blockedByNewer = false;
  const fail = reason => ({ ok: false, reason });
  return {
    key: GUEST_STORAGE_KEY,
    /** -> {status:'empty'} | {status:'ok', draft, savedAt} | {status:'corrupt'|'newer'|'unavailable'} */
    read() {
      let raw;
      try { raw = storage.getItem(GUEST_STORAGE_KEY); } catch { return { status: "unavailable" }; }
      if (raw === null || raw === undefined) return { status: "empty" };
      let obj;
      try { obj = JSON.parse(raw); } catch { return { status: "corrupt" }; }
      if (!obj || typeof obj !== "object") return { status: "corrupt" };
      if (Number(obj.v) > GUEST_SCHEMA_VERSION) { blockedByNewer = true; return { status: "newer" }; } // never overwrite a newer format
      if (Number(obj.v) !== GUEST_SCHEMA_VERSION || !obj.clan?.name || !Array.isArray(obj.members)) return { status: "corrupt" };
      const draft = toStoredDraft({ ...obj, members: obj.members });
      if (!draft.members.length) return { status: "corrupt" };
      return { status: "ok", draft, savedAt: Number.isFinite(obj.savedAt) ? obj.savedAt : null };
    },
    write(input) {
      if (blockedByNewer) return fail("newer_blocked");
      const draft = toStoredDraft(input);
      const text = JSON.stringify({ ...draft, savedAt: now() });
      if (text.length > MAX_GUEST_BYTES) return fail("too_large");
      try { storage.setItem(GUEST_STORAGE_KEY, text); } catch (e) { return fail(/quota/i.test(String(e?.name) + String(e?.message)) ? "quota" : "unavailable"); }
      // Report success only if the value is really readable afterwards (some browsers drop writes without an error).
      let back; try { back = storage.getItem(GUEST_STORAGE_KEY); } catch { return fail("unavailable"); }
      if (back !== text) return fail("unavailable");
      return { ok: true, savedAt: JSON.parse(text).savedAt };
    },
    /** Explicit reset only (user action). Also clears a blocked/corrupt entry. Success only if the entry is verifiably gone. */
    clear() {
      try { storage.removeItem(GUEST_STORAGE_KEY); } catch { return fail("clear_failed"); }
      let left; try { left = storage.getItem(GUEST_STORAGE_KEY); } catch { return fail("clear_failed"); }
      if (left !== null && left !== undefined) return fail("clear_failed");
      blockedByNewer = false;
      return { ok: true };
    },
  };
}
