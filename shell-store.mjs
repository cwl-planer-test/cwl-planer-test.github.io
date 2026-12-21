// GENERIERT aus planner-ui/store.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Minimal state container. UI state only; domain data enters through adapters.
export function createStore(initial, derive) {
  // `derive(state)` returns extra fields that must follow from other fields (e.g. effective nav variant from role).
  const settle = s => (derive ? { ...s, ...derive(s) } : s);
  let state = settle({ ...initial });
  const subs = new Set();
  return {
    get: () => state,
    /** set(patch|fn, "silent") updates state without notifying (e.g. keystrokes that must not re-render). */
    set(patch, mode) {
      const next = typeof patch === "function" ? patch(state) : patch;
      state = settle({ ...state, ...next });
      if (mode !== "silent") for (const fn of [...subs]) fn(state);
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
