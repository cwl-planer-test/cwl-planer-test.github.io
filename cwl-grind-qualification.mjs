// #351: isolated flexible Grind rule engine. No live draw or source activation.
// Legacy policies group by domain; explicit unit=goal counts each metric separately.
// Missing evidence is unknown in both modes.
import {evaluateActivityEligibility,evaluateActivityRequirement} from "./cwl-activity-raffle-core.mjs";
const domains=Object.freeze({
 donations:"donations",cwStars:"wars",cwAttacks:"wars",cwTriples:"wars",cwReliabilityPct:"wars",
 cwlStars:"wars",cwlAttacks:"wars",cwlTriples:"wars",cwlReliabilityPct:"wars",
 rankedAttacks:"ranked",rankedStars:"ranked",rankedTriples:"ranked",rankedParticipationPct:"ranked",
 rankedCompletedTournaments:"ranked",rankedPromotions:"ranked",legendAttacks:"ranked",legendStars:"ranked",
 raidAttacks:"raids",raidCompletedWeekends:"raids",raidParticipationPct:"raids",capitalGold:"raids",
 clanGamesPoints:"games",homeAttacks:"home",homeStars:"home",homeTriples:"home"
});
export const grindMetricCategory=k=>Object.hasOwn(domains,k)?domains[k]:null;
export const grindQualificationUnit=(metric,policy)=>grindMetricCategory(metric)===null?null:policy?.unit==="goal"?metric:grindMetricCategory(metric);
const manual=k=>k==="discord"||k==="voted";
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const shape=(x,allowed)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k));
function policyFor(rules,policy){
 if(!shape(policy,["requiredCategories","minimumOptionalCategories","bonus","unit"])||(Object.hasOwn(policy,"unit")&&policy.unit!=="goal")||!Array.isArray(policy.requiredCategories))
  throw Error("invalid_grind_policy");
 const domain=k=>grindQualificationUnit(k,policy);
 const categories=[...new Set(rules.filter(r=>!manual(r.metric)).map(r=>domain(r.metric)))].sort();
 if(categories.includes(null)||!categories.length)throw Error("unsupported_grind_category");
 const required=policy.requiredCategories;
 if(new Set(required).size!==required.length||required.some(k=>!categories.includes(k)))throw Error("invalid_required_categories");
 const optional=categories.filter(k=>!required.includes(k)),minimum=policy.minimumOptionalCategories;
 if(!int(minimum,0,optional.length)||required.length+minimum===0)throw Error("invalid_category_minimum");
 let bonus=null;
 if(policy.bonus!==undefined&&policy.bonus!==null){
  const b=policy.bonus;
  // Provisional bounded configuration; no automatic bonus defaults.
  if(!shape(b,["baseTickets","cap","extraCategories","performance"])||
   !int(b.baseTickets,1,20)||!int(b.cap,1,b.baseTickets)||typeof b.extraCategories!=="boolean"||
   !Array.isArray(b.performance)||(!b.extraCategories&&!b.performance.length))throw Error("invalid_grind_bonus");
  const seen=new Set();
  for(const r of b.performance){
   const base=rules.find(x=>x.metric===r?.metric),d=domain(r?.metric);
   if(!shape(r,["metric","minimum"])||!d||seen.has(d)||!base||typeof base.minimum!=="number"||
      !Number.isSafeInteger(r.minimum)||r.minimum<=base.minimum)throw Error("invalid_performance_bonus");
   evaluateActivityRequirement(r,{});seen.add(d);
  }
  bonus=b;
 }
 return {categories,required,optional,minimum,bonus};
}
const groupStatus=checks=>checks.some(x=>x.status==="unmet")?"unmet":checks.every(x=>x.status==="met")?"met":"unknown";
function earned(categories,performance,minimum,bonus,includeUnknown=false){
 const passes=x=>x.status==="met"||(includeUnknown&&x.status==="unknown");
 const met=categories.filter(passes),metSet=new Set(met.map(x=>x.category));
 const optional=met.filter(x=>!x.required);
 const extra=Math.max(0,optional.length-minimum);
 // Performance first; at most one bonus per qualification unit. Extra-category tickets
 // can use the remaining optional categories above the minimum, not the
 // same unit already rewarded for performance.
 const reasons=[];
 for(const p of performance.filter(passes).sort((a,b)=>a.category.localeCompare(b.category))){
  if(metSet.has(p.category)&&reasons.length<bonus.cap)reasons.push({type:"performance",category:p.category,metric:p.metric,minimum:p.minimum});
 }
 if(bonus.extraCategories){
  let used=0;
  for(const x of optional){
   if(used>=extra||reasons.length>=bonus.cap)break;
   if(reasons.some(r=>r.category===x.category))continue;
   reasons.push({type:"extraCategory",category:x.category});used++;
  }
 }
 return reasons;
}
export function evaluateGrindQualification(rules,evidence,marks={},policy=undefined){
 const base=evaluateActivityEligibility(rules,evidence,marks);
 if(policy===undefined||policy===null)return base;
 const p=policyFor(rules,policy),domain=k=>grindQualificationUnit(k,policy);
 const categories=p.categories.map(category=>{
  const checks=base.results.filter(x=>domain(x.metric)===category);
  return {category,required:p.required.includes(category),status:groupStatus(checks),checks};
 });
 const mandatory=[...base.results.filter(x=>manual(x.metric)),...categories.filter(x=>x.required)];
 const optional=categories.filter(x=>!x.required);
 const met=optional.filter(x=>x.status==="met").length,unknown=optional.filter(x=>x.status==="unknown").length;
 const status=base.status==="excluded"?"excluded":
  mandatory.some(x=>x.status==="unmet")||met+unknown<p.minimum?"unmet":
  mandatory.every(x=>x.status==="met")&&met>=p.minimum?"qualified":"unknown";
 const performance=p.bonus?p.bonus.performance.map(r=>({...evaluateActivityRequirement(r,evidence,marks),category:domain(r.metric),minimum:r.minimum})):[];
 const reasons=status==="qualified"&&p.bonus?earned(categories,performance,p.minimum,p.bonus):[];
 const possible=status==="qualified"&&p.bonus?earned(categories,performance,p.minimum,p.bonus,true):[];
 const baseTickets=status==="qualified"?(p.bonus?.baseTickets??1):0;
 return {status,results:base.results,categories,optionalMet:met,optionalUnknown:unknown,
  minimumOptionalCategories:p.minimum,remainingCategories:Math.max(0,p.minimum-met),
  baseTickets,bonusTickets:reasons.length,tickets:baseTickets+reasons.length,bonusReasons:reasons,
  bonusResults:performance,bonusPending:possible.length>reasons.length};
}
