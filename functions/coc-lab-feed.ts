// Nur Test-Projekt. Erzeugt von scripts/staging/functions/build.cjs, nicht von Hand ändern.
import handler from "./scripts/staging/lab/functions/coc-lab-feed/index.ts";
if(!(Deno.env.get("SUPABASE_URL")||"").startsWith("https://pstthfgrkoklqstyftnx."))throw Error("Nur für das Test-Projekt");
export default handler;
