// Presentation only: the winner must already be returned by a successful
// server draw. No random numbers, no client-side winner selection.
const el=(tag,text="",cls="")=>{const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x};
export function drawRandomnessInfo(weighted=false,test=false){
 const details=el("details","","draw-randomness-info"),summary=el("summary","i");
 summary.setAttribute("aria-label","Wie wird zufällig gezogen?");
 summary.title="Wie wird zufällig gezogen?";
 const text=weighted?"Jedes gültige Los hat dieselbe Chance. Wer mehr Lose hat, hat entsprechend mehr Gewinnchancen.":"Jeder qualifizierte Teilnehmer hat genau ein Los und dieselbe Gewinnchance.";
 details.append(summary,el("p",text+(test?" Die Testziehung nutzt kryptografische Zufallswerte des Browsers mit unverzerrter Loswahl. Sie wird nicht gespeichert und hat keinen Einfluss auf die offizielle Ziehung.":" Der Server verwendet kryptografische Zufallsbytes und verwirft Werte, die eine ungleiche Verteilung verursachen würden. Die Ziehung speichert Gewinner und Teilnehmerstand einmalig; Wiederholen oder Neuladen erzeugt keinen neuen Gewinner. Die Animation zeigt nur das bereits gespeicherte Ergebnis. Der Nachweis dokumentiert die Ziehung, ist aber keine unabhängige externe Zufallsprüfung."),"statusline"));
 return details;
}
export function raffleWheel(rows,ticket){
 const pool=(rows||[]).filter(r=>Number.isSafeInteger(r.tickets)&&r.tickets>0);
 const total=pool.reduce((s,r)=>s+r.tickets,0);
 if(!total)return null;
 const colors=["#bc974b","#587e91","#9970a8","#468b78","#ba6e5d","#7785b6","#8b934c","#a36f8a"];
 let pos=0;
 const segments=pool.map((r,i)=>{
  const from=pos/total*360;pos+=r.tickets;
  return {tag:r.tag,name:r.name,tickets:r.tickets,from,to:pos/total*360,color:colors[i%colors.length]};
 });
 return {segments,total,rotation:Number.isInteger(ticket)&&ticket>=0&&ticket<total?1440+360-(ticket+.5)/total*360:0};
}
// Deterministic presentation of actual tickets. No additional random draw.
// A coprime step walks the real ticket pool; every displayed ticket resolves
// to its real owner. The supplied winning index is the final centered card.
export function raffleReel(rows,ticket,winnerTag){
 const pool=(rows||[]).filter(r=>Number.isSafeInteger(r.tickets)&&r.tickets>0);
 const total=pool.reduce((s,r)=>s+r.tickets,0);
 if(!Number.isSafeInteger(total)||total<1||!Number.isSafeInteger(ticket)||ticket<0||ticket>=total||
    new Set(pool.map(r=>r.tag)).size!==pool.length)return null;
 const lookup=n=>{let pos=n;for(const p of pool){if(pos<p.tickets)return {tag:p.tag,name:String(p.name||p.tag),ticket:n+1};pos-=p.tickets}return null};
 if(lookup(ticket)?.tag!==winnerTag)return null;
 const gcd=(a,b)=>{while(b){[a,b]=[b,a%b]}return a};
 let step=Math.max(1,Math.floor(total*.618));
 while(gcd(step,total)!==1)step--;
 const stop=36,tiles=Array.from({length:stop+4},(_,i)=>lookup(((ticket+(i-stop)*step)%total+total)%total));
 return {tiles,stop,total};
}
export function renderDrawReveal({winnerName,winnerTag,animate=false,weighted=false,subtitle="",delay=8200,onReveal=()=>{},rows=[],ticket=null,test=false,publicReplay=false,pendingReview=false,forfeited=false}){
 const wrap=el("section","","draw-reveal");
 const style=el("style",`
 .draw-reveal{position:relative;overflow:hidden;text-align:center;border:1px solid #806431;border-radius:20px;margin:12px 0 18px;isolation:isolate;color:#f8ecd0;background:radial-gradient(ellipse at 50% 0%,#3d2c17 0%,#1b1815 38%,#101013 82%);padding:clamp(16px,4vw,36px) 0}
 .draw-reveal .draw-randomness-info{position:absolute;top:10px;right:10px;z-index:4;text-align:left;max-width:min(290px,calc(100% - 20px))}
 .draw-randomness-info summary{display:grid;place-items:center;list-style:none;border:1px solid #806431;border-radius:50%;width:44px;height:44px;font-weight:700;cursor:pointer;margin-left:auto}
 .draw-randomness-info summary::-webkit-details-marker{display:none}
 .draw-randomness-info[open] p{padding:10px;background:#1a1715;color:#f8ecd0;border:1px solid #806431;border-radius:8px;line-height:1.5}
 .draw-reveal [hidden]{display:none!important}
 .draw-reveal .draw-label{letter-spacing:.18em;font-size:11px;font-weight:800;color:#e3bb6a;margin:0 40px 10px;text-transform:uppercase}
 .draw-reveal .draw-title{font-size:clamp(25px,5vw,43px);font-weight:850;letter-spacing:-.04em;margin:0 18px 6px;color:#fff4d8}
 .draw-reveal .draw-subtitle{font-size:13px;color:#c5bba8;margin:0 20px;line-height:1.55}
 .draw-reveal .draw-stage{position:relative;overflow:hidden;margin:26px 0 16px;height:clamp(112px,28vw,170px);--tile:clamp(124px,31vw,220px);border-block:1px solid #6f5633;background:#0d0e10}
 .draw-reveal .draw-track{position:absolute;left:50%;top:0;bottom:0;display:flex;width:max-content;transform:translate3d(calc(var(--tile) * var(--end)),0,0)}
 .draw-reveal .draw-track.spinning{animation:draw-reel var(--duration) cubic-bezier(.08,.72,.10,1) both}
 .draw-reveal .draw-tile{box-sizing:border-box;flex:0 0 var(--tile);width:var(--tile);min-width:0;padding:13px 10px;display:grid;align-content:center;gap:7px;justify-items:center;border-inline-end:1px solid #4d3e2b;background:linear-gradient(150deg,#24232a,#17171d);overflow:hidden}
 .draw-reveal .draw-tile strong{font-size:clamp(14px,3vw,20px);color:#fff3dd;overflow-wrap:anywhere;line-height:1.15;max-width:100%;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
 .draw-reveal .draw-tile small{color:#d2ae6b;font-size:10px;letter-spacing:.12em}
 .draw-reveal .draw-stage:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#0d0e10 0%,transparent 24%,transparent 76%,#0d0e10 100%)}
 .draw-reveal .draw-marker{position:absolute;left:50%;top:0;bottom:0;width:var(--tile);transform:translateX(-50%);border-inline:2px solid #f8cd76;box-shadow:0 0 30px #f4be5540,inset 0 0 25px #f4be5514;pointer-events:none;z-index:1}
 .draw-reveal .draw-marker:before,.draw-reveal .draw-marker:after{content:"";position:absolute;left:50%;transform:translateX(-50%);border-inline:10px solid transparent}
 .draw-reveal .draw-marker:before{top:0;border-top:13px solid #ffdc88}
 .draw-reveal .draw-marker:after{bottom:0;border-bottom:13px solid #ffdc88}
 .draw-reveal .draw-progress{height:3px;width:min(66%,360px);margin:18px auto;background:#403726;overflow:hidden;border-radius:3px}
 .draw-reveal .draw-progress span{display:block;width:100%;height:100%;background:linear-gradient(90deg,#9b7034,#ffe5a0);transform-origin:left;animation:draw-progress var(--duration) linear both}
 .draw-reveal .draw-skip{min-height:44px;padding:8px 18px;color:#e3c88e;background:transparent;border:1px solid #806431;border-radius:10px;cursor:pointer;font:inherit}
 .draw-reveal .draw-winner{position:relative;padding:14px 18px;animation:draw-winner-in .7s cubic-bezier(.16,1,.3,1) both;z-index:2}
 .draw-reveal .draw-crown{display:grid;place-items:center;width:86px;height:86px;margin:12px auto 16px;color:#38250b;border:1px solid #fff1bd;border-radius:26px;background:linear-gradient(145deg,#fff1bc,#dfb15d 58%,#ab7530);box-shadow:0 0 45px #dca44955,inset 0 1px 2px #fff3;transform:rotate(-5deg)}
 .draw-reveal .draw-crown svg{width:53px;height:53px;filter:drop-shadow(0 1px 0 #fff6)}
 /* The logical stop and the CSS timeline may differ by one frame under load.
    The settled phase always uses the exact final transform, not a sampled frame. */
 .draw-reveal .draw-stage.settled .draw-track.spinning{animation:none}
 .draw-reveal .draw-stage.settled .draw-marker{box-shadow:0 0 40px #ffcf7770,inset 0 0 36px #f4be5536;border-color:#ffe8ab}
 .draw-reveal .draw-stage.settled .draw-tile.is-selected{background:linear-gradient(150deg,#634824,#29221a)}
 .draw-reveal .draw-stage.settled .draw-tile.is-selected strong{color:#ffdc88}
 .draw-reveal .draw-winner .draw-tag{font-variant-numeric:tabular-nums}
 .draw-reveal .draw-winner h3{margin:8px 0;font-size:clamp(28px,7vw,60px);font-weight:900;color:#ffdc88;line-height:1.06;overflow-wrap:anywhere;letter-spacing:-.045em}
 .draw-reveal .draw-winner .draw-tag{color:#d5c6a9;font-size:13px}
 .draw-reveal .draw-confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
 .draw-reveal .draw-confetti i{position:absolute;left:var(--x);top:-12px;width:7px;height:12px;background:var(--c);transform:rotate(var(--r));animation:draw-confetti 2.4s var(--d) cubic-bezier(.15,.55,.5,1) both}
 @keyframes draw-confetti{0%{opacity:0;transform:translateY(-20px) rotate(0)}12%{opacity:1}100%{opacity:0;transform:translate3d(var(--drift),360px,0) rotate(var(--r))}}
 @keyframes draw-reel{from{transform:translate3d(calc(var(--tile) * -2.5),0,0)}to{transform:translate3d(calc(var(--tile) * var(--end)),0,0)}}
 @keyframes draw-progress{from{transform:scaleX(0)}to{transform:scaleX(1)}}
 @keyframes draw-winner-in{from{opacity:0;transform:scale(.88) translateY(12px)}to{opacity:1;transform:none}}
 @media(prefers-reduced-motion:reduce){.draw-reveal *{animation:none!important}}
 `);
 const pending=el("div"),result=el("div","","draw-winner");
 const motion=animate&&!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 const duration=Math.max(0,Math.min(12000,Number.isFinite(delay)?delay:8200));
 wrap.style.setProperty("--duration",duration+"ms");
 const phase=el("p","Die Lose laufen …","draw-subtitle");
 pending.append(el("p",test?"TESTZIEHUNG – UNVERBINDLICH":publicReplay?"GOLDPASS · WIEDERGABE":"GOLDPASS · OFFIZIELLE ZIEHUNG","draw-label"),
  el("h3","Wer gewinnt?","draw-title"),phase);
 const reel=raffleReel(rows,ticket,winnerTag);
 let stage=null;
 if(reel){
  stage=el("div","","draw-stage");const track=el("div","","draw-track"),marker=el("div","","draw-marker");
  stage.setAttribute("aria-hidden","true");track.style.setProperty("--end",String(-reel.stop-.5));
  if(motion)track.classList.add("spinning");
  for(const [i,t] of reel.tiles.entries()){
   const tile=el("div","","draw-tile"+(i===reel.stop?" is-selected":""));tile.append(el("small","LOS "+String(t.ticket).padStart(3,"0")),el("strong",t.name));track.append(tile);
  }
  stage.append(track,marker);pending.append(stage);
 }
 const progress=el("div","","draw-progress");progress.setAttribute("aria-hidden","true");progress.append(el("span"));pending.append(progress);
 const status=el("p",reel?reel.total+" gültige Lose · ein Gewinner":"Das gespeicherte Ergebnis wird enthüllt.","draw-subtitle");status.setAttribute("role","status");pending.append(status);
 const skip=el("button","Ergebnis anzeigen","draw-skip");skip.type="button";pending.append(skip);
 result.setAttribute("role","status");
 const trophy=el("div","","draw-crown"),ns="http://www.w3.org/2000/svg",symbol=document.createElementNS(ns,"svg");
 trophy.setAttribute("aria-hidden","true");symbol.setAttribute("viewBox","0 0 64 64");symbol.setAttribute("fill","none");symbol.setAttribute("stroke","currentColor");symbol.setAttribute("stroke-width","3.4");symbol.setAttribute("stroke-linejoin","round");symbol.setAttribute("stroke-linecap","round");
 for(const d of ["M19 11h26v12c0 12-6 18-13 18S19 35 19 23V11Z","M19 16H8v5c0 7 5 11 13 11M45 16h11v5c0 7-5 11-13 11M32 41v10m-13 5h26m-21-5h16v5","m32 17 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z"]){const p=document.createElementNS(ns,"path");p.setAttribute("d",d);symbol.append(p)}
 trophy.append(symbol);
 result.append(el("p",test?"TESTZIEHUNG – UNVERBINDLICH":"OFFIZIELLES ERGEBNIS","draw-label"),
  trophy,el("p",forfeited?"Gewinn verfallen":pendingReview?"Gewinnübergabe noch offen":"Herzlichen Glückwunsch!","draw-subtitle"),el("h3",String(winnerName||winnerTag||"")),
  el("p",publicReplay?"":String(winnerTag||""),"draw-tag"));
 if(subtitle)result.append(el("p",subtitle,"draw-subtitle"));
 if(reel)result.append(el("p","Gewinnlos "+(ticket+1)+" von "+reel.total,"draw-subtitle"));
 const sparks=el("div","","draw-confetti");sparks.hidden=true;sparks.setAttribute("aria-hidden","true");
 for(let i=0;i<32;i++){const p=el("i");p.style.setProperty("--x",(i*37%100)+"%");p.style.setProperty("--c",["#fbd789","#d09c47","#fff5d8","#8eaa95"][i%4]);p.style.setProperty("--r",(i*79%720-360)+"deg");p.style.setProperty("--drift",(i*29%160-80)+"px");p.style.setProperty("--d",(i%7)*.07+"s");sparks.append(p)}
 wrap.append(style,pending,result,sparks,drawRandomnessInfo(weighted,test));
 result.dataset.raffleWinner="true";pending.dataset.raffleAnimation="true";
 const timers=[];let shown=false;
 const later=(ms,action)=>timers.push(setTimeout(()=>{if(wrap.isConnected&&!shown)action()},ms));
 const reveal=()=>{if(shown)return;shown=true;for(const t of timers)clearTimeout(t);
  pending.hidden=true;result.hidden=false;sparks.hidden=!motion;onReveal();};
 skip.onclick=reveal;
 if(motion){
  result.hidden=true;
  const frame=globalThis.requestAnimationFrame;
  if(!publicReplay&&typeof frame==="function")frame(()=>{if(wrap.isConnected&&!shown&&typeof wrap.scrollIntoView==="function")wrap.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})});
  if(reel){
   if(duration>=3000)later(Math.round(duration*.72),()=>{phase.textContent="Die Entscheidung fällt …"});
   later(duration,()=>{stage.classList.add("settled");phase.textContent="Das Gewinnlos steht fest!"});
  }
  later(duration+(reel?950:0),reveal);
 }
 else{result.classList.remove("draw-winner");reveal()}
 return wrap;
}

// A read redraws both the busy and settled view. Re-read disclosure state
// each time so changes made while waiting also survive. Never copy inputs.
export function redrawRaffleRead(root,render){
 const doc=root.ownerDocument,win=doc.defaultView,top=win.scrollY;
 const key=d=>JSON.stringify([d.querySelector("summary")?.textContent,d.dataset.player]);
 const opened=new Set([...root.querySelectorAll("details[open]")].map(key));
 const active=doc.activeElement;
 const focused=root.contains(active) && active.matches("summary") ? key(active.parentElement) : null;
 render();
 for(const details of root.querySelectorAll("details")){
  const id=key(details);
  if(opened.has(id))details.open=true;
  if(focused===id && doc.activeElement===doc.body)details.querySelector("summary")?.focus({preventScroll:true});
 }
 if(win.scrollY!==top)win.scrollTo(win.scrollX,top);
}
