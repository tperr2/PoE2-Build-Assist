const assert=require('node:assert/strict'),BA=require('./engine');
function fixture(){const nodes={100:{skill:100,name:'Duelist',classesStart:['Duelist'],x:0,y:0,out:[101,130,160]}};for(let i=101;i<=185;i++){const lane=i<130?0:i<160?1:2;const first=[101,130,160][lane];const end=[129,159,185][lane];nodes[i]={skill:i,id:'fixture-'+i,name:'Fixture node '+i,x:(i-first+1)*150,y:lane*250,stats:[['12% increased Physical Damage','10% increased Magnitude of Bleeding you inflict','8% increased Attack Speed','5% increased maximum Life','15% increased Lightning Damage'][i%5]],isNotable:i%7===0,out:i===end?[]:[i+1]};}nodes[190]={skill:190,name:'Keystone',isKeystone:true,x:0,y:500,in:[100],stats:['Cannot deal Lightning Damage']};nodes[191]={skill:191,name:'Knight',ascendancyName:'Knight',x:0,y:-500,in:[100],isAscendancyStart:true};nodes[192]={skill:192,name:'Warrior',classesStart:['Warrior'],x:0,y:800,in:[100]};return {classes:[{name:'Duelist',ascendancies:[{name:'Knight'},{name:'Master at Arms'}]},{name:'Warrior'}],nodes,groups:{}};}
const d=fixture(),g=BA.graph(d),base=BA.defaults;let tests=0;function test(name,fn){fn();console.log('PASS '+name);tests++;}
test('modern class-start and numeric IDs',()=>{assert.equal(g.start,'100');assert.equal(g.nodes.size,89);});
test('separate ordinary pool',()=>{assert(!g.reachable.has('190'));assert(!g.reachable.has('191'));assert(!g.reachable.has('192'));});
test('strict parsing rejects unknown conditions and other weapons',()=>{const p=BA.parse(['20% increased Physical Damage','10% increased Attack Speed while Dual Wielding','30% increased Damage with Bows','50% increased Damage if you have killed Recently']);assert.equal(p.v.physical,20);assert.equal(p.v.speed,10);assert.equal(p.unknown.length,2);});
test('additive pools and multiplicative more',()=>{const v=BA.parse(['20% increased Damage','30% increased Physical Damage','20% more Physical Damage','10% more Physical Damage']).v;assert.equal(v.generic+v.physical,50);assert(Math.abs(v.morePhysical-1.32)<1e-9);});
test('zero bleed source means no bleed',()=>assert.equal(BA.scenario(BA.zero(),{...base,bleed:0},'boss').bleed,0));
test('lightning shock amplifies bleed, zero lightning removes shock',()=>{const a=BA.scenario(BA.zero(),base,'boss'),b=BA.scenario(BA.zero(),{...base,lightning:0},'boss');assert(a.shockU>b.shockU);assert(a.bleed>b.bleed);});
test('conversion reduces physical bleed',()=>assert.equal(BA.scenario(BA.zero(),{...base,conversion:100},'boss').bleed,0));
test('no mana sustain removes hit throughput',()=>assert.equal(BA.scenario(BA.zero(),{...base,manaRegen:0},'boss').total,0));
test('all seven 53 point profiles connected',()=>{for(const p of Object.keys(BA.profiles)){const r=BA.optimize(g,53,base,p);assert(BA.valid(g,r.order,53));assert(Number.isFinite(r.score));}});
test('lock and exclude honored',()=>{const r=BA.optimize(g,53,base,'hybrid',1,new Set(['110']),new Set(['145']));assert(BA.valid(g,r.order,53,new Set(['145']),new Set(['110'])));});
test('disconnected and duplicate allocations rejected',()=>{assert(!BA.valid(g,['105'],1));assert(!BA.valid(g,['101','101'],2));});
test('no fake positions',()=>{const f=fixture();delete f.nodes[101].x;const h=BA.graph(f);assert.equal(h.missing,1);assert(!h.reachable.has('101'));});
test('raw 1.0-style IDs, zero-based class start and ascendancy names',()=>{const f={classes:[{name:'Warrior',ascendancies:[]},{name:'Duelist',ascendancies:[{id:'knight_id',name:'Knight'}]}],nodes:{'1':{id:'start',name:'Duelist',classStartIndex:[1],x:0,y:0,out:[2,3,4]},'2':{id:'node_a',name:'Physical Damage',x:100,y:100,stats:['10% increased Physical Damage'],out:[5],connections:[{to:5,orbitX:0,orbitY:100}]},'3':{id:'asc',name:'Knight',ascendancyId:'knight_id',x:100,y:200,out:[]},'4':{name:'Inactive',x:300,y:300,out:[]},'5':{id:'node_b',name:'Attack Speed',x:0,y:200,out:[]}}};const a=BA.graph(f);assert.equal(a.start,'1');assert.equal(a.nodes.get('3').asc,'Knight');assert(!a.nodes.has('4'));assert.deepEqual(a.nodes.get('2').arcs.get('5'),{x:0,y:100});assert(BA.valid(a,['2','5'],2));});
test('critical hits improve shock and strongest-bleed estimate',()=>{const a=BA.scenario(BA.zero(),{...base,crit:0},'boss'),b=BA.scenario(BA.zero(),{...base,crit:100},'boss');assert(b.shockU>a.shockU);assert(b.bleed>a.bleed);});
test('shock magnitude capped at 100 percent',()=>{const a=BA.scenario(BA.parse(['400% increased Magnitude of Shock you inflict']).v,base,'boss'),b=BA.scenario(BA.parse(['900% increased Magnitude of Shock you inflict']).v,base,'boss');assert.equal(a.total,b.total);});
test('class-specific modifier override and curved edge',()=>{const f={classes:[{name:'Duelist',overridePairs:{'2':30},ascendancies:[]}],nodes:{1:{id:'start',name:'Duelist',classStartIndex:[0],x:0,y:0,out:[2]},2:{id:'old',name:'Old',x:1,y:2,stats:['20% increased Lightning Damage'],out:[3]},3:{id:'next',name:'Next',x:2,y:1,stats:[]}},skillOverrides:{30:{name:'Override',stats:['10% increased Physical Damage']}},edges:[{from:2,to:3,orbitX:4,orbitY:4}]};const a=BA.graph(f);assert.equal(a.nodes.get('2').name,'Override');assert.equal(a.nodes.get('2').mods.v.physical,10);assert.equal(a.nodes.get('2').mods.v.lightning,0);assert.deepEqual(a.nodes.get('3').arcs.get('2'),{x:4,y:4});});
test('elemental modifier applies to lightning-only modeled component',()=>{const p=BA.parse(['15% increased Elemental Damage with Attacks']);assert.equal(p.v.lightning,15);assert.equal(p.v.physical,0);});
test('doctor ranks paths and refunds with exact score differences',()=>{const o=BA.optimize(g,53,base,'hybrid').order;const r=BA.diagnose(g,o,53,base,'hybrid');const ev=BA.evaluator(base,'hybrid');assert.equal(r.remaining,0);assert.equal(r.affordable.length,0);assert(r.next.length);for(const x of r.next){assert(BA.valid(g,[...o,...x.path],o.length+x.path.length));assert(Math.abs(x.gain-(ev(BA.aggregate(g,new Set([...o,...x.path]))).score-r.base))<1e-10);}});
test('doctor detects and repairs poor allocation while preserving locks',()=>{const o=['101','102','103','104','105','106','107','108'];const locks=new Set(['101']),exclude=new Set(['130']);const r=BA.diagnose(g,o,53,base,'hybrid',1,locks,exclude);assert(r.affordable.length);assert(r.removals.every(x=>x.id!=='101'));assert(r.best);assert(r.best.gain>0);assert(BA.valid(g,r.best.order,o.length,exclude,locks));assert(Math.abs(BA.evaluator(base,'hybrid')(BA.aggregate(g,new Set(r.best.order))).score-r.base-r.best.gain)<1e-9);});
test('connected refund reorder handles alternate routes',()=>{const f=fixture();f.nodes[100].out.push(103);const h=BA.graph(f);assert.deepEqual(BA.reorder(h,['102','103']),['103','102']);assert.equal(BA.reorder(h,['104']),null);});
test('cluster extension has legal acquisition sequence',()=>{const f=fixture();for(let i=101;i<110;i++)f.nodes[i].group='A';const h=BA.graph(f);const r=BA.diagnose(h,['101','102','103','104'],53,base,'hybrid');assert(r.clusters.some(c=>c.group));for(const c of r.clusters)assert(BA.valid(h,['101','102','103','104',...c.path],4+c.path.length));});
function ascFixture(){const f=fixture();Object.assign(f.nodes,{
 193:{skill:193,name:'Knight guard',ascendancyName:'Knight',x:100,y:-500,in:[191],stats:['15% increased Armour and Evasion Rating'],out:[194,195]},
 194:{skill:194,name:'Knight life',ascendancyName:'Knight',x:200,y:-500,stats:['20% increased maximum Life']},
 195:{skill:195,name:'Knight choice',ascendancyName:'Knight',x:100,y:-600,isMultipleChoice:true,stats:['1000% increased Physical Damage'],out:[196]},
 196:{skill:196,name:'Blocked behind choice',ascendancyName:'Knight',x:200,y:-600,stats:['1000% increased Damage']},
 197:{skill:197,name:'Master at Arms',ascendancyName:'Master at Arms',isAscendancyStart:true,x:0,y:-1000,out:[198]},
 198:{skill:198,name:'Master attack',ascendancyName:'Master at Arms',x:100,y:-1000,stats:['15% increased Attack Damage'],out:[199,200,201]},
 199:{skill:199,name:'Master bleed',ascendancyName:'Master at Arms',x:200,y:-1000,stats:['30% increased Magnitude of Bleeding you inflict']},
 200:{skill:200,name:'Special points',ascendancyName:'Master at Arms',x:100,y:-1100,stats:['1 additional Passive Skill Point']},
 201:{skill:201,name:'Unknown skill',ascendancyName:'Master at Arms',x:100,y:-900,grantedSkill:'fake',stats:['1000% increased Attack Damage']}
 });return f;}
const af=ascFixture(),ag=BA.graph(af);
test('ascendancy root and graph isolated from ordinary allocation',()=>{const a=BA.ascGraph(ag,'Knight');assert.equal(a.start,'191');assert(!a.nodes.has('100'));assert(!ag.reachable.has('193'));assert(BA.ascValid(ag,'Knight',['193','194'],2));assert(!BA.ascValid(ag,'Knight',['198'],2));});
test('choice nodes and dependent paths blocked; no invented point grants',()=>{const a=BA.ascend(ag,'Knight',8,base,'hybrid');assert.deepEqual(a.order,['193','194']);assert(!BA.ascValid(ag,'Knight',['193','195','196'],8));const m=BA.ascend(ag,'Master at Arms',8,base,'hybrid');assert.deepEqual(m.order,['198','199']);assert(!BA.ascValid(ag,'Master at Arms',['198','200'],8));assert(!BA.ascValid(ag,'Master at Arms',['198','201'],8));});
test('combined armour and evasion parsed',()=>{const p=BA.parse(['15% increased Armour and Evasion Rating']);assert.equal(p.v.armour,15);assert.equal(p.v.evasion,15);assert.equal(p.unknown.length,0);});
test('joint optimization has two independent legal budgets and consistent metrics',()=>{const r=BA.joint(ag,53,base,'hybrid',1,new Set(['110']),new Set(['145']),'auto',2,null);assert(BA.valid(ag,r.order,53,new Set(['145']),new Set(['110'])));assert(BA.ascValid(ag,r.ascName,r.ascOrder,2));assert.equal(r.ascOrder.length,2);assert.equal(r.ascAlternatives.length,2);const v=BA.add(BA.aggregate(ag,new Set(r.order)),BA.ascMods(ag,r.ascName,r.ascOrder));assert(Math.abs(BA.evaluator(base,'hybrid')(v).score-r.score)<1e-9);assert(r.score>=r.legacyScore);});
test('beam never worse than greedy plus legal refinement on fixture',()=>{const r=BA.optimize(ag,53,base,'hybrid'),s=BA.optimize(ag,53,base,'hybrid',1,new Set(),new Set(),null,BA.zero(),false);assert(r.beamStates>0);assert(r.score>=s.score-1e-9);assert(BA.valid(ag,r.order,53));});
test('doctor accounts for selected ascendancy modifiers',()=>{const ctx=BA.ascMods(ag,'Master at Arms',['198','199']),o=BA.optimize(ag,12,base,'hybrid').order,r=BA.diagnose(ag,o,53,base,'hybrid',1,new Set(),new Set(),ctx);assert(Math.abs(r.base-BA.evaluator(base,'hybrid')(BA.add(ctx,BA.aggregate(ag,new Set(o)))).score)<1e-9);});
test('Charged Slash converts 75% and base slash shocks; readied spin cannot shock',()=>{const b={...base,physical:100,lightning:0,conversion:0,rate:2,manaRegen:999,crit:0,bleed:100,bossRes:0,bossPhys:0};const charged=BA.scenario(BA.zero(),{...b,skill:'charged'},'boss'),ready=BA.scenario(BA.zero(),{...b,skill:'chargedReady'},'boss');assert.equal(ready.shockU,0);assert(charged.shockU>0);assert(Math.abs(ready.lightning/ready.direct-.75)<1e-9);});
test('Perforate drill guarantees bleed and has five times base magnitude',()=>{const b={...base,physical:100,lightning:0,crit:0,bleed:0,rate:2,manaRegen:999};const drill=BA.scenario(BA.zero(),{...b,skill:'perforate'},'boss'),gore=BA.scenario(BA.zero(),{...b,skill:'bloodiedGore'},'boss');assert(drill.bleed>0);assert(Math.abs(drill.bleed/gore.bleed-5)<1e-9);assert.equal(BA.scenario(BA.zero(),b,'boss').bleed,0);});
test('secondary time share has exact endpoint behavior and shared mana demand',()=>{const b={...base,skill:'perforate',secondarySkill:'charged',secondaryPhysical:80,secondaryLightning:10,secondaryRate:3,secondaryBleed:0,secondaryMana:10};const a=BA.scenario(BA.zero(),{...b,secondaryShare:0},'boss'),z=BA.scenario(BA.zero(),{...b,secondaryShare:100},'boss'),eq=BA.scenario(BA.zero(),{...b,skill:'charged',physical:80,lightning:10,rate:3,bleed:0,manaCost:10,secondaryShare:0},'boss');assert.deepEqual(z,eq);const mix=BA.scenario(BA.zero(),{...b,secondaryShare:50},'boss');assert(a.bleed>0&&mix.bleed>0&&mix.shockU>0);assert(Math.abs(mix.sustain-18/(.5*1.8*8+.5*3*10))<1e-9);});
test('strongest active bleed is not stacked across identical streams',()=>{const b={...base,skill:'perforate',secondarySkill:'perforate',secondaryPhysical:base.physical,secondaryLightning:base.lightning,secondaryRate:base.rate,secondaryBleed:base.bleed,secondaryMana:base.manaCost};const one=BA.scenario(BA.zero(),{...b,secondaryShare:0},'boss'),two=BA.scenario(BA.zero(),{...b,secondaryShare:50},'boss');assert(Math.abs(one.bleed-two.bleed)<1e-9);});
test('skill-specific strike stats only scale modeled strike components',()=>{const v=BA.parse(['30% increased Damage with Strikes','20% increased Attack Speed with Strike Skills']).v,b={...base,manaRegen:999};assert.equal(BA.scenario(v,{...b,skill:'perforate'},'boss').total,BA.scenario(BA.zero(),{...b,skill:'perforate'},'boss').total);assert(BA.scenario(v,{...b,skill:'bloodied'},'boss').total>BA.scenario(BA.zero(),{...b,skill:'bloodied'},'boss').total);});
test('Crimson Assault whitelist only accepts the complete supported stat set',()=>{const f=fixture();Object.assign(f.nodes[190],{name:'Crimson Assault',stats:['Bleeding you inflict is Aggravated','Base Bleeding Duration is 1 second','50% more Magnitude of Bleeding you inflict']});const a=BA.graph(f);assert(a.nodes.get('190').legal);assert(BA.valid(a,['190'],1));f.nodes[190].stats.push('Unknown downside');assert(!BA.graph(f).nodes.get('190').legal);});
test('branch search never reduces modeled score or violates constraints',()=>{const locks=new Set(['101']),excluded=new Set(['145']),r=BA.optimize(ag,53,{...base,skill:'perforate',secondaryShare:20},'hybrid',1,locks,excluded);assert(r.branchGain>=0);assert(BA.valid(ag,r.order,53,excluded,locks));assert(Number.isFinite(r.score));});
if(process.argv.includes('--asc-fixture'))require('fs').writeFileSync('/tmp/poe2-asc-fixture.json',JSON.stringify(af));
test('real ally modifier gives zero solo benefit, only configured uptime credit',()=>{const stat='16% increased Attack Damage while you have an Ally in your Presence';const off=BA.parse([stat]),half=BA.parse([stat],{allyUptime:50}),on=BA.parse([stat],{allyUptime:100});assert.equal(off.v.generic,0);assert.equal(off.inactive.length,1);assert.equal(off.v.inactiveNodes,1);assert.equal(half.v.generic,8);assert.equal(on.v.generic,16);assert.equal(half.v.inactiveNodes,0);assert.deepEqual(BA.scenario(off.v,base,'boss'),BA.scenario(BA.zero(),base,'boss'));});
test('conditions require exact supported wording; no accidental ally or weapon bonuses',()=>{const p=BA.parse(['50% increased Attack Damage with Bows while you have an Ally in your Presence','100% more Attack Damage while you have an Ally in your Presence','20% increased Attack Damage if you have killed Recently'],{allyUptime:100});assert.equal(p.v.generic,0);assert.equal(p.unknown.length,3);});
test('solo optimizer avoids inactive ally branch when equivalent active route exists',()=>{const f=fixture();f.nodes[101].stats=['16% increased Attack Damage while you have an Ally in your Presence'];f.nodes[130].stats=['8% increased Attack Damage'];f.nodes[160].stats=['5% increased Attack Damage'];const h=BA.graph(f);assert.deepEqual(BA.optimize(h,1,base,'hybrid').order,['130']);assert.deepEqual(BA.optimize(h,1,{...base,allyUptime:100},'hybrid').order,['101']);assert.deepEqual(BA.optimize(h,1,base,'hybrid').order,['130']);});
test('inactive ally travel permitted when required by locked destination',()=>{const f=fixture();f.nodes[101].stats=['16% increased Attack Damage while you have an Ally in your Presence'];f.nodes[102].stats=['100% increased Physical Damage'];const h=BA.graph(f);const r=BA.optimize(h,2,base,'hybrid',1,new Set(['102']));assert.deepEqual(r.order,['101','102']);assert.equal(r.v.generic,0);assert.equal(r.v.inactiveNodes,1);assert(BA.valid(h,r.order,2,new Set(),new Set(['102'])));});
test('Master at Arms does not imply ally presence; asc selection respects settings',()=>{const f=ascFixture();f.nodes[198].stats=['16% increased Attack Damage while you have an Ally in your Presence'];f.nodes[199].stats=['50% increased Physical Damage'];const h=BA.graph(f);assert.deepEqual(BA.ascend(h,'Master at Arms',1,base,'hybrid').order,[]);assert.deepEqual(BA.ascend(h,'Master at Arms',1,{...base,allyUptime:100},'hybrid').order,['198']);assert.deepEqual(BA.ascend(h,'Master at Arms',2,base,'hybrid').order,['198','199']);});
test('legacy candidate cannot select inactive node over modeled search',()=>{const f=fixture();f.nodes[101].stats=['16% increased Attack Damage while you have an Ally in your Presence'];f.nodes[130].stats=['8% increased Attack Damage'];f.nodes[160].stats=['5% increased Attack Damage'];const h=BA.graph(f);const r=BA.joint(h,1,base,'hybrid',1,new Set(),new Set(),'',0,n=>n.id==='101'?10000:0);assert.deepEqual(r.order,['130']);assert(r.legacyScore<r.score);});
test('Build Doctor respects changed uptime and reports zero-benefit node',()=>{const f=fixture();f.nodes[101].stats=['16% increased Attack Damage while you have an Ally in your Presence'];f.nodes[130].stats=['8% increased Attack Damage'];f.nodes[160].stats=['5% increased Attack Damage'];const h=BA.graph(f);const off=BA.diagnose(h,['101'],1,base,'hybrid'),on=BA.diagnose(h,['101'],1,{...base,allyUptime:100},'hybrid');assert(off.best&&off.best.order.includes('130'));assert.equal(on.best,null);});
test('supported condition fractions apply separately and unknown enemy conditions stay unmodeled',()=>{const p=BA.parse(['20% increased Attack Damage against Bleeding Enemies','12% increased Attack Speed while in Ready Stance','50% increased Physical Damage per Frenzy Charge'],{bleedEnemyUptime:25,readyUptime:50,frenzyUptime:100});assert.equal(p.v.generic,5);assert.equal(p.v.speed,6);assert.equal(p.v.physical,0);assert.equal(p.unknown.length,1);});
test('faster bleeding increases magnitude but shortens application window',()=>{const b={...base,physical:100,lightning:0,crit:0,bleed:100,rate:1,manaRegen:999};const v=BA.parse(['Bleeding you inflict deals damage 20% faster']).v;assert.equal(v.bleedFaster,20);const a=BA.scenario(BA.zero(),b,'boss'),z=BA.scenario(v,b,'boss');assert(z.bleed>a.bleed);assert(z.bleedU<a.bleedU);assert.equal(z.direct,a.direct);});
test('critical-only bleeding and shock magnitude require critical hits',()=>{const v=BA.parse(['40% increased Magnitude of Bleeding you inflict with Critical Hits','30% increased Magnitude of Non-Damaging Ailments you inflict with Critical Hits']).v;assert.equal(v.critBleedMag,40);assert.equal(v.critShockMag,30);const b={...base,crit:0,manaRegen:999};assert.deepEqual(BA.scenario(v,b,'boss'),BA.scenario(BA.zero(),b,'boss'));const c={...b,crit:100};assert(BA.scenario(v,c,'boss').bleed>BA.scenario(BA.zero(),c,'boss').bleed);});
test('Karui life bonus and zero-cost attack',()=>{const b={...base,karui:1,lifeCostPerUse:0};const a=BA.scenario(BA.zero(),b,'boss'),z=BA.scenario(BA.zero(),base,'boss');assert.equal(a.life,z.life+200);assert.equal(a.total,z.total);});
test('Karui damage and life-cost factor remain in every passive preview',()=>{const b={...base,karui:1,lifeCostPerUse:100,lifeCostEffect:2,manaRegen:999,lightning:0,crit:0,bossPhys:0,rate:1,hit:100};const a=BA.scenario(BA.zero(),b,'boss'),equiv=BA.scenario(BA.zero(),{...b,karui:0,physical:b.physical+30,life:b.life+200},'boss');assert.deepEqual(a,equiv);const v=BA.parse(['10% increased Physical Damage']).v;assert(BA.scenario(v,b,'boss').total>a.total);});
test('Karui life cost is independent of mana-only cost reductions',()=>{const b={...base,karui:1,lifeCostPerUse:100,manaRegen:999};const a=BA.scenario(BA.zero(),b,'boss');const m=BA.parse(['20% reduced Mana Cost of Skills']).v,l=BA.parse(['20% reduced Life Cost of Skills']).v;assert.equal(BA.scenario(m,b,'boss').total,a.total);assert(BA.scenario(l,b,'boss').total<a.total);});
test('Herald magnitude applies only to bleeding, weakness scales both',()=>{const b={...base,manaRegen:999};const a=BA.scenario(BA.zero(),b,'boss'),h=BA.scenario(BA.zero(),{...b,heraldBleed:20},'boss'),w=BA.scenario(BA.zero(),{...b,weaknessUptime:100},'boss');assert.equal(h.direct,a.direct);assert(Math.abs(h.bleed/a.bleed-1.2)<1e-9);assert(Math.abs(w.total/a.total-1.2)<1e-9);});
test('fixed Karui mode cannot pretend to allocate another ascendancy or extra points',()=>{const b={...base,karui:1};assert.throws(()=>BA.joint(ag,4,b,'hybrid',1,new Set(),new Set(),'Knight',0));assert.throws(()=>BA.joint(ag,4,b,'hybrid',1,new Set(),new Set(),'Master at Arms',2));const r=BA.joint(ag,4,b,'hybrid',1,new Set(),new Set(),'Master at Arms',0);assert.equal(r.ascOrder.length,0);assert(BA.valid(ag,r.order,4));});
test('new sword profiles distinguish strikes and guaranteed blood waves',()=>{const b={...base,physical:100,lightning:0,bleed:0,manaRegen:999};assert.equal(BA.scenario(BA.zero(),{...b,skill:'swordSlash'},'boss').bleed,0);assert(BA.scenario(BA.zero(),{...b,skill:'swordBlood'},'boss').bleed>0);assert(BA.skills.skewer.strike&&BA.skills.sandScour.strike);});
const cycleBase={...base,skill:'perforate',secondarySkill:'charged',secondaryShare:25,cycleMode:1,manaRegen:999,cycleEnemyLife:100000};
test('1.0.0c Greatsword wheel excluded without rewiring',()=>{const f=fixture();f.nodes[150].name='Greatsword';f.nodes[150].isNotable=true;f.nodes[150].group=7;f.nodes[149].group=7;const h=BA.graph(f);assert(h.nodes.get('150').patchBlocked);assert(h.nodes.get('149').patchBlocked);assert(!h.reachable.has('149'));assert(h.nodes.get('149').adj.has('150'));assert(!h.nodes.get('149').legal);});
test('boss cycle disabled preserves ordinary model and clear is unchanged',()=>{const a=BA.scenario(BA.zero(),cycleBase,'clear'),b=BA.scenario(BA.zero(),{...cycleBase,cycleMode:0},'clear');assert.deepEqual(a,b);assert(!BA.scenario(BA.zero(),{...cycleBase,cycleMode:0},'boss').cycle);});
test('rupture accelerates but never exceeds the applied bleed budget',()=>{const a=BA.scenario(BA.zero(),{...cycleBase,cycleHaemHit:1e6,cycleWait:0},'boss');assert(a.cycle.rupture>0);assert(a.cycle.bleedDamage<=a.cycle.bleedBudget+1e-9);assert(a.cycle.rupture<=a.cycle.bleedDamage+1e-9);assert(Math.abs(a.total-a.direct-a.bleed-a.cycle.lifeLoss)<1e-9);});
test('dash toggle, consumed Blood Loss, and leech are separate',()=>{const a=BA.scenario(BA.zero(),{...cycleBase,cycleLeechPct:20},'boss'),b=BA.scenario(BA.zero(),{...cycleBase,cycleDash:0,cycleLeechPct:20},'boss');assert(a.cycle.lifeLoss>0);assert(a.cycle.leechPerSecond>0);assert.equal(b.cycle.lifeLoss,0);assert.equal(b.cycle.leechPerSecond,0);assert(a.cycle.lifeLoss<=.1*cycleBase.cycleEnemyLife);});
test('zero bleed and hit Blood Loss sources yield no dash payoff',()=>{const a=BA.scenario(BA.zero(),{...cycleBase,physical:0,lightning:0,cycleHitBloodPct:0},'boss');assert.equal(a.cycle.bloodLoss,0);assert.equal(a.cycle.lifeLoss,0);});
test('cycle cooldown, mana and attack speed influence cadence',()=>{const a=BA.scenario(BA.zero(),{...cycleBase,cycleDashCooldown:20},'boss');assert(a.cycle.time>=20);const b=BA.scenario(BA.zero(),{...cycleBase,manaRegen:0},'boss');assert.equal(b.total,0);const x={...cycleBase,cycleDashCooldown:0,cycleReady:0,cycleWait:0};assert(BA.scenario(BA.parse(['50% increased Attack Speed']).v,x,'boss').cycle.time<BA.scenario(BA.zero(),x,'boss').cycle.time);});
test('cycle scores finite and optimizer respects exact 53 points',()=>{const r=BA.optimize(g,53,cycleBase,'hybrid',1,new Set(['110']),new Set(['145']));assert(BA.valid(g,r.order,53,new Set(['145']),new Set(['110'])));assert(Number.isFinite(r.score));assert(r.boss.cycle);});
test('custom preferences preserve default objective and change speed emphasis',()=>{const v=BA.parse(['30% increased Attack Speed']).v;assert(BA.evaluator({...base,prefSpeed:200},'hybrid')(v).score>BA.evaluator({...base,prefSpeed:0},'hybrid')(v).score);});
console.log(`${tests} tests passed — synthetic fixture only, NOT official data.`);if(process.argv.includes('--fixture'))require('fs').writeFileSync('/tmp/poe2-test-fixture.json',JSON.stringify(d));

// v1.3 regression coverage for limited equipment and gem model.
test('legacy manual hit inputs remain unchanged when weapon mode is off',()=>{assert.deepEqual(BA.weaponBaseline(base),base);});
test('individual swords derive average hit and harmonic cadence',()=>{const b=BA.weaponBaseline({...base,weaponMode:1,mainMin:100,mainMax:200,offMin:40,offMax:60,mainAPS:2,offAPS:1,primaryCoeff:200,primaryHits:2});assert.equal(b.physical,200);assert(Math.abs(b.rate-8/3)<1e-9);});
test('support masks enforce socket capacity, family and component eligibility',()=>{assert.throws(()=>BA.supports(6,'perforate'));assert.throws(()=>BA.supports(1,'custom'));assert.throws(()=>BA.supports(1|2|8|16,'perforate'));assert(!BA.validSupportMasks('perforate',3,1).includes(2));});
test('Rapid Attacks II is additive with passive attack speed',()=>{const v=BA.parse(['20% increased Attack Speed']).v,b={...base,skill:'bloodied',primarySupports:1,manaCost:0};assert(Math.abs(BA.scenario(v,b,'boss').rate-b.rate*1.4)<1e-9);});
test('Deep Cuts II reduces hits but boosts bleeding without double penalty',()=>{const b={...base,skill:'perforate',manaCost:0,lightning:0},a=BA.scenario(BA.zero(),b,'boss'),c=BA.scenario(BA.zero(),{...b,primarySupports:4},'boss');assert(Math.abs(c.direct/a.direct-.7)<1e-9);assert(Math.abs(c.bleed/a.bleed-2)<1e-9);});
test('Brutality II retains elemental damage and gains physical damage',()=>{const b={...base,skill:'bloodied',manaCost:0,lightning:40},a=BA.scenario(BA.zero(),b,'boss'),c=BA.scenario(BA.zero(),{...b,primarySupports:8},'boss');assert(c.lightning>0&&c.lightning<a.lightning);assert(c.bleed>a.bleed);});
test('support cost can limit throughput and Karui uses supported cost',()=>{const b={...base,skill:'bloodied',manaRegen:1,manaCost:8};assert(BA.scenario(BA.zero(),{...b,primarySupports:8},'boss').sustain<BA.scenario(BA.zero(),b,'boss').sustain);const k={...b,karui:1,lifeCostPerUse:100,manaCost:0,primarySupports:8};assert(BA.scenario(BA.zero(),k,'boss').bleed>BA.scenario(BA.zero(),{...k,lifeCostPerUse:0},'boss').bleed);});
test('Spirit budget and other reservations are enforced',()=>{assert.throws(()=>BA.spirit({...base,spiritMode:1,spiritMask:3,spiritOther:15}));assert.equal(BA.spirit({...base,spiritMode:1,spiritMask:1}).herald,20);});
test('Attrition affects boss hits only, not bleed or clearing',()=>{const b={...base,spiritMode:1,spiritMask:1},a=BA.scenario(BA.zero(),b,'boss'),c=BA.scenario(BA.zero(),{...b,spiritMask:3},'boss');assert.equal(c.bleed,a.bleed);assert(Math.abs(c.direct/a.direct-1.15)<1e-9);assert.deepEqual(BA.scenario(BA.zero(),b,'clear'),BA.scenario(BA.zero(),{...b,spiritMask:3},'clear'));});
test('Spirit ranking omits unmeasured Wind Dancer and Thunder, respects other reserve',()=>{const rows=BA.kitRank({...base,spiritOther:15},BA.zero(),'hybrid',1,'spirit');assert(rows.length===3);assert(rows.every(r=>!(r.baseline.spiritMask&12)));});
test('support ranking enumerates distinct eligible kits on a shared reference',()=>{const b={...base,skill:'perforate',secondarySkill:'charged',secondaryShare:25,supportPool:9,socketCount:2},r=BA.kitRank(b,BA.zero(),'hybrid',1,'supports');assert.equal(r.length,16);assert(r[0].score>=r.at(-1).score);assert(r[0].score>0);});
test('sword comparison preserves baseline and checks both replacement hands',()=>{const b={...base,weaponMode:1,candidateMin:100,candidateMax:300,candidateAPS:2.2},r=BA.kitRank(b,BA.zero(),'hybrid',1,'weapons');assert.equal(r.length,3);assert(r[0].label.startsWith('Replace'));assert.equal(b.mainMax,140);});
test('support-aware boss cycle retains rupture budget and 53 connected points',()=>{const b={...cycleBase,primarySupports:4,secondarySupports:1,spiritMode:1,spiritMask:3};const r=BA.optimize(g,53,b,'hybrid');assert(BA.valid(g,r.order,53));assert(r.boss.cycle.bleedDamage<=r.boss.cycle.bleedBudget+1e-9);assert(Number.isFinite(r.score));});

test('same inferred armor rating across boss and clear, smaller hits mitigate more',()=>{const a=BA.scenario(BA.zero(),base,'boss').defence,c=BA.scenario(BA.zero(),base,'clear').defence;assert.equal(a.armourRating,c.armourRating);assert(c.armour>a.armour);});
test('explicit rating mode has 50 percent armor reduction for 10000 rating and 1000 hit',()=>{const a=BA.scenario(BA.zero(),{...base,ratingMode:1,baseArmourRating:10000,bossIncomingHit:1000},'boss').defence;assert(Math.abs(a.armour-.5)<1e-9);assert.equal(a.estimated,false);});
test('deflection inherits increased evasion and is capped',()=>{const b={...base,ratingMode:1,baseEvasionRating:10000,enemyAccuracy:400};const v=BA.parse(['Gain Deflection Rating equal to 10% of Evasion Rating']).v;const a=BA.scenario(v,b,'boss').defence,c=BA.scenario(BA.add(v,BA.parse(['20% increased Evasion Rating']).v),b,'boss').defence;assert(a.deflect>0);assert(c.deflect>a.deflect);assert(c.deflect<=.95);});
test('elemental armor and resistance are not credited to other damage types',()=>{const b={...base,ratingMode:1,baseArmourRating:10000,incomingPhysShare:0};const a=BA.scenario(BA.zero(),b,'boss').ehp,v=BA.parse(['+30% of Armour also applies to Cold Damage','+5% to Lightning Resistance']).v;assert.equal(v.armourElemental,0);assert.equal(v.armourCold,30);assert.equal(v.resLightning,5);assert(BA.scenario(v,b,'boss').ehp>a);});
test('flex attributes cannot satisfy three attributes with two nodes',()=>{const a=BA.attributes(BA.parse(['+5 to any Attribute','+5 to any Attribute']).v,{...base,reqStr:5,reqDex:5,reqInt:5});assert.equal(a.missing,5);assert.equal(a.assigned.Str+a.assigned.Dex+a.assigned.Int,10);});
test('attribute targets are included in objective without affecting damage',()=>{const b={...base,reqStr:10},a=BA.evaluator(b)(BA.zero()),c=BA.evaluator(b)(BA.parse(['+5 to any Attribute']).v);assert(c.score>a.score);assert.equal(c.boss.total,a.boss.total);assert.equal(c.attributes.missing,5);});
test('search depths preserve exact budgets, exclusions and locks',()=>{for(const searchDepth of [0,1,2]){const r=BA.optimize(g,12,{...base,searchDepth},'hybrid',1,new Set(['103']),new Set(['145']));assert(BA.valid(g,r.order,12,new Set(['145']),new Set(['103'])));}});
test('confidence explicitly distinguishes unsupported lines from recognized effects',()=>{const f=fixture();f.nodes[101].stats=['10% increased Physical Damage','Special unsupported effect'];const h=BA.graph(f);const c=BA.confidence(h,['101'],[],base);assert.equal(c.recognized,1);assert.equal(c.unsupported,1);assert.equal(c.estimated,true);assert.equal(c.liveTopologyVerified,false);});

// 1.6.0. Compare real choices at equal point cost as well as isolated deltas.
const near=(x,y,tol=1e-9)=>assert(Math.abs(x-y)<tol,`${x} vs ${y}`);
const dual={...base,skill:'perforate',secondarySkill:'charged',secondaryShare:25};
const starved={...dual,manaRegen:6};
const mod=(...lines)=>BA.parse(lines).v;
const speed=mod('10% increased Attack Speed');
const versusBleed='20% increased Attack Damage against Bleeding Enemies';
const versusShock='30% increased Damage with Hits against Shocked Enemies';
function fork(a,b,c='No effect'){
 const f=fixture();
 for(const [id,line] of [[101,a],[130,b],[160,c]])f.nodes[id].stats=[line];
 return BA.graph(f);
}
test('mana-capped speed never earns a speed bonus on any profile',()=>{
 for(const p of Object.keys(BA.profiles)){
  const ev=BA.evaluator(starved,p),a=ev(BA.zero()),b=ev(speed);
  near(a.boss.sustainedRate,.75);near(b.boss.sustainedRate,.75);
  near(a.boss.total,b.boss.total);near(a.score,b.score);
  near(ev(mod('10% reduced Attack Speed')).score,a.score);
 }
});
test('a partially capped attack gets only the realizable speed benefit',()=>{
 const b={...base,manaRegen:15.2,manaCost:8};
 const ev=BA.evaluator(b,'fast'),r=ev(speed);
 near(r.boss.sustainedRate,1.9);assert(r.score>0);
 near(r.score,ev(mod('50% increased Attack Speed')).score);
});
test('mana availability flips the selected node from sustain to speed',()=>{
 const h=fork('10% increased Melee Attack Speed','10% increased Mana Regeneration Rate');
 assert.deepEqual(BA.optimize(h,1,starved,'fast').order,['130']);
 assert.deepEqual(BA.optimize(h,1,{...dual,manaRegen:100},'fast').order,['101']);
});
test('zero mana, free skills and cooldown-limited rotations have distinct cadence',()=>{
 near(BA.evaluator({...base,manaRegen:0},'fast')(speed).score,0);
 assert(BA.evaluator({...base,manaRegen:0,manaCost:0},'fast')(speed).score>0);
 for(const b of [{...cycleBase,cycleDashCooldown:30},{...cycleBase,manaRegen:1}]){
  const ev=BA.evaluator({...b,prefClear:0},'fast');
  near(ev(speed).boss.sustainedRate,ev(BA.zero()).boss.rate);
  // Dash consumes earlier at higher speed, so isolate the speed preference from that payoff.
  near(ev(speed).score,BA.evaluator({...b,prefClear:0,prefSpeed:0},'fast')(speed).score);
  near(BA.evaluator({...b,prefClear:0,cycleDashPct:0},'fast')(speed).score,0);
 }
});
test('bleed slider applies to every profile without changing displayed damage',()=>{
 const v=mod('10% increased Bleeding Magnitude');
 for(const p of Object.keys(BA.profiles)){
  const [a,b,c]=[0,100,200].map(prefBleed=>BA.evaluator({...dual,prefBleed},p)(v));
  near(a.score,0);assert(c.score>b.score&&b.score>a.score);near(a.boss.total,c.boss.total);
 }
});
test('Fast switches to magnitude when bleeding priority rises',()=>{
 const h=fork('10% increased Bleeding Magnitude','6% increased Damage');
 assert.deepEqual(BA.optimize(h,1,dual,'fast').order,['130']);
 assert.deepEqual(BA.optimize(h,1,{...dual,prefBleed:200},'fast').order,['101']);
});
test('no source cannot bootstrap auto bleed or shock',()=>{
 const b={...base,bleed:0,lightning:0};
 near(BA.evaluator(b)(mod(versusBleed,versusShock,'100% increased Attack Speed against Bleeding Enemies')).score,0);
});
test('automatic conditions match independent scenario-specific manual overrides',()=>{
 const v=mod(versusBleed,versusShock),s=BA.evaluator(starved)(v);
 assert(s.boss.autoUptime.bleedEnemyUptime>s.clear.autoUptime.bleedEnemyUptime);
 for(const which of ['clear','boss']){
  const z=BA.scenario(BA.zero(),starved,which);
  const manual=BA.parse([versusBleed,versusShock],{bleedEnemyUptime:z.bleedU*100,shockEnemyUptime:z.shockU*100});
  near(BA.scenario(manual.v,starved,which).total,s[which].total);
 }
});
test('auto bleed changes the actual route and respects explicit zero on reused graphs',()=>{
 const h=fork(versusBleed,'8% increased Damage');
 for(const searchDepth of [0,1,2])for(const [bleedEnemyUptime,want] of [[-1,'101'],[0,'130'],[25,'130'],[100,'101'],[-1,'101']]){
  const b={...dual,bleedEnemyUptime,searchDepth};
  const r=BA.optimize(h,1,b,'fast');assert.deepEqual(r.order,[want]);
  near(r.score,BA.evaluator(b,'fast')(BA.aggregate(h,r.order)).score);
 }
});
test('different automatic modifiers never alias in search cache',()=>{
 const h=fork(versusShock,versusBleed);
 const b={...base,lightning:0,skill:'perforate'};
 assert.deepEqual(BA.optimize(h,1,b,'fast').order,['130']);
 assert.deepEqual(BA.optimize(h,1,{...b,skill:'charged',bleed:0,lightning:800},'fast').order,['101']);
});
test('revaluation includes newly acquired bleed sources and preserves inputs',()=>{
 const v=mod(versusBleed),copy=JSON.stringify(v),b={...base,bleed:0};
 const e=BA.evaluator(b),src=mod('50% chance to inflict Bleeding');
 near(e(v).score,0);assert(e(BA.add(src,v)).score>e(src).score);
 const sum=BA.add(v,v);near(sum.auto.bleedEnemyUptime.generic,40);
 assert.equal(JSON.stringify(v),copy);near(e(v).score,0);
});
test('hit-only damage cannot increase applied bleed or shock chance',()=>{
 for(const b of [dual,cycleBase]){
  const ev=BA.evaluator(b),a=ev(BA.zero()).boss,c=ev(mod(versusShock)).boss;
  assert(c.direct>a.direct);near(c.shockU,a.shockU);
  if(c.cycle)near(c.cycle.bleedBudget,a.cycle.bleedBudget);
  else near(c.bleed,a.bleed);
 }
});
test('capped chance falls behind magnitude on guaranteed bleeds and saturated shocks',()=>{
 const h=fork('40% chance to inflict Bleeding','8% increased Bleeding Magnitude');
 assert.deepEqual(BA.optimize(h,1,{...base,bleed:0},'bleed').order,['101']);
 assert.deepEqual(BA.optimize(h,1,{...base,skill:'perforate'},'bleed').order,['130']);
 const s=fork('50% increased Shock Chance','12% increased Magnitude of Shock');
 assert.deepEqual(BA.optimize(s,1,{...base,skill:'charged',lightning:5000},'lightning').order,['130']);
});
test('a stat shortfall changes the preferred point until the requirement is met',()=>{
 const h=fork('+5 to any Attribute','5% increased Damage');
 for(const [baseDex,id] of [[5,'101'],[10,'130'],[15,'130']])
  assert.deepEqual(BA.optimize(h,1,{...base,baseDex,reqDex:10},'fast').order,[id]);
});
test('defensive urgency ends at the configured single hit and respects weight zero',()=>{
 const a={...base,prefClear:0,armour:0,evasion:0,incomingPhysShare:100,bossIncomingHit:1000};
 const v=mod('10% increased maximum Life');
 const sc=(life,prefDef=100)=>BA.evaluator({...a,life,prefDef})(v).score;
 assert(sc(900)>sc(1500));near(sc(900,0),0);
 const h=fork('10% increased maximum Life','5.5% increased Damage');
 assert.deepEqual(BA.optimize(h,1,{...a,life:900},'fast').order,['101']);
 assert.deepEqual(BA.optimize(h,1,{...a,life:1500},'fast').order,['130']);
});
test('weapon swap and ally conditions remain opt-in, unknown effects remain unknown',()=>{
 const v=BA.parse(['15% increased Damage if you have Swapped Weapons Recently','20% increased Damage while you have an Ally in your Presence','25% more Damage against Shocked Enemies','5% increased Damage with Bows against Bleeding Enemies'],dual);
 assert.equal(v.inactive.length,2);assert.equal(v.unknown.length,2);near(v.v.generic,0);
});
test('Build Doctor and selected equipment contexts agree on automatic bonuses',()=>{
 const h=fork(versusBleed,'8% increased Damage');
 const b={...base,bleed:0},ctx=mod('100% chance to inflict Bleeding');
 const r=BA.optimize(h,1,b,'fast',1,new Set(),new Set(),null,ctx);
 assert.deepEqual(r.order,['101']);
 near(BA.diagnose(h,r.order,1,b,'fast',1,new Set(),new Set(),ctx).base,r.score);
});
console.log(`${tests} total tests passed — synthetic fixture only, NOT official data.`);
