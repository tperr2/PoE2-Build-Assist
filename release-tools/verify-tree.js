// Optional local checks. Never package the export with the application.
// node release-tools/verify-tree.js path/to/data.json [--full]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const BA=require('../app/engine');
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
const g=BA.graph(data);
assert.equal(g.nodes.size,5422,'Expected the pinned 1.0.0 export');
assert.equal(g.reachable.size,4216);
assert.equal(g.nodes.get('54990').mods.v.auto.bleedEnemyUptime.generic,20);
assert.equal(g.nodes.get('46024').mods.v.auto.shockEnemyUptime.hitOnly,30);
const base={...BA.defaults,skill:'perforate',secondarySkill:'charged',secondaryShare:25};
function verify(r,b,budget,locks=new Set(),excluded=new Set(),ap=0){
 assert(BA.valid(g,r.order,budget,excluded,locks));
 assert(BA.ascValid(g,r.ascName||'',r.ascOrder||[],ap));
 assert(!r.order.some(id=>g.patchBlocked.includes(id)));
 const v=BA.add(BA.aggregate(g,r.order),BA.ascMods(g,r.ascName||'',r.ascOrder||[]));
 const s=BA.evaluator(b,r.profile)(v);
 assert(Number.isFinite(r.score)&&Math.abs(s.score-r.score)<1e-9);
 for(const a of [s.boss,s.clear]){
  for(const k of ['bleedU','shockU','sustain','resourceCoverage'])assert(a[k]>=0&&a[k]<=1);
  assert(Math.abs(a.total-a.direct-a.bleed-(a.cycle?.lifeLoss??0))<1e-8);
 }
 console.log('PASS',r.profile,budget,'depth',b.searchDepth,r.ascName||'ordinary','bleed priority',b.prefBleed);
}
const choices=[0,100,200].map(prefBleed=>{
 const b={...base,searchDepth:0,prefBleed},r=BA.optimize(g,53,b,'fast');
 verify(r,b,53);
 return r;
});
assert(choices[2].boss.bleed>choices[0].boss.bleed);
console.log('Changed points',choices[2].order.filter(id=>!choices[0].order.includes(id)).length);
if(process.argv.includes('--full')){
 function run(profile,b,budget=53,choice='',ap=0,locks=new Set(),excluded=new Set()){
  const r=BA.joint(g,budget,b,profile,1,locks,excluded,choice,ap,null);
  verify(r,b,budget,locks,excluded,ap);
  return r;
 }
 const low=run('fast',{...base,manaRegen:6});
 for(const p of Object.keys(BA.profiles))run(p,base);
 run('hybrid',{...base,cycleMode:1},53,'auto',4);
 run('fast',{...base,karui:1,skill:'bloodied',heraldBleed:20},53,'Master at Arms');
 run('hybrid',{...base,searchDepth:2},53,'',0,new Set([low.order[3]]),new Set([low.order.at(-1)]));
 run('fast',{...base,searchDepth:0},123);
}
