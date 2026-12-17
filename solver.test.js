'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {decode,solve,cost,changes,initial,valid}=require('./solver');
const data=decode(require('./data.json'));
const reference=[243777,292448,377861,456631,503672,581882,711260,789808,892785,979060,1069279,1207276,1280163,1330078,1377596,1594366,1691471,1781213,1884577,1978184,2037715,2098910,2223576,2325722,2390763,2457595,2526226,2596663,2635518,2763321,2839282,2917297,2997374,3079522];
test('All records are unique four-person builds; the signature count balances',()=>{
 assert.equal(data.length,24857);
 const keys=new Set();
 for(const r of data){
  assert.equal(new Set(r.members.map(m=>m.id)).size,4);
  assert.ok(r.members.every(m=>m.id<8&&m.r<=5&&m.c<=6));
  assert.equal(r.gold,r.members.filter(m=>m.id<5).reduce((sum,m)=>sum+cost(m),0));
  keys.add(JSON.stringify(r.members));
 }
 assert.equal(keys.size,data.length);
});
test('Reconcile all 34 budgets against R5 reference; runner-up and distinct lineups',()=>{
 let count=0;
 reference.forEach((expected,i)=>{
  const {results,different}=solve(data,initial(i+2));count+=results.length;
  assert.equal(results[0].dps,expected);
  assert.ok(results.every((r,j)=>r.gold===i+2&&(!j||r.dps<=results[j-1].dps)));
  assert.equal(different.length,new Set(results.map(r=>r.mask)).size);
  assert.ok(different.every(r=>results.find(x=>x.mask===r.mask)===r));
 });
 assert.equal(count,data.length);
 assert.equal(solve(data,initial(14)).results[1].dps,1255139);
 for (const k of [0,1]) assert.equal(solve(data,initial(k)).results.length,0);
});
test('Lock two exact characters; spend 9 and match previous four-star-free result',()=>{
 const s=initial(9);s.only5=true;s.lead=0;
 s.units[0]={c:2,r:1,rule:'fixed'};s.units[1]={c:2,r:0,rule:'fixed'};
 const z=solve(data,s);
 assert.equal(z.spent,7);assert.equal(z.results[0].dps,665732);
 assert.ok(z.results.every(r=>r.mask===15&&r.lead===0));
 s.budget=5;const over=solve(data,s);
 assert.equal(over.higher,9);assert.ok(over.error);assert.equal(over.results.length,0);
 s.budget=14;s.units[1].r=1;
 assert.equal(solve(data,s).results.length,0);
});
test('Owned resources do not disappear on the bench or when using an alternate weapon',()=>{
 const s=initial(14);s.units[4]={c:2,r:0,rule:'out'};
 const z=solve(data,s);assert.equal(z.results[0].dps,979060);
 assert.ok(z.results.every(r=>r.gold===11&&!(r.mask&16)));
 assert.ok(changes(z.results[0],s).stored.length);
 s.units[4].rule='must';
 assert.ok(solve(data,s).results.length);
 assert.ok(solve(data,s).results.every(r=>(r.mask&16)&&r.members.find(x=>x.id===4).c>=2));
 const t=initial(15);t.units[1]={c:2,r:1,rule:'must'};t.lead=0;
 const r=solve(data,t).results[0];
 assert.equal(r.dps,1280163);assert.equal(r.gold,14);
 assert.equal(changes(r,t).stored.length,1);
});
test('Random combinations match independent per-item accounting, with exact constraints',()=>{
 let seed=1942;
 const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
 for(let i=0;i<65;i++){
  const s=initial(2+random(34));s.only5=!!random(2);s.lead=[0,1,4,-1,-1][random(5)];
  for(const u of s.units)if(random(3)===1){u.rule=['fixed','must','owned','out','bench'][random(5)];u.c=random(7);u.r=random(3)}
  const expected=data.filter(row=>{
   if(s.only5&&row.members.some(m=>m.id>4))return false;
   if(s.lead!==-1&&s.lead!==row.lead)return false;
   let spend=0;
   for(const [id,u] of s.units.entries()){
    const m=row.members.find(x=>x.id===id);
    if(!m){
     if(['fixed','must'].includes(u.rule))return false;
     spend+=u.c+1+u.r;
    }else{
     if(u.rule==='out'||m.c<u.c||m.r&&m.r<u.r)return false;
     if(['bench','fixed'].includes(u.rule)&&(m.c!==u.c||m.r!==u.r))return false;
     spend+=m.c+1+Math.max(m.r,u.r);
    }
   }
   return spend===s.budget
  });
  const got=solve(data,s).results;
  assert.deepEqual(new Set(got),new Set(expected));
 }
});
test('Rejected corrupt input and contradictory locks',()=>{
 const s=initial(17);s.units.forEach(u=>{u.c=0;u.rule='fixed'});
 assert.ok(solve(data,s).error);s.budget=36;assert.ok(!valid(s));s.budget=25;s.units[0].r=6;assert.ok(!valid(s));
});

test('Optional lock charges the complete investment and can keep a unit on the bench',()=>{
 const s=initial(14);s.units[4]={c:2,r:0,rule:'bench'};
 const z=solve(data,s);assert.equal(z.spent,3);
 assert.equal(z.results[0].gold,11);assert.equal(z.results[0].dps,979060);
 const absent=z.results.filter(row=>!(row.mask&16));
 const present=z.results.filter(row=>row.mask&16);
 assert.ok(absent.length&&present.length);
 assert.ok(absent.every(row=>row.gold===11));
 assert.ok(present.every(row=>row.gold===14&&row.members.find(m=>m.id===4).c===2));
 s.units[4].rule='fixed';assert.deepEqual(solve(data,s).results,present);
 s.units[4]={c:2,r:1,rule:'bench'};
 const alt=solve(data,s);assert.equal(alt.spent,4);
 assert.ok(alt.results.every(row=>{
  const m=row.members.find(z=>z.id===4);
  return m?m.c===2&&m.r===1&&row.gold===14:row.gold===10;
 }));
 s.units[4]={c:-1,r:0,rule:'bench'};
 assert.ok(solve(data,s).results.every(r=>!(r.mask&16)));
});
test('Fifth character optionally locked alongside four forced units',()=>{
 const s=initial(14);
 s.units=[{c:2,r:1},{c:2,r:0},{c:2,r:0},{c:0,r:0},{c:2,r:0}]
  .map((u,i)=>({...u,rule:i===4?'bench':'fixed'}));
 const result=solve(data,s);
 assert.equal(result.results.length,2);
 assert.ok(result.results.every(x=>x.mask===15&&x.gold===11));
 assert.equal(result.spent,14);
 assert.deepEqual(changes(result.results[0],s).added,[]);
});
test('Historical pre-selection data keeps its original reference loadouts before re-optimization',()=>{
 let bow=0,off=0,main=0,signature=0;
 for(const r of data)for(const m of r.members){
  if(m.id===1&&r.lead!==1){assert.equal(m.weapon,'柔风游弦 精5');bow++}
  if(m.id===0){
    if(m.r>0){assert.equal(m.weapon,'秘星典谕 精'+m.r);signature++}
    else {assert.equal(m.weapon,'凝雪沉心 精5');if(r.lead===0)main++;else off++}
  }
 }
 assert.ok(bow&&off&&main&&signature);
 assert.equal(data.filter(r=>r.estimated).length,15124);
 assert.equal(data.filter(r=>!r.estimated).length,9733);
});
