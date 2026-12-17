// Adapter contract for a future authenticated revision endpoint. Never infer
// revisions from timestamps or row counts. The caller owns view lifecycle.
export function watchStats({read,apply,current,visible,onError,clock=globalThis}) {
  let timer, pending, generation=0;
  function stop(){
    generation++;
    clock.clearTimeout(timer);
    pending=null;
  }
  function check(){
    if(!visible()) return;
    if(pending) return pending;
    const run=generation, before=current();
    if(!before?.clanId) return;
    const valid=()=>run===generation && visible() && current()?.clanId===before.clanId;
    clock.clearTimeout(timer);
    pending=Promise.resolve().then(()=>read(before.clanId)).then(next=>{
      if(!valid()) return;
      const keys=["wars","ranked"];
      if(next?.clanId!==before.clanId || keys.some(k=>typeof next[k]!=="string" || !next[k]))
        throw Error("invalid_revision");
      const changed=keys.filter(k=>next[k]!==current()[k]);
      // apply must recheck valid before publishing and commit only tokens
      // actually returned alongside the successfully loaded source data.
      if(changed.length) return apply(changed,valid);
    }).catch(error=>{if(valid()) onError(error)}).finally(()=>{
      if(run!==generation) return;
      pending=null;
      if(valid()) timer=clock.setTimeout(check,60000);
    });
    return pending;
  }
  return {check,stop};
}
