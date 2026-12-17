"use strict";
// TEST-Migrationsrunner. Nur Test-Supabase. Aufruf: node apply.cjs <migrationsordner> [dry-run|apply]
// Verbindung ausschließlich aus Umgebungsvariable TEST_DB_URL (GitHub-Environment-Secret). Nichts davon wird ausgegeben.
const {spawnSync}=require("node:child_process"),fs=require("node:fs"),path=require("node:path");
const g=require("./guard.cjs");
const dir=path.resolve(process.argv[2]||"migrations"),mode=process.argv[3]||"dry-run";
if(!["dry-run","apply"].includes(mode))throw new Error("Modus: dry-run|apply");
const url=process.env.TEST_DB_URL;if(!url)throw new Error("TEST_DB_URL fehlt (Environment-Secret staging-test)");
const t=g.checkDbUrl(url);const list=g.loadManifest(dir);
const psql=(args,input)=>{const r=spawnSync("psql",[url,"-X","-q","-v","ON_ERROR_STOP=1",...args],{encoding:"utf8",env:{...process.env,PGCONNECT_TIMEOUT:"20"},input});
 if(r.status!==0)throw new Error("psql fehlgeschlagen: "+String(r.stderr||"").replaceAll(url,"[URL]").slice(0,1500));return r.stdout;};
const log=[];const say=s=>{console.log(s);log.push(s);};
say(`Ziel: Test-Projekt ${g.TEST_REF} (${t.kind}); Modus ${mode}; ${list.length} Migration(en) im Paket`);
// Serverseitig erneut prüfen: Staging-Marker muss existieren, sonst Abbruch (Produktion hat ihn nicht).
const mk=psql(["-At","-c","select to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is not null"]).trim();
if(mk!=="t")throw new Error("ABGEBROCHEN: Staging-Marker fehlt – das ist nicht das Test-Projekt");
psql(["-c","create table if not exists cwl_staging_pstthfgrkoklqstyftnx.applied_migrations(name text primary key,sha256 text not null check(sha256~'^[0-9a-f]{64}$'),applied_at timestamptz not null default now()); revoke all on cwl_staging_pstthfgrkoklqstyftnx.applied_migrations from public,anon,authenticated,service_role;"]);
const done=new Map(psql(["-At","-F","|","-c","select name,sha256 from cwl_staging_pstthfgrkoklqstyftnx.applied_migrations"]).split("\n").filter(Boolean).map(l=>l.split("|")));
for(const m of done.keys())if(!list.some(x=>x.name===m))say(`Hinweis: angewendete Migration ${m} fehlt im Paket (unkritisch, Historie)`);
let applied=0;
for(const m of list){
 const h=done.get(m.name);
 if(h&&h!==m.sha256)throw new Error(`ABGEBROCHEN: ${m.name} wurde nach Anwendung verändert (Prüfsumme). Neue Migration anlegen, nie alte ändern.`);
 if(h){say(`✓ ${m.name} bereits angewendet`);continue;}
 if(mode==="dry-run"){say(`→ ${m.name} würde angewendet (Trockenlauf)`);continue;}
 psql(["--single-transaction","-f",path.join(dir,m.name),"-c",`insert into cwl_staging_pstthfgrkoklqstyftnx.applied_migrations(name,sha256) values('${m.name}','${m.sha256}')`]);
 say(`✔ ${m.name} angewendet`);applied++;
}
say(mode==="apply"?`Fertig: ${applied} neu angewendet.`:"Trockenlauf beendet, nichts verändert (außer Tabelle applied_migrations).");
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,"### TEST-Migrationen\n"+log.map(l=>"- "+l).join("\n")+"\n");
