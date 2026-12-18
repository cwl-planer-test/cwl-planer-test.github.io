"use strict";
// Reine Schutzfunktionen für den TEST-Migrationsrunner (keine Netzwerk-/DB-Zugriffe).
const crypto=require("node:crypto"),fs=require("node:fs"),path=require("node:path");
const TEST_REF="pstthfgrkoklqstyftnx",LIVE_REF="yjldnvfwposfwmzmcsow";
const NAME=/^\d{4}_[a-z0-9_]+\.sql$/;
const DENY=[[/yjldnvfwposfwmzmcsow/i,"Produktions-Projektreferenz"],[/\b(create|alter|drop)\s+role\b/i,"Rollenänderung"],
 [/\bdrop\s+(database|schema\s+public)\b/i,"zerstörerische DDL"],[/\bpg_terminate_backend\b/i,"Backend-Abbruch"],
 [/^\s*(begin|commit|rollback|start\s+transaction)\s*;/im,"eigene Transaktionssteuerung (würde den Dry-Run-Rollback aushebeln)"],
 [/sb_secret_|eyJhbGciOi/,"Schlüsselmaterial"],[/\bcopy\b[^;]*\b(program|to\s+'\/)/i,"Server-Dateizugriff"]];
function checkDbUrl(raw){
 let u;try{u=new URL(raw);}catch{throw new Error("TEST_DB_URL ist keine gültige Verbindungs-URL");}
 if(!/^postgres(ql)?:$/.test(u.protocol))throw new Error("TEST_DB_URL: nur postgres(ql)://");
 const hay=decodeURIComponent(u.username)+"@"+u.hostname;
 if(hay.includes(LIVE_REF))throw new Error("ABGEBROCHEN: Verbindung verweist auf das Produktionsprojekt");
 const direct=u.hostname===`db.${TEST_REF}.supabase.co`;
 const pooler=decodeURIComponent(u.username)===`postgres.${TEST_REF}`&&/\.pooler\.supabase\.com$/.test(u.hostname);
 if(!direct&&!pooler)throw new Error("ABGEBROCHEN: Verbindung gehört nicht eindeutig zum Test-Projekt "+TEST_REF);
 if(u.pathname!=="/postgres")throw new Error("TEST_DB_URL: Datenbank muss 'postgres' sein");
 return {host:u.hostname,kind:direct?"direct":"pooler"};
}
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
function loadManifest(dir){
 const mf=JSON.parse(fs.readFileSync(path.join(dir,"manifest.json"),"utf8"));
 if(mf.project!==TEST_REF)throw new Error("Manifest gehört nicht zum Test-Projekt");
 if(!Array.isArray(mf.migrations)||!mf.migrations.length)throw new Error("Manifest leer");
 const seen=new Set();let prev="";
 const out=mf.migrations.map(m=>{
  if(!NAME.test(m.name)||seen.has(m.name)||m.name<=prev)throw new Error("Ungültige/ungeordnete Migration "+m.name);
  seen.add(m.name);prev=m.name;
  if(!/^[0-9a-f]{64}$/.test(m.sha256))throw new Error("Ungültige Prüfsumme "+m.name);
  const body=fs.readFileSync(path.join(dir,m.name));
  if(sha(body)!==m.sha256)throw new Error("Prüfsumme weicht ab: "+m.name);
  const text=body.toString("utf8");
  for(const [re,why] of DENY)if(re.test(text))throw new Error(`Migration ${m.name} abgelehnt (${why})`);
  if(!/cwl_staging_pstthfgrkoklqstyftnx/.test(text))throw new Error(`Migration ${m.name} ohne Staging-Marker-Schutz`);
  return {name:m.name,sha256:m.sha256};
 });
 const files=fs.readdirSync(dir).filter(f=>f.endsWith(".sql"));
 for(const f of files)if(!seen.has(f))throw new Error("Datei nicht im Manifest: "+f);
 return out;
}
// Erzeugt das psql-Skript für alle noch offenen Migrationen in EINER Transaktion (Bündel):
// dry-run endet mit rollback (nichts bleibt bestehen), apply mit commit. Fehler => psql bricht ab => Rollback.
function buildScript(pending,mode,dir){
 if(!["dry-run","apply"].includes(mode))throw new Error("Modus: dry-run|apply");
 const s=["\\set ON_ERROR_STOP on","begin;",
  "create table if not exists cwl_staging_pstthfgrkoklqstyftnx.applied_migrations(name text primary key,sha256 text not null check(sha256~'^[0-9a-f]{64}$'),applied_at timestamptz not null default now());",
  "revoke all on cwl_staging_pstthfgrkoklqstyftnx.applied_migrations from public,anon,authenticated,service_role;"];
 for(const m of pending){
  if(!NAME.test(m.name)||!/^[0-9a-f]{64}$/.test(m.sha256))throw new Error("Ungültige Migration");
  s.push(`\\echo >>> ${m.name}`,`\\i ${path.join(dir,m.name)}`,
   `insert into cwl_staging_pstthfgrkoklqstyftnx.applied_migrations(name,sha256) values('${m.name}','${m.sha256}');`);
 }
 s.push("select 'in Transaktion erfasst: '||count(*) as pruefung from cwl_staging_pstthfgrkoklqstyftnx.applied_migrations;");
 s.push(mode==="apply"?"commit;":"rollback;");
 return s.join("\n")+"\n";
}
module.exports={buildScript,TEST_REF,LIVE_REF,checkDbUrl,loadManifest,sha,NAME};
