const B=require('../app/engine'),assert=require('node:assert/strict');
let seed=160;
const rnd=n=>((seed=1664525*seed+1013904223>>>0)/4294967296)*n;
const skills=Object.keys(B.skills),profiles=Object.keys(B.profiles);
for(let i=0;i<3000;i++){
 const b={...B.defaults,skill:i%3?skills[i%skills.length]:'perforate',secondarySkill:'charged',secondaryShare:rnd(100),cycleMode:+(i%3===0),hit:rnd(100),crit:rnd(100),rate:rnd(6),manaCost:rnd(20),manaRegen:i%5?rnd(100):0,physical:rnd(320),lightning:rnd(140),life:rnd(2500),bleed:rnd(100),prefBleed:rnd(200),prefSpeed:rnd(200),prefBoss:rnd(200),prefClear:rnd(200),ratingMode:i%2,baseArmourRating:rnd(20000)};
 const e=B.evaluator(b,profiles[i%7]),z=B.zero();
 const n=B.parse(['20% increased Damage against Bleeding Enemies','30% increased Damage with Hits against Shocked Enemies','10% increased Attack Speed','5% increased maximum Life','5% increased Mana Regeneration Rate','6% increased Attack Speed against Bleeding Enemies']).v;
 const s=e(n);assert(Number.isFinite(s.score));assert(Math.abs(e(z).score)<1e-9);assert.equal(e(n).score,s.score);
 for(const a of [s.boss,s.clear]){
  for(const k of ['direct','bleed','total','sustainedRate','ehp'])assert(Number.isFinite(a[k])&&a[k]>=0);
  for(const k of ['bleedU','shockU','resourceCoverage','sustain'])assert(a[k]>=0&&a[k]<=1+1e-9);
  assert(Math.abs(a.total-a.direct-a.bleed-(a.cycle?.lifeLoss??0))<1e-8);
  if(a.cycle)assert(a.cycle.bleedDamage<=a.cycle.bleedBudget+1e-9);
 }
}
console.log('3000 deterministic scenarios passed')
