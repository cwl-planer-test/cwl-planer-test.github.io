// Bounded warm-isolate memo for the pure assignment solver. Not an evidence
// cache or a publication cache: callers must still load and validate all
// live/history inputs before deriving costs, and retain every CAS check.
export function createStrategicSolverMemo({maxEntries=8,maxAgeMs=120000,maxKeyLength=262144,clock=()=>Date.now()}={}){
 const entries=new Map();
 let coreIdentity=null;
 function wrap(core,scope,{warm=true}={}){
  if(typeof core?.planCwl!=="function")throw Error("solver_unavailable");
  if(coreIdentity!==core){entries.clear();coreIdentity=core}
  const local=new Map(),metrics={calls:0,hits:0,solves:0,solverMs:0};
  const scopeKey=JSON.stringify(scope);
  const clone=value=>structuredClone(value);
  function plan(input){
   metrics.calls++;
   // Preserve order of arrays and object keys, use the whole input, not a
   // partial hash. A harmless false miss is preferable to a stale hit.
   const key=JSON.stringify([scopeKey,input]);
   const now=clock();
   for(const [k,v] of entries)if(now<v.at||now-v.at>maxAgeMs)entries.delete(k);
   const usable=key.length<=maxKeyLength;
   const hit=usable&&(local.get(key)||(warm?entries.get(key):null));
   if(hit){metrics.hits++;return clone(hit.plan)}
   const start=clock();metrics.solves++;
   let result;
   try{result=core.planCwl(input)}finally{metrics.solverMs+=Math.max(0,clock()-start)}
   if(result?.ok===true&&usable){
    const value={at:clock(),plan:clone(result)};
    if(local.size<maxEntries)local.set(key,value);
    if(warm){entries.set(key,value);while(entries.size>maxEntries)entries.delete(entries.keys().next().value)}
   }
   return result;
  }
  return {plan,metrics};
 }
 return {wrap};
}
