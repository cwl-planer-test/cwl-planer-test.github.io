import "../../../cwl-planning-core.js";
import {createMemberRuleCommitHandler,memberRuleReleaseEnabled} from "./member-rule-commit-handler.mjs";
// v1.47.0: all six CI suites passed and the additive schema is installed.
// A deliberate release switch, never a bypass of the server-side guard.
// Explicit environment false (or an unexpected value) always disables it.
const RELEASE_ENABLED=true;
export default createMemberRuleCommitHandler({core:globalThis.CWLPlanningCore,settings:()=>({
 enabled:memberRuleReleaseEnabled(Deno.env.get("CWL_MEMBER_RULE_MERGE_ENABLED"),RELEASE_ENABLED),
 url:Deno.env.get("SUPABASE_URL"),anonKey:Deno.env.get("SUPABASE_ANON_KEY"),
 serviceKey:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),gameKey:Deno.env.get("COC_API_KEY")
})});
