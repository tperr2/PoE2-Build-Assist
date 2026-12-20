/* Build Assist engine: graph, explicit modifier rules, scenario model, search. */
'use strict';
const BA=(()=>{
const arr=x=>Array.isArray(x)?x:x==null?[]:[x], clean=x=>String(x??'').replace(/\[([^\]|]+)\|([^\]]+)\]/g,'$2').replace(/\[([^\]]+)\]/g,'$1'), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function graph(data){
 if(!data.nodes||!data.classes)throw Error('Not a supported GGG export: nodes/classes missing.');
 const cls=Object.entries(data.classes).find(([,c])=>c?.name==='Duelist');if(!cls)throw Error('Duelist missing: use the 1.0.0 export.');
 const nodes=new Map(),aliases=new Map();let start;const overridePairs=cls[1].overridePairs??{};const ascNames=arr(cls[1].ascendancies).map(a=>a?.name).filter(Boolean);const ascById=new Map(Object.values(data.classes).flatMap(c=>arr(c?.ascendancies).filter(a=>a?.id!=null).map(a=>[String(a.id),a.name])));const rawSchema=Object.values(data.nodes).some(n=>n?.classStartIndex?.length);const rawIndex=Array.isArray(data.classes)?Number(cls[0]):Number(cls[1].integerId??cls[0]);
 for(const [key,n] of Object.entries(data.nodes)){if(!n||key==='root'||n.isOnlyImage||(rawSchema&&n.id==null))continue; const id=String(n.skill??key);const names=arr(n.classesStart), indices=arr(n.classStartIndex);const own=names.includes('Duelist')||indices.some(i=>Number(i)===rawIndex||i==='Duelist');const other=(names.length||indices.length)&&!own;const asc=n.ascendancyName??(n.ascendancyId!=null?(ascById.get(String(n.ascendancyId))??String(n.ascendancyId)):'');const hasOverride=Object.prototype.hasOwnProperty.call(overridePairs,key);const special=!!(n.isMastery||n.isMultipleChoice||n.isMultipleChoiceOption||n.isMultipleChoiceVariant||n.unlockConstraint||n.isFree||n.isFreeAllocate||n.isBlighted||n.isAnointOnly||n.isProxy||n.isSwitchable||n.isWeaponSet||n.isClassStart&& !own);const x=Number(n.x),y=Number(n.y);const positioned=n.x!=null&&n.y!=null&&Number.isFinite(x)&&Number.isFinite(y);const rawOverride=hasOverride?data.skillOverrides?.[String(overridePairs[key])]:null;const override=Array.isArray(rawOverride)?rawOverride[0]:rawOverride;const node={id,key:id,name:clean(override?.name??n.name??id),stats:hasOverride&&!override?['Unresolved class-specific override (not modeled)']:arr(override?.stats??n.stats).map(clean),x,y,positioned,adj:new Set(),arcs:new Map(),own,other:!!other,asc:String(asc),ascStart:!!n.isAscendancyStart,special,structural:!!(arr(n.grantedSkill).some(Boolean)||n.weaponPassivePointsGranted||n.passivePointsGranted||n.grantedPassivePoints||n.isAscendancyChoice),kind:n.isKeystone||n.ks?'keystone':n.isJewelSocket?'socket':n.isNotable||n.not?'notable':own||other||n.isAscendancyStart?'start':'small',icon:override?.icon??n.icon??null,group:n.group,attribute:!!n.isGenericAttribute};nodes.set(id,node);aliases.set(key,id);aliases.set(id,id);if(n.id!=null)aliases.set(String(n.id),id);if(own){if(start&&start!==id)throw Error('Ambiguous Duelist starting node.');start=id;}}
 if(!start)throw Error('Duelist start not found.');
 const resolve=x=>aliases.get(String(typeof x==='object'&&x?x.id??x.skill??x.node:x));const link=(a,b)=>{a=resolve(a);b=resolve(b);if(a&&b&&a!==b){nodes.get(a).adj.add(b);nodes.get(b).adj.add(a);}};
 for(const [key,n] of Object.entries(data.nodes))if(n){for(const b of [...arr(n.in),...arr(n.out)])link(key,b);const node=nodes.get(resolve(key));if(node)for(const c of arr(n.connections)){const target=resolve(c?.to);if(target)link(key,target);if(target&&node.adj.has(target)&&Number.isFinite(c.orbitX)&&Number.isFinite(c.orbitY))node.arcs.set(target,{x:c.orbitX,y:c.orbitY});}}
 for(const e of Object.values(data.edges??{})){if(!e)continue;if(Array.isArray(e))link(e[0],e[1]);else {const from=e.from??e.source??e.start??e.node1,to=e.to??e.target??e.end??e.node2;link(from,to);const a=nodes.get(resolve(from)),b=nodes.get(resolve(to));if(a&&b&&Number.isFinite(e.orbitX)&&Number.isFinite(e.orbitY)){const arc={x:e.orbitX,y:e.orbitY};a.arcs.set(b.id,arc);b.arcs.set(a.id,arc);}}}
 for(const n of nodes.values()){n.mods=parse(n.stats);n.legal=!n.other&&!n.asc&&!n.special&&(n.kind!=='keystone'||n.own||(n.name==='Crimson Assault'&&n.mods.unknown.length===0&&n.mods.known.length===3&&n.mods.v.alwaysAggravate===1&&n.mods.v.bleedBaseOne===1&&Math.abs(n.mods.v.moreBleed-1.5)<1e-9))&&n.positioned;}
 // 1.0.0c: exact corrected edges unavailable. Exclude the identifiable wheel, never invent edges.
 const great=[...nodes.values()].filter(n=>!n.asc&&n.kind==='notable'&&n.name.trim().toLowerCase()==='greatsword');
 const blocked=new Set();for(const n of great){blocked.add(n.id);if(n.group!=null)for(const a of nodes.values())if(!a.asc&&!a.own&&!a.other&&String(a.group)===String(n.group))blocked.add(a.id);else{} }
 for(const id of blocked){const n=nodes.get(id);n.legal=false;n.patchBlocked=true;}
 const g={nodes,start,ascNames,patchBlocked:[...blocked],patchStatus:great.length?'Greatsword wheel conservatively excluded (not a verified edge repair).':'Greatsword wheel not identified; live topology not verified.'};const reachable=bfs(g,new Set([start])).dist;g.reachable=reachable;g.missing=[...nodes.values()].filter(n=>!n.positioned).length;if(reachable.size<2)throw Error('No connected ordinary nodes. Export schema may differ; refusing to invent edges.');return g;
}
const fields=['generic','hitOnly','physical','lightning','speed','bleedMag','bleedChance','bleedChanceInc','bleedDuration','shockMag','shockChance','shockDuration','critChance','critBonus','life','armour','evasion','resist','mana','cost','accuracy','move','area','flatLife','str','dex','int','moreGeneric','morePhysical','moreLightning','moreSpeed','moreBleed','moreShock','bleedBaseOne','alwaysAggravate','strikeDamage','strikeSpeed','inactiveNodes','bleedFaster','critBleedMag','critShockMag','lifeCost','flatArmour','flatEvasion','deflectFromEvasion','deflectInc','flatDeflection','armourElemental','armourFire','armourCold','armourLightning','resFire','resCold','resLightning','flexAttr','reqReduction'];const zero=()=>Object.fromEntries(fields.map(k=>[k,(k.startsWith('more')||k.startsWith('taken'))?1:0]));
function parseCoreLegacy(stats){const v=zero(),unknown=[],known=[];for(const raw of stats){let t=raw.toLowerCase().trim().replace(/\s+/g,' ');let m=t.match(/^([+-]?\d+(?:\.\d+)?)% (increased|reduced|more|less) (.+)$/);let k=null,val=0,mode='';if(m){val=+m[1]*(/reduced|less/.test(m[2])?-1:1);mode=m[2];let s=m[3]; // only exact patterns and guaranteed weapon context
 s=s.replace(/ (?:while dual wielding|while dual-wielding|with swords|with one handed swords|with one-handed swords|with one handed weapons|with one-handed weapons|while wielding a sword)$/,'');
 if(s==='damage with hits'&&/increased|reduced/.test(mode))k='hitOnly';else if(/^(?:damage with strikes|strike damage|damage with strike skills)$/.test(s)&&/increased|reduced/.test(mode))k='strikeDamage';else if(/^(?:attack speed with strikes|attack speed with strike skills)$/.test(s)&&/increased|reduced/.test(mode))k='strikeSpeed';else if(/^(?:damage|attack damage|melee damage|damage with attacks)$/.test(s))k='generic';else if(s==='physical damage'||s==='physical attack damage'||s==='physical damage with attacks')k='physical';else if(s==='lightning damage'||s==='lightning damage with attacks'||s==='elemental damage'||s==='elemental damage with attacks')k='lightning';else if(s==='attack speed'||s==='melee attack speed')k='speed';else if(/^(?:magnitude of bleeding(?: you inflict)?|bleeding magnitude)$/.test(s))k='bleedMag';else if(/^(?:chance to inflict bleeding(?: on hit)?|chance to bleed)$/.test(s))k='bleedChanceInc';else if(/^(?:bleeding duration|duration of bleeding(?: you inflict)?)$/.test(s))k='bleedDuration';else if(/^(?:magnitude of shock(?: you inflict)?|shock magnitude|effect of shock(?: you inflict)?)$/.test(s))k='shockMag';else if(/^(?:chance to shock|chance to inflict shock)$/.test(s))k='shockChance';else if(/^(?:shock duration|duration of shock(?: you inflict)?)$/.test(s))k='shockDuration';else if(s==='critical hit chance'||s==='critical strike chance')k='critChance';else if(s==='critical damage bonus'||s==='critical hit damage bonus')k='critBonus';else if(s==='maximum life')k='life';else if(/^(?:armour and evasion(?: rating)?|evasion rating and armour)$/.test(s)&&/increased|reduced/.test(mode)){v.armour+=val;v.evasion+=val;known.push(raw);continue;}else if(s==='armour')k='armour';else if(s==='evasion rating')k='evasion';else if(s==='maximum mana'||s==='mana regeneration rate')k=s==='maximum mana'?null:'mana';else if(/^(?:mana cost of skills|mana cost)$/.test(s))k='cost';else if(/^(?:life cost of skills|life cost)$/.test(s)&&/increased|reduced/.test(mode))k='lifeCost';else if(/^(?:cost of skills|skill cost)$/.test(s)&&/increased|reduced/.test(mode)){v.cost+=val;v.lifeCost+=val;known.push(raw);continue;}else if(/^(?:magnitude of bleeding(?: you inflict)? with critical hits|bleeding magnitude with critical hits)$/.test(s)&&/increased|reduced/.test(mode))k='critBleedMag';else if(/^(?:magnitude of (?:shock|non-damaging ailments)(?: you inflict)? with critical hits)$/.test(s)&&/increased|reduced/.test(mode))k='critShockMag';else if(s==='accuracy rating')k='accuracy';else if(s==='movement speed')k='move';else if(s==='area of effect')k='area';else if(s==='ailment application'){if(mode==='increased'||mode==='reduced'){v.bleedChanceInc+=val;v.shockChance+=val;known.push(raw);continue;}}else if(/^(?:magnitude of damaging ailments(?: you inflict)?|magnitude of ailments(?: you inflict)?)$/.test(s)&&/increased|reduced/.test(mode)){v.bleedMag+=val;if(!s.includes('damaging'))v.shockMag+=val;known.push(raw);continue;}
 if(k&&/more|less/.test(mode)){k=({generic:'moreGeneric',physical:'morePhysical',lightning:'moreLightning',speed:'moreSpeed',bleedMag:'moreBleed',shockMag:'moreShock'})[k];if(k)v[k]*=Math.max(0,1+val/100);}
 else if(k)v[k]+=val;
 }else if((m=t.match(/^([+-]?\d+(?:\.\d+)?)% chance to (?:inflict bleeding(?: on hit)?|bleed(?: on hit)?)$/))){k='bleedChance';v[k]+=+m[1];}else if((m=t.match(/^\+?(\d+) to (maximum life|strength|dexterity|intelligence)$/))){k=({'maximum life':'flatLife',strength:'str',dexterity:'dex',intelligence:'int'})[m[2]];v[k]+=+m[1];}else if((m=t.match(/^([+-]?\d+)% to (?:all elemental resistances|all resistances)$/))){k='resist';v[k]+=+m[1];}
 if(!k&&(m=t.match(/^bleeding you inflict deals damage (\d+(?:\.\d+)?)% (faster|slower)$/))){k='bleedFaster';v[k]+=+m[1]*(m[2]==='slower'?-1:1);}
 if(!k&&t==='bleeding you inflict is aggravated'){k='alwaysAggravate';v[k]+=1;}else if(!k&&t==='base bleeding duration is 1 second'){k='bleedBaseOne';v[k]+=1;}
 if(k)known.push(raw);else unknown.push(raw);
 }return {v,known,unknown};}
// Exact export patterns, no keyword-based damage credit.
function parseCore(stats){
 const v=zero(),known=[],unknown=[];
 for(const raw of stats){
  let t=clean(raw).trim().toLowerCase().replace(/\s+/g,' '),m,k;
  if((m=t.match(/^gain deflection rating equal to (\d+(?:\.\d+)?)% of evasion rating$/)))v.deflectFromEvasion+=+m[1];
  else if((m=t.match(/^([+-]?\d+(?:\.\d+)?)% (increased|reduced) deflection rating$/)))v.deflectInc+=+m[1]*(m[2]==='reduced'?-1:1);
  else if((m=t.match(/^\+?(\d+) to (armour|evasion rating|deflection rating)$/)))v[{'armour':'flatArmour','evasion rating':'flatEvasion','deflection rating':'flatDeflection'}[m[2]]]+=+m[1];
  else if((m=t.match(/^\+?(\d+(?:\.\d+)?)% of armour also applies to (elemental|fire|cold|lightning) damage$/)))v[{'elemental':'armourElemental','fire':'armourFire','cold':'armourCold','lightning':'armourLightning'}[m[2]]]+=+m[1];
  else if((m=t.match(/^([+-]?\d+(?:\.\d+)?)% to (fire|cold|lightning) resistance$/)))v[{'fire':'resFire','cold':'resCold','lightning':'resLightning'}[m[2]]]+=+m[1];
  else if((m=t.match(/^([+-]?\d+(?:\.\d+)?)% (increased|reduced) armour, evasion and energy shield$/))){const a=+m[1]*(m[2]==='reduced'?-1:1);v.armour+=a;v.evasion+=a;}
  else if((m=t.match(/^\+?(\d+) to any attribute$/)))v.flexAttr+=+m[1];
  else if((m=t.match(/^\+?(\d+) to (all attributes|strength and dexterity|strength and intelligence|dexterity and intelligence)$/))){for(const [a,k] of [['strength','str'],['dexterity','dex'],['intelligence','int']])if(m[2]==='all attributes'||m[2].includes(a))v[k]+=+m[1];}
  else if((m=t.match(/^attacks with one[- ]handed weapons have (\d+(?:\.\d+)?)% increased chance to inflict ailments$/))){v.bleedChanceInc+=+m[1];v.shockChance+=+m[1];}
  else if((m=t.match(/^(\d+(?:\.\d+)?)% increased chance to inflict ailments$/))){v.bleedChanceInc+=+m[1];v.shockChance+=+m[1];}
  else if((m=t.match(/^equipment and skill gems have (\d+(?:\.\d+)?)% reduced attribute requirements$/)))v.reqReduction+=+m[1];
  else {
   // Both weapons are one-handed melee swords in the supported profile.
   t=t.replace(/ with one[- ]handed melee weapons$/,' with one handed weapons').replace(/ attack physical damage$/,' physical attack damage');
   const q=parseCoreLegacy([t]);for(const k of fields)v[k]=k.startsWith('more')||k.startsWith('taken')?v[k]*q.v[k]:v[k]+q.v[k];
   if(q.unknown.length)unknown.push(raw);else known.push(raw);continue;
  }
  known.push(raw);
 }
 return {v,known,unknown};
}
// Only explicit, supported conditions are eligible for numerical credit. No inference from ascendancy name.
const conditions={
 allyUptime:{label:'Ally in your Presence',suffix:/ (?:while|if|when) (?:you have an ally in your presence|an ally is in your presence|you have a nearby ally|you have an ally nearby)$/i},
 swapUptime:{label:'Swapped weapons recently',suffix:/ (?:while|if|when) you (?:have )?swapped weapons recently$/i},
 parryUptime:{label:'Parried recently',suffix:/ (?:while|if|when) you (?:have )?parried recently$/i},
 readyUptime:{label:'Ready Stance',suffix:/ (?:while|when) in ready stance$/i},
 bloodUptime:{label:'Blood Stance',suffix:/ (?:while|when) in blood stance$/i},
 sandUptime:{label:'Sand Stance',suffix:/ (?:while|when) in sand stance$/i},
 frenzyUptime:{label:'At least one Frenzy Charge',suffix:/ (?:while|if) you have (?:a|at least one) frenzy charge$/i},
 rageUptime:{label:'Have Rage',suffix:/ (?:while|if) you have rage$/i},
 bleedEnemyUptime:{label:'Enemy bleeding',suffix:/ (?:against bleeding enemies|against enemies that are bleeding|against enemies affected by bleeding)$/i},
 movingUptime:{label:'Moving (manual)',suffix:/ while moving$/i},
 recentHitUptime:{label:'You hit an enemy recently (manual)',suffix:/ if you have hit an enemy recently$/i},
 recentTakenHitUptime:{label:'You were hit recently (manual)',suffix:/ if you have been hit recently$/i},
 shockEnemyUptime:{label:'Enemy shocked',suffix:/ (?:against shocked enemies|against enemies that are shocked|against enemies affected by shock)$/i}
};
// A blank status field is automatic. A saved 0 is an explicit override.
const automaticKeys=new Set(['bleedEnemyUptime','shockEnemyUptime']);
function conditionValue(b,k){
 const x=b[k];
 if(automaticKeys.has(k)&&(x==null||x===''||x===-1))return -1;
 return clamp(Number(x)||0,0,100);
}
function parse(stats,b={}){
 let v=zero();const known=[],unknown=[],inactive=[],conditional=[];
 for(const raw of stats){const text=clean(raw).trim().replace(/^Skills used while Readied have (\d+(?:\.\d+)?)% increased Bleeding Magnitude$/i,'$1% increased Bleeding Magnitude while in ready stance');const match=Object.entries(conditions).find(([,c])=>c.suffix.test(text));
  if(!match){const r=parseCore([text]);v=add(v,r.v);known.push(...r.known);unknown.push(...r.unknown);continue;}
  const [key,c]=match,base=text.replace(c.suffix,''),r=parseCore([base]),uptime=conditionValue(b,key)/100;
  if(r.unknown.length){unknown.push(raw);continue;}
  // Only additive conditional modifiers are modeled; nonlinear effects require a separate state simulation.
  if(!/^([+-]?\d+(?:\.\d+)?)% (increased|reduced) /i.test(base)||fields.some(k=>k.startsWith('more')&&r.v[k]!==1)){unknown.push(raw);continue;}
  if(uptime<0){
   // Keep auto modifiers separate until both the candidate and encounter are known.
   const values=(v.auto??={})[key]??={};
   for(const k of fields)if(!k.startsWith('more')&&!k.startsWith('taken')&&r.v[k])
     values[k]=(values[k]||0)+r.v[k];
   known.push(raw);conditional.push({raw,key,auto:true});continue;
  }
  if(!uptime){inactive.push(raw);conditional.push({raw,key,uptime:0});continue;}
  for(const k of fields)if(!k.startsWith('more')&&!k.startsWith('taken'))r.v[k]*=uptime;
  v=add(v,r.v);known.push(raw);conditional.push({raw,key,uptime});
 }
 // A tiny transparent tie preference discourages wholly inactive conditional travel when alternatives exist.
 if(inactive.length&&!known.length&&!unknown.length)v.inactiveNodes=1;
 return {v,known,unknown,inactive,conditional};
}
function configure(g,b={}){const key=JSON.stringify(Object.keys(conditions).map(k=>conditionValue(b,k)));if(g.conditionKey===key)return g;for(const n of g.nodes.values())if(n.stats.some(t=>/^Skills used while Readied have /i.test(t)||Object.values(conditions).some(c=>c.suffix.test(t))))n.mods=parse(n.stats,b);g.conditionKey=key;return g;}
function add(a,b){const c={};for(const k of fields)c[k]=(k.startsWith('more')||k.startsWith('taken'))?a[k]*b[k]:a[k]+b[k];
 if(a.auto||b.auto){
  c.auto={};
  for(const key of automaticKeys){
   const left=a.auto?.[key],right=b.auto?.[key];
   if(!left&&!right)continue;
   const merged=c.auto[key]={...left};
   if(right)for(const [k,value] of Object.entries(right))merged[k]=(merged[k]||0)+value;
  }
 }
 return c;
}
function aggregate(g,ids){let v=zero();for(const id of ids)if(id!==g.start)v=add(v,g.nodes.get(id).mods.v);return v;}
// v1.3: limited, patch-reviewed equipment/support/persistent skill model.
const kitDefaults={weaponMode:0,mainMin:80,mainMax:140,mainLightMin:0,mainLightMax:0,mainAPS:1.8,offMin:80,offMax:140,offLightMin:0,offLightMax:0,offAPS:1.8,primaryCoeff:100,primaryHits:1,primaryCadence:100,secondaryCoeff:100,secondaryHits:1,secondaryCadence:100,candidateMin:0,candidateMax:0,candidateLightMin:0,candidateLightMax:0,candidateAPS:1.8,primarySupports:0,secondarySupports:0,socketCount:3,supportPool:63,spiritMode:0,spiritBudget:60,spiritMask:1,spiritOther:0,heraldMagnitude:20,attritionPresence:30,attritionCap:50,windEvadeBonus:0,thunderClearDps:0};
// Inputs are displayed local weapon damage (already includes local modifiers). No automatic claim about exact skill coefficients.
function weaponStats(b,prefix){const n=k=>Math.max(0,Number(b[prefix+k])||0);return {physical:(n('Min')+n('Max'))/2,lightning:(n('LightMin')+n('LightMax'))/2,aps:n('APS')};}
function weaponBaseline(b){if(b.weaponMode!==1)return b;const a=weaponStats(b,'main'),o=weaponStats(b,'off'),aps=a.aps>0&&o.aps>0?2/(1/a.aps+1/o.aps):0,p=(a.physical+o.physical)/2,l=(a.lightning+o.lightning)/2;return {...b,physical:p*b.primaryCoeff/100,lightning:l*b.primaryCoeff/100,rate:aps*b.primaryCadence/100*b.primaryHits,secondaryPhysical:p*b.secondaryCoeff/100,secondaryLightning:l*b.secondaryCoeff/100,secondaryRate:aps*b.secondaryCadence/100*b.secondaryHits};}
const supportCatalog=[{name:'Rapid Attacks II',family:'speed',speed:20,cost:1},{name:'Deep Cuts I',family:'deep',bleed:1.75,hit:.75,cost:1},{name:'Deep Cuts II',family:'deep',bleed:2,hit:.7,cost:1},{name:'Brutality II',family:'brutality',gainP:.3,element:.5,cost:1.2},{name:'Lightning Attunement',family:'lightning',gainL:.25,cost:1},{name:'Bleed I',family:'chance',chance:50,cost:1.2}];
function supports(mask,skill,slots=3){const selected=supportCatalog.filter((_,i)=>(mask>>>i)&1);if(!Number.isInteger(mask)||mask<0||mask>=64||selected.length>slots||new Set(selected.map(x=>x.family)).size!==selected.length)throw Error('Invalid support selection: duplicate family or socket limit.');if(mask&&['custom','bloodiedGore','swordBlood','perforateWave','cycloneBlood','chargedReady','sandScour'].includes(skill))throw Error('Support model unavailable for this component; use manual hit inputs.');const r={speed:0,bleed:1,hit:1,gainP:0,gainL:0,element:1,chance:0,cost:1};for(const x of selected){r.speed+=x.speed||0;r.bleed*=x.bleed??1;r.hit*=x.hit??1;r.gainP+=x.gainP||0;r.gainL+=x.gainL||0;r.element*=x.element??1;r.chance+=x.chance||0;r.cost*=x.cost??1;}return r;}
function validSupportMasks(skill,slots=3,pool=63){const out=[];for(let m=0;m<64;m++){if(m&~pool)continue;try{supports(m,skill,slots);out.push(m);}catch{}}return out;}
const spiritCatalog=['Herald of Blood','Attrition','Wind Dancer','Herald of Thunder'];
function spirit(b){if(b.spiritMode!==1)return {herald:b.heraldBleed??0,attrition:0,wind:0,thunder:0};const mask=b.spiritMask??0,spent=spiritCatalog.filter((_,i)=>(mask>>>i)&1).length*30+Math.max(0,b.spiritOther??0);if(!Number.isInteger(mask)||mask<0||mask>15||spent>(b.spiritBudget??60))throw Error('Spirit allocation exceeds available budget.');return {herald:mask&1?clamp(b.heraldMagnitude,0,26):0,attrition:mask&2?Math.min(Math.max(0,b.attritionCap),Math.floor(Math.max(0,b.attritionPresence)/2)):0,wind:mask&4?clamp(b.windEvadeBonus,0,100):0,thunder:mask&8?Math.max(0,b.thunderClearDps):0};}
// Comparable scores use the same reference baseline, NOT each kit's own zero-passive baseline.
function kitRank(b,v,profile,def,kind){const ref={...b,primarySupports:0,secondarySupports:0,spiritMode:0,heraldBleed:0},rows=[];const addRow=(label,c)=>{try{const m=evaluator(c,profile,def,ref)(v);rows.push({label,baseline:c,...m});}catch{}};if(kind==='supports'){const p=validSupportMasks(b.skill,b.socketCount,b.supportPool),q=(b.secondaryShare>0||b.cycleMode===1)?validSupportMasks(b.secondarySkill,b.socketCount,b.supportPool):[0];for(const x of p)for(const y of q)addRow('Primary: '+supportNames(x)+' | Secondary: '+supportNames(y),{...b,primarySupports:x,secondarySupports:y});}else if(kind==='spirit'){for(let m=0;m<16;m++){if((m&4)&&!(b.windEvadeBonus>0)||(m&8)&&!(b.thunderClearDps>0))continue;addRow(spiritCatalog.filter((_,i)=>(m>>>i)&1).join(' + ')||'No modeled reservation',{...b,spiritMode:1,spiritMask:m});}}else{addRow('Current pair',{...b,weaponMode:1});if(b.candidateMax>0||b.candidateLightMax>0)for(const hand of ['main','off']){const c={...b,weaponMode:1};for(const k of ['Min','Max','LightMin','LightMax','APS'])c[hand+k]=b['candidate'+k];addRow('Replace '+hand+' hand',c);}}return rows.sort((a,b)=>b.score-a.score);}
function supportNames(mask){return supportCatalog.filter((_,i)=>(mask>>>i)&1).map(x=>x.name).join(' + ')||'None';}

const defaults={...kitDefaults,searchDepth:1,ratingMode:0,baseArmourRating:0,baseEvasionRating:0,baseDeflectionRating:0,baseDeflectFromEvasion:0,baseArmourElemental:0,armourIncExisting:0,evasionIncExisting:0,deflectIncExisting:0,enemyAccuracy:400,clearIncomingHit:250,bossIncomingHit:1000,incomingPhysShare:60,baseStr:0,baseDex:0,baseInt:0,reqStr:0,reqDex:0,reqInt:0,...Object.fromEntries(Object.keys(conditions).map(k=>[k,automaticKeys.has(k)?-1:0])),physical:110,lightning:45,rate:1.8,hit:90,bleed:40,crit:5,critBonus:100,aggravate:25,conversion:0,life:900,armour:25,evasion:20,resist:35,manaRegen:18,manaCost:8,bossThreshold:1200,clearThreshold:250,bossRes:25,clearRes:0,bossPhys:20,clearPhys:5,skill:'custom',secondarySkill:'charged',secondaryShare:0,secondaryPhysical:110,secondaryLightning:45,secondaryRate:1.8,secondaryBleed:0,secondaryMana:8,karui:0,lifeCostPerUse:0,secondaryLifeCostPerUse:0,lifeCostEffect:1,secondaryLifeCostEffect:1,heraldBleed:0,weaknessUptime:0,cycleMode:0,cycleWait:2,cycleReady:0.8,cycleHaem:1,cycleHaemHit:90,cycleHaemTime:0.8,cycleHaemMana:20,cycleDash:1,cycleDashHit:110,cycleDashTime:0.6,cycleDashMana:40,cycleDashCooldown:4.5,cycleDashPct:45,cycleEnemyLife:20000,cycleHitBloodPct:0,cycleLeechPct:0,prefBoss:100,prefClear:100,prefSpeed:100,prefMove:100,prefDef:100,prefSustain:100,prefBleed:100};
// Versioned component profiles. A component is a single modeled hit stream, not the entire skill.
// Sources: https://poe2db.tw/us/Charged_Slash, /Bloodied_Blade, /Perforate, /Cyclone (1.0 data).
const skills={
 swordSlash:{name:'Sword Slash · strike',conversion:0,shock:1,bleed:1,guaranteed:false,strike:true,note:'Alternating sword hits. Base mana cost is zero; enter 0 Mana/hit if unchanged. Excludes stance waves.'},
 swordBlood:{name:'Sword Slash · blood wave',conversion:0,shock:1,bleed:1,guaranteed:true,strike:false,note:'Blood Stance wave guarantees bleeding. Enter effective wave hit damage and frequency, not combined strike DPS.'},
 skewer:{name:'Skewer · individual weapon hit',conversion:0,shock:1,bleed:1,guaranteed:false,strike:true,note:'Include its dual-wield 30% more damage in the effective per-hit input and both separate hits in hit rate. Weakness damage bonus is a separate manual uptime; Life-loss effect is not scored.'},
 sandScour:{name:'Sand Scour · hit stream',conversion:0,shock:1,bleed:1,guaranteed:false,strike:true,note:'Enter actual hit frequency and damage. Blind, stun, channel costs and sand effects are not simulated. Karui bonus should be set to zero for unverified channel behavior.'},
 custom:{name:'Custom melee hit',conversion:0,shock:1,bleed:1,guaranteed:false,strike:false,note:'Generic melee attack. Enter effective hit size, rate and ailment chance.'},
 charged:{name:'Charged Slash · base slash',conversion:75,shock:4.25,bleed:1,guaranteed:false,strike:true,note:'Base slash converts 75% of physical to lightning and has a 4.25× shock chance multiplier. Enter effective per-hit damage and hit rate including separate weapon hits.'},
 chargedReady:{name:'Charged Slash · readied spin',conversion:75,shock:0,bleed:1,guaranteed:false,strike:true,note:'Readied spin cannot shock. Its projectile component is not modeled; use separate custom assumptions if needed.'},
 bloodied:{name:'Bloodied Blade · strikes',conversion:0,shock:1,bleed:1,guaranteed:false,strike:true,note:'Models the strikes only. Enter effective hit rate including extra dual-wield hits; does not assume an explosion.'},
 bloodiedGore:{name:'Bloodied Blade · gore explosion',conversion:0,shock:1,bleed:1,guaranteed:true,strike:false,note:'Gore explosion guarantees bleed; only occurs after the qualifying parry/charge. Use actual effective trigger rate. No ordinary strike damage credit.'},
 perforate:{name:'Perforate · drill',conversion:0,shock:1,bleed:5,guaranteed:true,strike:false,note:'Drill guarantees bleed with 5× magnitude. Enter drill hit size and effective hit rate; other combo hits and waves are excluded.'},
 perforateWave:{name:'Perforate · blood wave',conversion:0,shock:1,bleed:1,guaranteed:true,strike:false,note:'Blood waves guarantee bleed. Only enter the waves actually hitting the target; stance availability is not simulated.'},
 cyclone:{name:'Cyclone · base spin',conversion:0,shock:1,bleed:1,guaranteed:false,strike:true,note:'Enter actual effective hit rate and mana per hit, not tooltip mana/sec. Ground surfaces, start/end animation and stance effects are excluded.'},
 cycloneBlood:{name:'Cyclone · blood wave',conversion:0,shock:1,bleed:1,guaranteed:true,strike:false,note:'Blood-enhanced wave guarantees bleed. Enter averaged wave rate including time spent outside enhancement; spin hits are separate.'}
};
function scenario(v,b,which){
 // One unconditioned pass. A conditional bonus cannot trigger itself or
 // bootstrap another condition. Re-evaluate for every route, kit and encounter.
 const base=scenarioCore(v,b,which);
 const weights={bleedEnemyUptime:base.bleedU,shockEnemyUptime:base.shockU};
 let applied;
 if(v.auto)for(const [key,stats] of Object.entries(v.auto)){
  if(!weights[key])continue;
  applied??={...v};
  for(const [k,val] of Object.entries(stats))applied[k]+=val*weights[key];
 }
 const out=applied?scenarioCore(applied,b,which):base;
 out.autoUptime=weights;
 out.sustainedRate=out.cycle?out.rate:out.rate*out.sustain;
 return out;
}
function scenarioCore(v,b,which){b=weaponBaseline(b);const persistent=spirit(b);b={...b,heraldBleed:persistent.herald};const inc=x=>Math.max(.01,1+x/100);const boss=which==='boss',threshold=boss?b.bossThreshold:b.clearThreshold,res=boss?b.bossRes:b.clearRes,mit=boss?b.bossPhys:b.clearPhys,duration=boss?30:3;
 const hit=clamp(b.hit/100*Math.pow(inc(v.accuracy),.35),0,1),crit=clamp(b.crit/100*inc(v.critChance),0,1),bonus=Math.max(0,b.critBonus/100*inc(v.critBonus)),critFactor=1+crit*bonus;
 const mix=clamp((b.secondaryShare??0)/100,0,1),primary=skills[b.skill]??skills.custom,secondary=skills[b.secondarySkill]??skills.charged;
 function stream(skill,physical,lightning,rate,bleed,cost,share,lifeCost,effect,sup){const conversion=1-(1-skill.conversion/100)*(1-clamp(b.conversion/100,0,1));const generic=v.generic+(skill.strike?v.strikeDamage:0);
  const karuiAdded=b.karui===1?.15*Math.max(0,lifeCost??0)*sup.cost*inc(v.lifeCost)*Math.max(0,effect??1):0;physical+=karuiAdded;const raw=physical+lightning;
  const p=(physical*(1-conversion)+raw*sup.gainP)*inc(generic+v.physical)*v.moreGeneric*v.morePhysical,l=(lightning+physical*conversion+raw*sup.gainL)*inc(generic+v.lightning)*v.moreGeneric*v.moreLightning*sup.element;
  const r=rate*share*inc(v.speed+sup.speed+(skill.strike?v.strikeSpeed:0))*v.moreSpeed,lightMit=l*clamp(1-res/100,0,2),prob=lightMit*sup.hit/Math.max(1,threshold)/4*inc(v.shockChance)*skill.shock;
  const hitP=p*inc(generic+v.physical+v.hitOnly)/inc(generic+v.physical);
  const hitL=lightMit*inc(generic+v.lightning+v.hitOnly)/inc(generic+v.lightning);
  return {p,hitP,hitL,baseRate:rate*share*inc(sup.speed),lightMit,hitFactor:sup.hit,rate:r,cost:cost*sup.cost*inc(v.cost),karuiAdded,normalShock:(1-crit)*clamp(prob,0,1),criticalShock:crit*clamp(prob*(1+bonus),0,1),bleedChance:skill.guaranteed?1:clamp((bleed+v.bleedChance+sup.chance)/100*inc(v.bleedChanceInc),0,1),bleedMultiplier:skill.bleed*sup.bleed};}
 const streams=[stream(primary,b.physical,b.lightning,b.rate,b.bleed,b.manaCost,1-mix,b.lifeCostPerUse,b.lifeCostEffect,supports(b.primarySupports??0,b.skill,b.socketCount??3))];if(mix>0)streams.push(stream(secondary,b.secondaryPhysical??b.physical,b.secondaryLightning??b.lightning,b.secondaryRate??b.rate,b.secondaryBleed??0,b.secondaryMana??b.manaCost,mix,b.secondaryLifeCostPerUse,b.secondaryLifeCostEffect,supports(b.secondarySupports??0,b.secondarySkill,b.socketCount??3)));
 const demand=streams.reduce((a,x)=>a+x.rate*x.cost,0),mana=b.manaRegen*inc(v.mana),sustain=demand>0?clamp(mana/demand,0,1):1,rate=streams.reduce((a,x)=>a+x.rate,0);
 function uptime(lambda,ttl){if(lambda<=0||ttl<=0)return 0;let a=Math.min(duration,ttl);return (a-(-Math.expm1(-lambda*a))/lambda+Math.max(0,duration-a)*(-Math.expm1(-lambda*a)))/duration;}
 let shockNormal=0,shockCritical=0,direct=0,lightning=0,bleeds=[];const faster=inc(v.bleedFaster),ttl=(v.bleedBaseOne>0?1:8)*inc(v.bleedDuration)/faster,moving=v.alwaysAggravate>0?1:clamp(b.aggravate/100,0,1);
 for(const x of streams){const hits=x.rate*hit*sustain;shockNormal+=hits*x.normalShock;shockCritical+=hits*x.criticalShock;direct+=(x.hitP*clamp(1-mit/100,0,1)+x.hitL)*hits*critFactor*x.hitFactor;lightning+=x.hitL*hits*critFactor*x.hitFactor;
  if(x.p>0&&hits*x.bleedChance>0){const mag=.3*x.p*inc(v.bleedMag+(b.heraldBleed??0))*v.moreBleed*x.bleedMultiplier*(1+moving)*faster,arrival=hits*x.bleedChance;bleeds.push({mag,arrival:arrival*(1-crit)},{mag:mag*(1+bonus)*inc(v.bleedMag+(b.heraldBleed??0)+v.critBleedMag)/inc(v.bleedMag+(b.heraldBleed??0)),arrival:arrival*crit});}}
 // Expected strongest active bleed: integrate magnitude tiers, never sum simultaneous bleeds.
 bleeds.sort((a,b)=>b.mag-a.mag);let lambda=0,bleed=0;for(let i=0;i<bleeds.length;i++){lambda+=bleeds[i].arrival;bleed+=(bleeds[i].mag-(bleeds[i+1]?.mag??0))*uptime(lambda,ttl);}const bleedU=uptime(lambda,ttl);
 const shockTTL=8*inc(v.shockDuration),shockU=uptime(shockNormal+shockCritical,shockTTL),normalMag=clamp(.2*inc(v.shockMag)*v.moreShock,0,1),critMag=clamp(.2*inc(v.shockMag+v.critShockMag)*v.moreShock,0,1),shock=1+Math.min(normalMag,critMag)*shockU+Math.abs(critMag-normalMag)*uptime(critMag>=normalMag?shockCritical:shockNormal,shockTTL);const weak=1+.2*clamp((b.weaknessUptime??0)/100,0,1);bleed*=shock*weak;direct*=shock*weak;lightning*=shock*weak;if(!boss){direct+=persistent.thunder;lightning+=persistent.thunder;}
 const life=(b.life+v.flatLife+(b.karui===1?200:0))*inc(v.life),defence=defenceEstimate(v,b,boss,persistent.wind,life),ehp=defence.ehp;
 // Score resource improvements at fixed cadence so slowing down never earns sustain points.
 const referenceDemand=streams.reduce((sum,x)=>sum+x.baseRate*x.cost,0);
 const resourceCoverage=referenceDemand>0?clamp(mana/referenceDemand,0,1):1;
 const result={direct,bleed,lightning,resourceCoverage,total:direct+bleed,shockU,bleedU,ehp,defence,sustain,rate,move:inc(v.move),area:inc(v.area),life,crit,hit};
 const out=boss&&b.cycleMode===1&&b.skill==='perforate'&&b.secondarySkill==='charged'?{...result,...cycleEstimate(v,b,{hit,critFactor,crit,bonus,mit,res,threshold,weak,ttl,moving,faster})}:result;if(boss&&persistent.attrition){const factor=1+persistent.attrition/100;out.total+=out.direct*(factor-1);out.direct*=factor;out.lightning*=factor;}return out;}
// Bounded one-target rotation estimate. One effective qualifying hit per action;
// no stacking of bleeds or rupture as additional damage. Life loss is not hit DPS.
function cycleEstimate(v,b,c){const inc=x=>Math.max(.01,1+x/100),n=(k)=>Math.max(0,Number(b[k]??defaults[k])||0),pct=k=>clamp(n(k)/100,0,1),{hit,critFactor,crit,bonus,mit,res,threshold,weak,ttl,moving,faster}=c;
 const ps=supports(b.primarySupports??0,b.skill,b.socketCount??3),ss=supports(b.secondarySupports??0,b.secondarySkill,b.socketCount??3),plain=supports(0,'custom'),speed=inc(v.speed)*v.moreSpeed,strikeSpeed=inc(v.speed+v.strikeSpeed)*v.moreSpeed,attack=(p,l,conversion,strike,lifeCost=0,effect=1,sup=plain)=>{p+=b.karui===1?.15*lifeCost*sup.cost*inc(v.lifeCost)*effect:0;const raw=p+l,converted=p*conversion,incP=v.generic+v.physical+(strike?v.strikeDamage:0),incL=v.generic+v.lightning+(strike?v.strikeDamage:0);return {hitFactor:sup.hit,hp:inc(incP+v.hitOnly)/inc(incP),hl:inc(incL+v.hitOnly)/inc(incL),p:(p-converted+raw*sup.gainP)*inc(v.generic+v.physical+(strike?v.strikeDamage:0))*v.moreGeneric*v.morePhysical,l:(l+converted+raw*sup.gainL)*inc(v.generic+v.lightning+(strike?v.strikeDamage:0))*v.moreGeneric*v.moreLightning*sup.element*clamp(1-res/100,0,2)};};
 const extra=pct('conversion'),charge=attack(n('secondaryPhysical'),n('secondaryLightning'),1-.25*(1-extra),true,n('secondaryLifeCostPerUse'),n('secondaryLifeCostEffect'),ss),drill=attack(n('physical'),n('lightning'),extra,false,n('lifeCostPerUse'),n('lifeCostEffect'),ps),haem=attack(n('cycleHaemHit'),0,extra,true),dash=attack(n('cycleDashHit'),0,extra,false);
 const useH=n('cycleHaem')===1,useD=n('cycleDash')===1,ct=1/Math.max(.01,n('secondaryRate')/(b.weaponMode===1?Math.max(1,n('secondaryHits')):1)*inc(v.speed+v.strikeSpeed+ss.speed)*v.moreSpeed),pt=1/Math.max(.01,n('rate')/(b.weaponMode===1?Math.max(1,n('primaryHits')):1)*inc(v.speed+ps.speed)*v.moreSpeed),ht=useH?n('cycleHaemTime')/strikeSpeed:0,dt=useD?n('cycleDashTime')/speed:0;
 const ready=n('cycleReady'),wait=n('cycleWait'),baseTime=ct+pt+ready+wait+(useH?ready+ht:0)+dt;
 const cost=(n('manaCost')*ps.cost+n('secondaryMana')*ss.cost+(useH?n('cycleHaemMana'):0)+(useD?n('cycleDashMana'):0))*inc(v.cost),mana=n('manaRegen')*inc(v.mana),affordable=cost===0||mana>0,time=Math.max(.01,baseTime,useD?n('cycleDashCooldown'):0,cost/Math.max(.00001,mana));
 const physFactor=clamp(1-mit/100,0,1),prob=charge.l*charge.hitFactor/Math.max(1,threshold)/4*inc(v.shockChance)*4.25,shockChance=hit*((1-crit)*clamp(prob,0,1)+crit*clamp(prob*(1+bonus),0,1)),shockMag=clamp(.2*inc(v.shockMag+crit*v.critShockMag)*v.moreShock,0,1),shockU=shockChance*Math.min(1,8*inc(v.shockDuration)/time),shock=1+shockMag*shockU;
 const pHit=x=>x.p*x.hp*physFactor*critFactor*hit*weak*shock*x.hitFactor,allHit=x=>pHit(x)+x.l*x.hl*critFactor*hit*weak*shock*x.hitFactor;
 const bleedMag=.3*drill.p*inc(v.bleedMag+(b.heraldBleed??0))*v.moreBleed*5*ps.bleed*(1+moving)*faster*hit*(1-crit+crit*(1+bonus)*inc(v.bleedMag+(b.heraldBleed??0)+v.critBleedMag)/inc(v.bleedMag+(b.heraldBleed??0)))*weak*shock;
 const budget=bleedMag*ttl,preH=wait+(useH?ready+ht:0),naturalBefore=Math.min(budget,bleedMag*preH),rupture=useH?Math.min(Math.max(0,budget-naturalBefore),4*pHit(haem)*hit):0;
 const beforeDash=Math.min(budget,naturalBefore+rupture+bleedMag*dt),rest=Math.max(0,time-ct-pt-ready-preH-dt),bleedDamage=Math.min(budget,beforeDash+bleedMag*rest);
 const chargeHit=(charge.p*charge.hp*physFactor+charge.l*charge.hl)*critFactor*hit*weak*charge.hitFactor,physicalBefore=(charge.p*charge.hp*physFactor*critFactor*hit*weak*charge.hitFactor)+pHit(drill)+(useH?pHit(haem):0)+(useD?pHit(dash):0),hitsBefore=chargeHit+allHit(drill)+(useH?allHit(haem):0)+(useD?allHit(dash):0);
 const enemy=n('cycleEnemyLife'),bloodLoss=Math.min(enemy,beforeDash+physicalBefore*pct('cycleHitBloodPct'),beforeDash+hitsBefore),consumed=useD?bloodLoss*hit:0,payoff=Math.min(consumed*pct('cycleDashPct'),.1*enemy*time,Math.max(0,enemy-beforeDash-hitsBefore)),leech=consumed*pct('cycleLeechPct'),factor=affordable?1/time:0;
 const baseAttackTime=(key,hits,sup)=>1/Math.max(.01,n(key)/(b.weaponMode===1?Math.max(1,n(hits)):1)*inc(sup.speed));
 const fixedTime=baseAttackTime('secondaryRate','secondaryHits',ss)+baseAttackTime('rate','primaryHits',ps)+ready+wait+(useH?ready+n('cycleHaemTime'):0)+(useD?n('cycleDashTime'):0);
 const referenceTime=Math.max(.01,fixedTime,useD?n('cycleDashCooldown'):0);
 const resourceCoverage=cost>0?clamp(mana*referenceTime/cost,0,1):1;
 const direct=hitsBefore*factor,bleed=bleedDamage*factor,lifeLoss=payoff*factor;return {direct,bleed,resourceCoverage,lightning:(charge.l*charge.hl*critFactor*hit*weak*charge.hitFactor+(drill.l*drill.hl*drill.hitFactor+(useH?haem.l*haem.hl:0)+(useD?dash.l*dash.hl:0))*critFactor*hit*weak*shock)*factor,total:direct+bleed+lifeLoss,shockU:affordable?shockU:0,bleedU:affordable&&bleedMag>0?Math.min(1,ttl/time)*hit:0,rate:(2+Number(useH)+Number(useD))*factor,sustain:affordable?Math.min(1,Math.max(.01,baseTime,useD?n('cycleDashCooldown'):0)/time):0,cycle:{time,rupture:rupture*Number(affordable),bleedBudget:budget,bleedDamage:bleedDamage*Number(affordable),bloodLoss:consumed*Number(affordable),lifeLoss,leechPerSecond:leech*factor}};
}
// Against monsters: PoB CalcDefence.lua monsterHitChance and deflectChance.
// Armour uses the disclosed 10x incoming-hit approximation. No damage-over-time EHP claim.
function defenceEstimate(v,b,boss,wind,life){
 const n=(k,f=0)=>Math.max(0,Number(b[k]??f)||0),acc=Math.max(1,n('enemyAccuracy',400)),raw=Math.max(1,n(boss?'bossIncomingHit':'clearIncomingHit',boss?1000:250)),mode=b.ratingMode===1;
 const inc=(rating,existing,added,flat=0)=>Math.max(0,(rating+flat*(1+existing/100))*(Math.max(.01,1+(existing+added)/100)/(1+existing/100)));
 const ev0=clamp(n('evasion')/100,0,.949),ar0=clamp(n('armour')/100,0,.9);
 const baseE=mode?n('baseEvasionRating'):4*acc*ev0/Math.max(.001,.95-ev0),baseA=mode?n('baseArmourRating'):10*Math.max(1,n('bossIncomingHit',1000))*ar0/Math.max(.001,1-ar0);
 const E=inc(baseE,n('evasionIncExisting'),v.evasion,v.flatEvasion),A=inc(baseA,n('armourIncExisting'),v.armour,v.flatArmour);
 const di=n('deflectIncExisting'),baseD=Math.max(0,n('baseDeflectionRating')-baseE*n('baseDeflectFromEvasion')/100*(1+di/100));
 const D=inc(baseD+E*(n('baseDeflectFromEvasion')+v.deflectFromEvasion)/100*(1+di/100),di,v.deflectInc,v.flatDeflection);
 const evade=clamp(.95*E/(E+4*acc)+wind/100,0,.95),deflect=D<1?0:clamp(1.5*(1-acc/(acc+.12*D)),0,.95);
 const phys=clamp(n('incomingPhysShare',60)/100,0,1),elems=[['resFire','armourFire'],['resCold','armourCold'],['resLightning','armourLightning']].map(([r,a])=>({resist:clamp((Number(b.resist||0)+v.resist+v[r])/100,-1,.75),armour:A*Math.max(0,(n('baseArmourElemental')+v.armourElemental+v[a])/100)}));
 const reduce=(a,h)=>clamp(a/(a+10*Math.max(1,h)),0,.9);
 const damage=(h)=>phys*(1-reduce(A,h))+(1-phys)*elems.reduce((sum,e)=>sum+(1-e.resist)*(1-reduce(e.armour,h)),0)/3;
 const normal=damage(raw),deflected=.6*normal,expected=(1-evade)*((1-deflect)*normal+deflect*deflected);
 return {ehp:life/Math.max(.00001,expected),hitSurvival:life/Math.max(.00001,normal),evade,deflect,armour:reduce(A,raw),armourRating:A,evasionRating:E,deflectionRating:D,estimated:!mode,enemyAccuracy:acc,incomingHit:raw};
}
function attributes(v,b){
 const vals=['Str','Dex','Int'].map((key,i)=>{const base=Number(b['base'+key])||0,req=Math.ceil(Math.max(0,Number(b['req'+key])||0)*clamp(1-v.reqReduction/100,0,1));return {key,base,req,fixed:base+v[['str','dex','int'][i]]};});
 // Generic +5 nodes choose one attribute. Never credit one node to all three.
 let units=Math.floor(v.flexAttr/5),assigned={Str:0,Dex:0,Int:0};
 while(units>0){const a=vals.filter(x=>x.req>x.fixed+assigned[x.key]).sort((x,y)=>(y.req-y.fixed-assigned[y.key])-(x.req-x.fixed-assigned[x.key]))[0];if(!a)break;assigned[a.key]+=5;units--;}
 const missing=vals.reduce((n,x)=>n+Math.max(0,x.req-x.fixed-assigned[x.key]),0);
 return {missing,assigned,unassigned:units*5,details:vals.map(x=>({...x,total:x.fixed+assigned[x.key],missing:Math.max(0,x.req-x.fixed-assigned[x.key])}))};
}
const profiles={bleed:[.35,1.3,0,.25,.45,.12],lightning:[.55,0,1.2,.25,.45,.12],hybrid:[.65,.8,.1,.4,.5,.12],fast:[.85,.15,.1,.15,.45,.65],crit:[1,.12,.12,.15,.45,.15],balanced:[.9,.35,.1,.15,.85,.15],discover:[1,.2,.1,.2,.65,.2]};
// Damage streams contribute once to the damage objective. Specialization changes
// relative damage utility, not an additional multiplier on already counted damage.
function evaluator(b,profile='hybrid',def=1,reference=b){
 const baseC=scenario(zero(),reference,'clear'),baseB=scenario(zero(),reference,'boss'),p=k=>clamp(Number(b[k]??100)||0,0,300)/100;
 const ratio=(x,y)=>Math.log((Math.max(0,x)+1)/(Math.max(0,y)+1)),bp=profile==='bleed'?2.4:profile==='hybrid'?1.45:1,lp=profile==='lightning'?2.4:1;
 const dmg=a=>Math.max(0,a.total-a.bleed-a.lightning)+a.bleed*bp*p('prefBleed')+a.lightning*lp;
 // Extra value for closing the gap to surviving one configured unavoided hit.
 // Beyond that breakpoint ordinary EHP and hit survival still contribute.
 const cover=a=>clamp(a.defence.hitSurvival/a.defence.incomingHit,0,1);
 const scoreFor=(a,z)=>ratio(dmg(a),dmg(z))+(profile==='balanced'?.85:.50)*def*p('prefDef')*(.75*ratio(a.ehp,z.ehp)+.25*ratio(a.defence.hitSurvival,z.defence.hitSurvival)+.20*(cover(a)-cover(z)))
   +(profile==='fast'?.24:.10)*p('prefSpeed')*ratio(a.sustainedRate+1,z.sustainedRate+1)+.08*p('prefSustain')*(a.resourceCoverage-z.resourceCoverage)
   +.08*p('prefMove')*ratio(a.move,z.move)+.03*ratio(a.area,z.area)+(profile==='crit'?.08*(a.crit-z.crit):0);
 const refReq=attributes(zero(),reference).missing;
 return v=>{const c=scenario(v,b,'clear'),s=scenario(v,b,'boss'),attr=attributes(v,b);return {score:(.4*p('prefClear')*scoreFor(c,baseC)+.6*p('prefBoss')*scoreFor(s,baseB))/Math.max(.00001,.4*p('prefClear')+.6*p('prefBoss'))+.035*(refReq-attr.missing)-.003*v.inactiveNodes,clear:c,boss:s,attributes:attr};};
}
function bfs(g,selected,excluded=new Set(),maxDepth=Infinity){const dist=new Map(),prev=new Map(),q=[...selected];for(const k of q){dist.set(k,0);prev.set(k,null);}for(let i=0;i<q.length;i++)if(dist.get(q[i])<maxDepth)for(const n of g.nodes.get(q[i]).adj){if(!dist.has(n)&&!excluded.has(n)&&g.nodes.get(n).legal){dist.set(n,dist.get(q[i])+1);prev.set(n,q[i]);q.push(n);}}return {dist,prev};}
function path(id,prev){let p=[];if(!prev.has(id))return p;for(let k=id;prev.get(k)!==null;k=prev.get(k))p.push(k);return p.reverse();}
function valid(g,order,budget,excluded=new Set(),locks=new Set()){if(order.length!==budget)return false;const s=new Set([g.start]);for(const id of order){const n=g.nodes.get(id);if(!n?.legal||s.has(id)||excluded.has(id)||![...n.adj].some(k=>s.has(k)))return false;s.add(id);}return [...locks].every(k=>s.has(k));}
// Generate equal-length and one-point-longer alternative routes, plus connected
// unions of promising paths. Every candidate pays for each unique point once.
function routeCandidates(g,st,excluded,depth,ev,mode=1){
 const {dist,prev}=bfs(g,st.s,excluded,depth),rows=[],seen=new Set();
 const make=p=>{if(!p.length||p.length>depth||new Set(p).size!==p.length||p.some(k=>st.s.has(k)||excluded.has(k)||!g.nodes.get(k)?.legal))return;const key=[...p].sort().join(',');if(seen.has(key))return;seen.add(key);let v=st.v;for(const k of p)v=add(v,g.nodes.get(k).mods.v);const score=ev(v).score;rows.push({p,v,score,d:p.length,eff:(score-st.score)/Math.pow(p.length,.8),key});};
 for(const [id,d] of dist)if(d)make(path(id,prev));
 const sort=(a,b)=>b.eff-a.eff||b.score-a.score||a.key.localeCompare(b.key);rows.sort(sort);
 if(mode===0)return rows;
 const anchors=rows.slice(0,mode===2?18:10);
 for(let d=1;d<=depth;d++){const c=rows.find(x=>x.d===d);if(c&&!anchors.includes(c))anchors.push(c);}
 for(const c of anchors){const id=c.p.at(-1),d=c.d;for(const k of g.nodes.get(id).adj){const dk=dist.get(k);if(dk==null||dk>d||dk+1>depth||dk===0)continue;const p=path(k,prev);if(!p.includes(id))make([...p,id]);}}
 rows.sort(sort);const pairs=rows.slice(0,mode===2?12:8);
 // Combine distinct targets even when the best route to either alone is mediocre.
 for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){
  const a=pairs[i].p,b=pairs[j].p;if(a.at(-1)===b.at(-1))continue;
  const p=[...new Set([...a,...b])];if(p.length>Math.max(a.length,b.length)&&p.length<=depth)make(p);
 }
 return rows.sort(sort);
}
const depthSettings=[{width:0,fan:0,look:6,branch:0,powers:[.8,1]},{width:5,fan:6,look:8,branch:5,powers:[.55,.8,1,1.25]},{width:9,fan:9,look:10,branch:8,powers:[.55,.8,1,1.25]}];
function optimize(g,budget,b,profile,def=1,locks=new Set(),excluded=new Set(),legacy=null,context=zero(),deep=true){configure(g,b);if(!Number.isInteger(budget)||budget<0||budget>123)throw Error('Invalid ordinary passive budget.');const mode=deep?clamp(Math.round(Number(b.searchDepth??1)),0,2):0,cfg=depthSettings[mode],rawEval=evaluator(b,profile,def),cache=new Map(),ev=v=>{const key=fields.map(k=>v[k]).join(',')+(v.auto?JSON.stringify(v.auto):'');if(cache.has(key))return cache.get(key);const r=rawEval(add(context,v));if(cache.size<16000)cache.set(key,r);return r;};let root={s:new Set([g.start]),order:[],v:zero()};function extend(st,p){let v=st.v;for(const id of p)v=add(v,g.nodes.get(id).mods.v);return {s:new Set([...st.s,...p]),order:[...st.order,...p],v,score:ev(v).score};}root.score=ev(root.v).score;
 while([...locks].some(id=>!root.s.has(id))){const {dist,prev}=bfs(g,root.s,excluded,budget-root.order.length);const candidates=[...locks].filter(id=>!root.s.has(id)&&dist.has(id)).map(id=>path(id,prev)).sort((a,b)=>a.length-b.length||ev(extend(root,b).v).score-ev(extend(root,a).v).score);const p=candidates[0];if(!p?.length||root.order.length+p.length>budget)throw Error('Locked nodes cannot be connected within budget using the bounded search.');root=extend(root,p);}
 // Multi-start marginal cluster search, bounded path lookahead and alternative cost exponents. Full-build evaluation for every candidate. Keep best completed route, not a global optimum.
 let best=null;const legacyScore=legacy?new Map([...g.nodes].map(([k,n])=>[k,legacy(n,profile==='lightning'?'lightning':profile==='balanced'?'balanced':'hybrid',def)])):null;
 for(const power of legacy?[.72,.9,1,1.18]:cfg.powers){let st=root;while(st.order.length<budget){const {dist,prev}=bfs(g,st.s,excluded,legacy?budget-st.order.length:Math.min(12,budget-st.order.length));let pick=null,top=-Infinity;for(const [id,d] of dist){if(!d||d>budget-st.order.length||(!legacy&&d>12))continue;const p=path(id,prev);let val;if(legacy)val=(p.reduce((a,k)=>a+(legacyScore.get(k)||0),0)+.015)/d**power;else{let v=st.v;for(const k of p)v=add(v,g.nodes.get(k).mods.v);val=(ev(v).score-st.score+.000001)/d**power;}if(val>top){top=val;pick=p;}}if(!pick)break;st=extend(st,pick);}if(valid(g,st.order,budget,excluded,locks)&&(!best||(legacy?st.order.reduce((a,k)=>a+legacyScore.get(k),0)>best.order.reduce((a,k)=>a+legacyScore.get(k),0):st.score>best.score)))best=st;}
 if(!best)throw Error('No legal complete allocation under these constraints.');
 // Budget-indexed beam: preserve competing connected allocations at equal cost.
 // Short-path extensions score the complete union, including shared travel.
 let beamStates=0,beamGain=0;const greedyScore=best.score;
 if(!legacy&&mode>0){const buckets=Array.from({length:budget+1},()=>[]);
  const signature=st=>[...st.s].sort().join(',');
  function push(st){const a=buckets[st.order.length],key=signature(st);if(a.some(x=>x.key===key))return;const sector=g.nodes.get(st.order.at(-1))?.group??st.order.at(-1);a.push({...st,key,sector});a.sort((x,y)=>y.score-x.score||x.key.localeCompare(y.key));
   // Expand width for near ties, and preserve one alternative regional branch.
   const width=cfg.width+(a.length>1&&a[0].score-a[1].score<.025?2:0);
   if(a.length>width){const keep=a.slice(0,width),other=a.slice(width-1).find(x=>!keep.slice(0,width-1).some(y=>y.sector===x.sector));if(other)keep[width-1]=other;a.splice(0,a.length,...keep);}
  }
  push(root);for(let cost=root.order.length;cost<budget;cost++){for(const st of buckets[cost]){beamStates++;const candidates=routeCandidates(g,st,excluded,Math.min(cfg.look,budget-cost),ev,mode),picks=candidates.slice(0,cfg.fan);for(let d=1;d<=cfg.look;d++){const c=candidates.find(x=>x.d===d);if(c&&!picks.includes(c))picks.push(c);}const high=[...candidates].sort((x,y)=>y.score-x.score||x.key.localeCompare(y.key))[0];if(high&&!picks.includes(high))picks.push(high);for(const c of picks)push({s:new Set([...st.s,...c.p]),order:[...st.order,...c.p],v:c.v,score:c.score});}}
  for(const st of buckets[budget])if(st.score>best.score&&valid(g,st.order,budget,excluded,locks))best=st;beamGain=best.score-greedyScore;
 }
 // Bounded branch refinement: refund a legally removable point and replace it with
 // a different frontier point, only accepting measured improvements. Preserve locks.
 let refinements=0;if(!legacy){for(let pass=0;pass<3;pass++){let improved=null;const selected=best.s;for(const drop of best.order){if(locks.has(drop))continue;const kept=reorder(g,best.order.filter(id=>id!==drop));if(!kept||!valid(g,kept,budget-1,excluded,locks))continue;const ks=new Set([g.start,...kept]);const v=aggregate(g,ks),frontier=new Set();for(const id of ks)for(const next of g.nodes.get(id).adj)if(!ks.has(next)&&next!==drop&&!excluded.has(next)&&g.nodes.get(next).legal)frontier.add(next);for(const id of frontier){const nv=add(v,g.nodes.get(id).mods.v),score=ev(nv).score;if(score>(improved?.score??best.score)+1e-9){improved={s:new Set([...ks,id]),order:[...kept,id],v:nv,score};}}}if(!improved)break;best=improved;refinements++;}}
 // Replace up to three connected leaf points with a new cluster in one move.
 // This can cross low-value travel that single-point swaps cannot improve through.
 let branchGain=0;if(!legacy&&mode>0&&budget>=3){const before=best.score;for(let pass=0;pass<2;pass++){let improved=null;const first=[];for(const id of best.order){if(locks.has(id))continue;const kept=reorder(g,best.order.filter(k=>k!==id));if(!kept)continue;first.push({kept,score:ev(aggregate(g,new Set(kept))).score});}first.sort((a,b)=>b.score-a.score);for(const seed of first.slice(0,mode===2?4:3)){let kept=seed.kept;for(let size=2;size<=Math.min(cfg.branch,budget);size++){let drop=null;for(const id of kept){if(locks.has(id))continue;const candidate=reorder(g,kept.filter(k=>k!==id));if(!candidate)continue;const score=ev(aggregate(g,new Set(candidate))).score;if(!drop||score>drop.score)drop={kept:candidate,score};}if(!drop)break;kept=drop.kept;const st={s:new Set([g.start,...kept]),order:kept,v:aggregate(g,new Set(kept)),score:drop.score};const candidates=routeCandidates(g,st,excluded,size,ev,mode);for(const p of candidates.filter(x=>x.d===size).slice(0,20)){const c=extend(st,p.p);if(c.score>(improved?.score??best.score)+1e-9&&valid(g,c.order,budget,excluded,locks))improved=c;}}}if(!improved)break;best=improved;refinements++;}branchGain=best.score-before;}
 return {...best,...ev(best.v),profile,refinements,beamStates,beamGain,greedyScore,branchGain,searchDepth:mode,confidence:confidence(g,best.order,[],b)};}
// Connected allocation analysis. All gains refer to the selected scenario objective.
function confidence(g,order,ascOrder=[],b={}){
 const known=[],inactive=[],unknown=[];
 for(const id of [...order,...ascOrder]){const n=g.nodes.get(id);if(!n)continue;for(const x of n.mods.known)known.push({id,name:n.name,stat:x});for(const x of n.mods.inactive)inactive.push({id,name:n.name,stat:x});for(const x of n.mods.unknown)unknown.push({id,name:n.name,stat:x});}
 return {recognized:known.length,inactive:inactive.length,unsupported:unknown.length,examples:unknown.slice(0,20),estimated:true,liveTopologyVerified:false,notes:['Recognized modifier text is not proof of exact game DPS.','Conditions use supplied uptime; unsupported effects receive no numeric credit.','Greatsword live edge correction remains unverified.','Attributes are suggested choices; allocation in game remains manual.',...(b.ratingMode===1?[]:['Defensive ratings inferred from displayed percentages.'])]};
}
function reorder(g,ids){const pool=new Set(ids),seen=new Set([g.start]),queue=[g.start],out=[];for(let i=0;i<queue.length;i++)for(const id of g.nodes.get(queue[i]).adj)if(pool.has(id)&&!seen.has(id)){seen.add(id);queue.push(id);out.push(id);}return out.length===pool.size?out:null;}
function diagnose(g,order,budget,b,profile,def=1,locks=new Set(),excluded=new Set(),context=zero()){
 configure(g,b); if(!valid(g,order,order.length,excluded))throw Error('Current allocation is invalid.');
 const rawEval=evaluator(b,profile,def),ev=v=>rawEval(add(context,v)),score=ids=>ev(aggregate(g,new Set(ids))).score,base=score(order),sel=new Set([g.start,...order]),remaining=budget-order.length;
 function rankPaths(kept,max=6){const s=new Set([g.start,...kept]),v=aggregate(g,s),startScore=ev(v).score,{dist,prev}=bfs(g,s,excluded),rows=[];for(const [id,d] of dist){if(!d||d>max)continue;const p=path(id,prev);let nv=v;for(const k of p)nv=add(nv,g.nodes.get(k).mods.v);const gain=ev(nv).score-startScore;rows.push({id,path:p,gain,eff:gain/d});}return rows.sort((a,b)=>b.eff-a.eff||b.gain-a.gain||a.id.localeCompare(b.id));}
 const paths=rankPaths(order,6);const next=paths.slice(0,12),affordable=paths.filter(r=>r.path.length<=remaining&&r.gain>1e-9).slice(0,5);
 // Connected group extensions: acquire target and explore adjacent nodes in its exported group.
 const clusters=[],groupKeys=new Set();for(const row of paths){const n=g.nodes.get(row.id);if(n.kind!=='notable')continue;let p=[...row.path],s=new Set([...sel,...p]),group=n.group;if(group!=null&&groupKeys.has(group))continue;if(group!=null){groupKeys.add(group);for(let i=0;i<p.length&&p.length<8;i++)for(const id of g.nodes.get(p[i]).adj){const q=g.nodes.get(id);if(p.length<8&&!s.has(id)&&q.legal&&!excluded.has(id)&&q.group===group){s.add(id);p.push(id);}}}const gain=score([...order,...p])-base;clusters.push({id:row.id,path:p,gain,eff:gain/p.length,group:group!=null});}
 clusters.sort((a,b)=>b.eff-a.eff||b.gain-a.gain);
 const removals=[];let best=null;for(const drop of order){if(locks.has(drop))continue;const kept=reorder(g,order.filter(id=>id!==drop));if(!kept)continue;const loss=base-score(kept);removals.push({id:drop,loss,unknown:g.nodes.get(drop).mods.unknown.length});const s=new Set([g.start,...kept]);if(![...locks].every(k=>s.has(k)))continue;for(const r of rankPaths(kept,1)){if(r.id===drop)continue;const gain=r.gain-loss;if(gain>(best?.gain??1e-9)){const candidate=[...kept,r.id];if(valid(g,candidate,order.length,excluded,locks))best={drop:[drop],add:[r.id],order:candidate,gain};}}}
 // Try a handful of low-loss two/three-node legal refunds and equivalent connected extensions.
 const low=removals.slice().sort((a,b)=>a.loss-b.loss).slice(0,8);for(const first of low){let kept=order.filter(k=>k!==first.id),drop=[first.id];for(let size=2;size<=3;size++){let pick=null;for(const id of kept){if(locks.has(id))continue;const candidate=reorder(g,kept.filter(k=>k!==id));if(!candidate)continue;const v=score(candidate);if(!pick||v>pick.score)pick={id,kept:candidate,score:v};}if(!pick)break;kept=pick.kept;drop.push(pick.id);if(![...locks].every(k=>kept.includes(k)||k===g.start))continue;for(const r of rankPaths(kept,size)){if(r.path.length!==size)continue;const gain=pick.score+r.gain-base;if(gain>(best?.gain??1e-9)){const candidate=[...kept,...r.path];if(valid(g,candidate,order.length,excluded,locks))best={drop:drop.filter(k=>!candidate.includes(k)),add:r.path.filter(k=>!sel.has(k)),order:candidate,gain};}}}}
 removals.sort((a,b)=>a.loss-b.loss);return {base,next,affordable,clusters:clusters.slice(0,8),removals:removals.slice(0,8),best,remaining};
}


// Separate ascendancy graph. Never infer choice branches or grant extra ordinary points.
function ascGraph(g,name){const ns=[...g.nodes.values()].filter(n=>n.asc===name),roots=ns.filter(n=>n.ascStart);if(roots.length!==1)throw Error('Cannot identify a unique '+name+' ascendancy start in the imported data.');const start=roots[0].id,nodes=new Map();for(const n of ns){const unsafe=n.special||n.structural||n.kind==='keystone'||n.kind==='socket'||n.mods.unknown.length>0||(!n.mods.known.length&&!n.mods.inactive.length)||n.stats.some(t=>/passive skill point|weapon set|weapon mastery|select a |choose a /i.test(t));nodes.set(n.id,{...n,adj:new Set([...n.adj].filter(id=>g.nodes.get(id)?.asc===name)),legal:n.id===start||(!unsafe&&n.positioned)});}return {nodes,start,name};}
function ascValid(g,name,order,budget){if(!name)return order.length===0;if(!g.ascNames.includes(name)||!Number.isInteger(budget)||budget<0||budget>8||order.length>budget)return false;try{return valid(ascGraph(g,name),order,order.length);}catch{return false;}}
function ascMods(g,name,order){return name?aggregate(ascGraph(g,name),new Set(order)):zero();}
function ascend(g,name,budget,b,profile,def=1,ordinary=zero()){configure(g,b);const a=ascGraph(g,name),ev=evaluator(b,profile,def),states=[{order:[],s:new Set([a.start]),v:zero()}];let best={...states[0],score:ev(ordinary).score},visited=0,truncated=false;let layer=states;for(let i=0;i<budget;i++){const next=new Map();for(const st of layer){const frontier=new Set();for(const id of st.s)for(const k of a.nodes.get(id).adj)if(!st.s.has(k)&&a.nodes.get(k).legal)frontier.add(k);for(const id of frontier){const order=[...st.order,id],key=[...order].sort().join(',');if(next.has(key))continue;const v=add(st.v,a.nodes.get(id).mods.v),score=ev(add(ordinary,v)).score;next.set(key,{order,s:new Set([...st.s,id]),v,score});visited++;}}if(!next.size)break;layer=[...next.values()].sort((a,b)=>b.score-a.score||a.order.join(',').localeCompare(b.order.join(',')));if(layer.length>512){layer=layer.slice(0,512);truncated=true;}if(layer[0].score>best.score+1e-12)best=layer[0];}return {...best,name,budget,visited,truncated,blocked:[...a.nodes.values()].filter(n=>!n.legal).length};}
function joint(g,budget,b,profile,def,locks,excluded,choice,ap,legacy){if(b.karui===1){if(choice!=='Master at Arms'||ap!==0)throw Error('Fixed Karui Artefacts mode requires Master at Arms and 0 additional modeled ascendancy points.');}const args=[g,budget,b,profile,def,locks,excluded];const ordinary=optimize(...args);let old=ordinary;try{old=optimize(...args,legacy??null,zero(),false);}catch{}const options=choice==='auto'?g.ascNames:choice?[choice]:[''];const ev=evaluator(b,profile,def),commonEv=evaluator(b,'discover',def);const rows=[];for(const name of options){try{let a=name&&b.karui!==1?ascend(g,name,ap,b,profile,def,ordinary.v):{name,order:[],v:zero(),budget:ap,blocked:0};let found=ordinary;if(name&&a.order.length){const rounds=Number(b.searchDepth??1)===2?2:1;for(let round=0;round<rounds;round++){const refined=optimize(...args,null,a.v);const ra=ascend(g,name,ap,b,profile,def,refined.v);if(ev(add(ra.v,refined.v)).score>ev(add(a.v,found.v)).score+1e-9){found=refined;a=ra;}else break;}}const total=add(found.v,a.v),oldScore=ev(add(old.v,a.v)).score;const winner=found;const v=add(winner.v,a.v);rows.push({...winner,...ev(v),v,ordinaryV:winner.v,ascName:name,ascOrder:a.order,ascBudget:ap,ascBlocked:a.blocked,ascTruncated:!!a.truncated,confidence:confidence(g,found.order,a.order,b),beamStates:found.beamStates,beamGain:found.beamGain,legacyScore:oldScore,searchScore:ev(total).score,common:commonEv(v).score});}catch(e){if(choice!=='auto')throw e;rows.push({ascName:name,error:e.message});}}const ok=rows.filter(r=>!r.error);if(!ok.length)throw Error(rows.map(r=>r.error).join('; '));ok.sort((a,b)=>b.score-a.score);return {...ok[0],ascAlternatives:rows.map(r=>r.error?{name:r.ascName,error:r.error}:{name:r.ascName,spent:r.ascOrder.length,score:r.score,blocked:r.ascBlocked})};}

return {automaticKeys,routeCandidates,depthSettings,confidence,defenceEstimate,attributes,kitDefaults,weaponStats,weaponBaseline,supportCatalog,supports,validSupportMasks,spiritCatalog,spirit,kitRank,supportNames,cycleEstimate,conditions,configure,skills,ascGraph,ascValid,ascMods,ascend,joint,diagnose,reorder,graph,parse,zero,aggregate,add,scenario,evaluator,defaults,profiles,bfs,path,valid,optimize,fields,clean};})();
if(typeof module!=='undefined')module.exports=BA;
