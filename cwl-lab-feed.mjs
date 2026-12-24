// Nur im TEST-Bundle (scripts/staging/build.cjs): hält den geöffneten eigenen Clan mit Clash-Daten auf Stand.
// Benutzung = App sichtbar geöffnet, Clan gewählt oder darin getippt. Ein liegengelassener Tab meldet nichts und verlängert
// die Frist nicht. Ob abgerufen wird, entscheidet der Server (coc-lab-feed). Schalter und Zurücksetzen: TEST-Labor.
const TOUCH=5*60e3,NOTE="Testseite, unabhängig von Live. ";
const stamp=t=>{const d=new Date(t),today=d.toDateString()===new Date().toDateString();
 return d.toLocaleString("de-DE",today?{hour:"2-digit",minute:"2-digit"}:{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})};
/** Anzeige für den Zustand eines Clans: Fußzeile (immer sichtbar) und Hinweis (nur wenn etwas zu wissen ist). */
export function describe(s,sim=false){
 if(sim)return{mark:"Simulation, erfundene Daten",note:NOTE+"Im Simulationsclan antwortet die Labor-Simulation statt Clash."};
 if(!s)return{mark:"wirkt nicht auf Live",note:NOTE+"Für diesen Clan werden hier keine Clash-Daten gesammelt."};
 const base=s.mirroredFrom?`Kopie vom ${stamp(s.mirroredFrom)}`:"noch ohne Clash-Daten",last=s.lastOkAt&&(!s.mirroredFrom||s.lastOkAt>s.mirroredFrom)?`Clash-Stand ${stamp(s.lastOkAt)}`:base;
 if(s.paused)return{mark:last+" · Abruf aus",note:NOTE+"Der Clash-Abruf ist ausgeschaltet. Einschalten unter Mehr → TEST-Labor."};
 if(s.lastError)return{mark:last,note:NOTE+`Der letzte Clash-Abruf war nicht vollständig. Zu sehen ist der bisherige Stand (${last}).`};
 return{mark:last,note:null}}
export function createFeed({sb,app,win=window,doc=document,now=Date.now}){
 const denied=new Set(),touched=new Map(),seen=new Map();let shown=null,busy=false,user=null,practice=null;
 const id=()=>app()?.active&&app().getActiveClanId?.()||null;
 const isSim=()=>/^#2PP[0289PYLQGRJCUV]$/.test(String(app()?.getActiveClanTag?.()||""));
 function show(s,sim){const d=describe(s,sim),key=JSON.stringify(d);if(key===shown)return;shown=key;
  win.CWLEnvironmentNotice=d.note;const m=doc.getElementById("cwl-staging-watermark");if(m)m.textContent="TEST · "+d.mark;
  try{win.dispatchEvent(new Event("cwl:account-model"))}catch{}}
 // Neue Daten über den normalen Statistikweg laden, nie mitten in einer Eingabe.
 async function apply(s,clan){const at=s.lastOkAt||null,fresh=seen.has(clan)&&seen.get(clan)!==at;if(!seen.has(clan))seen.set(clan,at);
  if(clan!==id())return;show(s);if(fresh){seen.set(clan,at);await win.CWLCloudStats?.load?.(true)}}
 // Nur das Praxiskonto hat einen Clash-Abruf. Andere Konten fragen einmal nach ihrer Rolle und danach nichts mehr ab.
 async function allowed(){
  const uid=(await sb.auth.getSession()).data?.session?.user?.id||null;
  if(uid!==user){if(user){denied.clear();touched.clear()}user=uid;practice=null}   // Kontowechsel ohne Neuladen
  if(uid&&practice===null){const{data,error}=await sb.rpc("cwl_lab_whoami");if(!error&&uid===user)practice=data?.scope==="practice"}
  return practice===true}
 async function status(clan){if(!await allowed()){if(practice===false)denied.add(clan);if(clan===id())show(null);return null}
  const{data,error}=await sb.rpc("cwl_lab_feed_status",{p_clan:clan});
  if(error){if(/^(42501|P0001)$/.test(error.code)){denied.add(clan);if(clan===id())show(null)}return null}
  // Der Lauf gilt für alle Clans mit Frist. Welcher Stand zu DIESEM Clan gehört, führt der Sammler je Clan; ohne Angabe gilt weiter die Kopie.
  const own=await sb.from("cwl_stat_collector_status").select("last_success_at").eq("clan_id",clan).maybeSingle();
  return{...data,lastOkAt:own.data?.last_success_at||null}}
 // Der Spiegel schaltete den Mitgliederabgleich früher ab, weil TEST keinen Clash-Zugang hatte: einmalig zurück auf den Normalfall.
 function rosterDefault(clan){try{const k="cwl_auto_roster_"+clan,m="cwl_lab_roster_default_"+clan;if(win.localStorage.getItem(m))return;
  win.localStorage.setItem(m,"1");if(win.localStorage.getItem(k)==="off")win.localStorage.removeItem(k)}catch{}}
 async function use(){
  const clan=id();if(!clan||busy||doc.hidden)return;
  if(isSim())return show(null,true);
  if(denied.has(clan)){show(null);return}
  if(now()-(touched.get(clan)||-TOUCH)<TOUCH){if(shown===null)await look();return}   // Clan wurde während des Abrufs noch geladen: Stand nachholen
  busy=true;touched.set(clan,now());
  try{
   const before=await status(clan);if(!before)return;
   if(before.mirroredFrom)rosterDefault(clan);
   await apply(before,clan);if(before.paused)return;
   const{error}=await sb.functions.invoke("coc-lab-feed",{body:{clanId:clan}});
   if(error)return void await apply({...before,lastError:before.lastError||"Abruf nicht gestartet"},clan);
   const after=await status(clan);if(after)await apply(after,clan);
  }catch{/* Anzeige bleibt beim bekannten Stand; der nächste Versuch folgt bei Benutzung. */}finally{busy=false}}
 async function look(){const clan=id();if(!clan||busy||doc.hidden||isSim()||denied.has(clan))return;
  try{const s=await status(clan);if(s)await apply(s,clan)}catch{}}
 let last=null;
 const changed=()=>{const c=id();if(c!==last){last=c;if(c)use();else shown=null}};
 return{use,look,changed}}
async function start(){
 for(let i=0;i<150&&!(window.__cwlStagingSb&&window.CWLCloud);i++)await new Promise(r=>setTimeout(r,200));
 if(!window.__cwlStagingSb||!window.CWLCloud)return;
 const feed=createFeed({sb:window.__cwlStagingSb,app:()=>window.CWLCloud});window.CWLLabFeed=feed;
 for(const e of["cwl:account-model","cwl:cloud-ready"])addEventListener(e,feed.changed);
 for(const e of["pointerdown","keydown"])addEventListener(e,feed.use,{passive:true,capture:true});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)feed.look()});
 setInterval(feed.look,TOUCH);feed.changed()}
if(typeof document!=="undefined"&&location.origin==="https://cwl-planer-test.github.io")start();
