// Dedicated browser worker: same pure strategic solver, no network or writes.
// All input is already scoped and authorized by the Cloud host.
import "./cwl-planning-core.js?v=1.74.0";
import {buildPilotPreview} from "./cwl-strategic-pilot.mjs";
self.addEventListener("message",event=>{
 try{
  const result=buildPilotPreview({...event.data,planStandard:globalThis.CWLPlanningCore.planCwl});
  self.postMessage({ok:true,result});
 }catch(error){
  self.postMessage({ok:false,error:String(error?.message||"strategic_preview_failed")});
 }
});
