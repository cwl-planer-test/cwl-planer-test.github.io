// TEST-Labor: hält den eigenen Spiegel-/Praxisclan mit aktuellen Clash-Daten auf Stand. Nur im Test-Supabase deployen.
// Zwei Auslöser: die geöffnete Test-App (Nutzer-JWT, verlängert die Frist) und der befristete Zeitplan (signiert).
// Gesammelt wird mit dem regulären Collector; scripts/staging/functions/build.cjs beschränkt ihn auf Clans mit laufender Frist.
import collector from "../../../../../supabase/functions/coc-stats-collector/index.ts";
import {hasCronHeaders,verifyIndependentCron} from "../../../../../supabase/functions/coc-stats-collector/collector-cron-auth.mjs";
import {collectRanked} from "../../../../../supabase/functions/coc-ranked-collector/collect.mjs";
const CORS={"Access-Control-Allow-Origin":"https://cwl-planer-test.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const json=(b:unknown,s=200)=>Response.json(b,{status:s,headers:CORS});
export function createFeedHandler(env:(n:string)=>string|undefined=n=>Deno.env.get(n)){
 return async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
  if(req.method!=="POST")return json({ok:false,error:"method"},405);
  const url=env("SUPABASE_URL")||"",anon=env("SUPABASE_ANON_KEY")||"",service=env("SUPABASE_SERVICE_ROLE_KEY")||"",gameKey=env("COC_API_KEY")||"";
  if(!/^https:\/\/pstthfgrkoklqstyftnx\.supabase\.co$/.test(url))return json({ok:false,error:"falsches Projekt"},500);
  if(!anon||!service||!gameKey)return json({ok:false,error:"nicht konfiguriert"},503);
  const rpc=async(name:string,body:unknown,key=service,bearer=service)=>{
   const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+bearer,"Content-Type":"application/json"},
    body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error("db_"+r.status);
   const text=await r.text();return text?JSON.parse(text):null;
  };
  let status:any=null;
  if(hasCronHeaders(req)){
   if(!await verifyIndependentCron(req,{url,key:service}))return json({ok:false,error:"unauthorized"},401);
  }else{
   const jwt=(req.headers.get("authorization")||"").replace(/^Bearer /i,"");let clan="";
   try{clan=String((await req.json()).clanId||"")}catch{}
   if(!jwt||!/^[a-f0-9-]{36}$/.test(clan))return json({ok:false,error:"clanId"},400);
   try{status=await rpc("cwl_lab_feed_touch",{p_clan:clan},anon,jwt)}catch{return json({ok:false,error:"kein eigener echter Clan"},403)}
  }
  let run:any;try{run=await rpc("cwl_lab_feed_begin",{})}catch{return json({ok:false,error:"Speicher nicht erreichbar",status},503)}
  if(!run)return json({ok:true,ran:false,status});
  const summary:any={full:run.full===true};let ok=true;const started=Date.now();
  try{
   if(run.full){
    const r=await collector.fetch(new Request(url+"/functions/v1/coc-stats-collector",{method:"POST",body:"{}",
     headers:{"Content-Type":"application/json","X-CWL-Collector-Cron-At":String(run.at),"X-CWL-Collector-Cron-Signature":run.signature}}));
    const b:any=await r.json().catch(()=>({}));ok=r.ok;
    Object.assign(summary,{wars:b.observedWars,members:b.tenureObservedProfiles,rollovers:b.seasonRollovers});
    if(!ok)summary.error=String(b.error||"Clash-Daten unvollständig").slice(0,120);
   }
   const read=async(path:string)=>{try{const r=await fetch("https://cocproxy.royaleapi.dev/v1"+path,{headers:{Authorization:"Bearer "+gameKey,Accept:"application/json"},
     redirect:"error",signal:AbortSignal.timeout(5000)});return{status:r.status,body:r.ok?await r.json():null}}catch{return{status:0,body:null}}};
   // Nach einem langen Kriegsabruf wartet Ranked auf den nächsten Lauf (Laufzeitgrenze der Function).
   if(Date.now()-started<45000)try{const k:any=await collectRanked({rpc,read});summary.ranked=k.status==="idle"?0:k.successful}catch{summary.ranked=null}
  }catch{ok=false;summary.error="Abruf abgebrochen"}
  try{await rpc("cwl_lab_feed_finish",{p_run:run.run,p_ok:ok,p_summary:summary})}catch{/* Sperre läuft nach 3 Minuten ab. */}
  return json({ok,ran:true,summary,status});
 };
}
export default {fetch:createFeedHandler()};
