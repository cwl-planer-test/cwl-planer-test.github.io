// #351: research-only capped bonus model, NOT used for a live draw.
// Qualification and individual evidence checks reuse the existing pure core.
import {evaluateActivityEligibility,evaluateActivityRequirement} from "./cwl-activity-raffle-core.mjs";
const categories=Object.freeze({
 donations:"donations",cwStars:"wars",cwAttacks:"wars",cwTriples:"wars",cwReliabilityPct:"wars",
 cwlStars:"wars",cwlAttacks:"wars",cwlTriples:"wars",cwlReliabilityPct:"wars",
 rankedAttacks:"ranked",rankedStars:"ranked",rankedTriples:"ranked",rankedParticipationPct:"ranked",
 rankedCompletedTournaments:"ranked",rankedPromotions:"ranked",
 raidAttacks:"raids",raidCompletedWeekends:"raids",raidParticipationPct:"raids",capitalGold:"raids",
 clanGamesPoints:"games",homeAttacks:"home",homeStars:"home",homeTriples:"home",
 legendAttacks:"ranked",legendStars:"ranked"
});
const BASE=4,CAP=2;
export function proposedGrindTickets({rules,bonuses=[],evidence,marks={}}){
 const qualification=evaluateActivityEligibility(rules,evidence,marks);
 if(!Array.isArray(bonuses))throw Error("invalid_bonus_rules");
 const seen=new Set(),results=[];
 for(const rule of bonuses){
  const domain=Object.hasOwn(categories,rule?.metric)?categories[rule.metric]:null;
  if(!domain||seen.has(domain)||!Number.isSafeInteger(rule.minimum)||rule.minimum<=0)throw Error("invalid_bonus_rule");
  const minimum=rules.find(r=>r.metric===rule.metric)?.minimum;
  if(typeof minimum==="number"&&rule.minimum<=minimum)throw Error("bonus_not_above_minimum");
  seen.add(domain);
  results.push({...evaluateActivityRequirement(rule,evidence,marks),domain,minimum:rule.minimum});
 }
 const earned=results.filter(r=>r.status==="met").length;
 const eligible=qualification.status==="qualified";
 return {status:qualification.status,baseTickets:eligible?BASE:0,
  bonusTickets:eligible?Math.min(CAP,earned):0,tickets:eligible?BASE+Math.min(CAP,earned):0,
  bonusResults:results,bonusCap:CAP,qualification:qualification.results};
}
