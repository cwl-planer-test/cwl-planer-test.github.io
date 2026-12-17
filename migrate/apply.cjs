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
const exists=psql(["-At","-c","select to_regclass('cwl_staging_pstthfgrkoklqstyftnx.applied_migrations') is not null"]).trim()==="t";
const rows=()=>exists?new Map(psql(["-At","-F","|","-c","select name,sha256 from cwl_staging_pstthfgrkoklqstyftnx.applied_migrations"]).split("\n").filter(Boolean).map(l=>l.split("|"))):new Map();
const done=rows();
for(const m of done.keys())if(!list.some(x=>x.name===m))say(`Hinweis: angewendete Migration ${m} fehlt im Paket (unkritisch, Historie)`);
const pending=[];
for(const m of list){
 const h=done.get(m.name);
 if(h&&h!==m.sha256)throw new Error(`ABGEBROCHEN: ${m.name} wurde nach Anwendung verändert (Prüfsumme). Neue Migration anlegen, nie alte ändern.`);
 if(h){say(`✓ ${m.name} bereits angewendet`);continue;}
 pending.push(m);say(`→ ${m.name} ${mode==="apply"?"wird angewendet":"wird im Probelauf geprüft"}`);
}
if(pending.length){
 // Ein Bündel, eine Transaktion: dry-run = echter Lauf mit Rollback, apply = derselbe Lauf mit Commit.
 const out=psql(["-f","-"],g.buildScript(pending,mode,dir));
 say(out.split("\n").filter(l=>l.trim()&&!/^(BEGIN|COMMIT|ROLLBACK|CREATE|REVOKE|INSERT)/.test(l)).join(" | ").slice(0,600));
 if(mode==="dry-run"){ // Beweis: nichts ist bestehen geblieben
  const after=rows();if(after.size!==done.size||(!exists&&psql(["-At","-c","select to_regclass('cwl_staging_pstthfgrkoklqstyftnx.applied_migrations') is not null"]).trim()==="t"))throw new Error("Probelauf hat Änderungen hinterlassen – abgebrochen");
 }
}
say(mode==="apply"?`Fertig: ${pending.length} Migration(en) atomar angewendet.`:`Probelauf bestanden (${pending.length} offen), vollständig zurückgerollt – nichts verändert.`);
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,"### TEST-Migrationen\n"+log.map(l=>"- "+l).join("\n")+"\n");
