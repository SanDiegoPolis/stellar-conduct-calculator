'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {decode,solve,cost,changes,initial,valid}=require('./solver');
const data=decode(require('./data.json'));
const reference=[219061,264983,354171,422480,471112,519750,636110,755208,809752,934368,
 992048,1086473,1225749,1271890,1319063,1405277,1609186,1701411,1764080,1887394,1944796,
 2003814,2087413,2224575,2287314,2351793,2418019,2485998,2524837,2652830,2726274,2801715,2879161,2958620];
test('All records are unique four-person builds; the signature count balances',()=>{
 assert.equal(data.length,23768);
 const keys=new Set();
 for(const r of data){
  assert.equal(new Set(r.members.map(m=>m.id)).size,4);
  assert.ok(r.members.every(m=>m.id<8&&m.r<=5&&m.c<=6));
  assert.equal(r.gold,r.members.filter(m=>m.id<5).reduce((sum,m)=>sum+cost(m),0));
  keys.add(JSON.stringify(r.members));
 }
 assert.equal(keys.size,data.length);
});
test('Reconcile all 34 budgets against original comparison; runner-up and distinct lineups',()=>{
 let count=0;
 reference.forEach((expected,i)=>{
  const {results,different}=solve(data,initial(i+2));count+=results.length;
  assert.equal(results[0].dps,expected);
  assert.ok(results.every((r,j)=>r.gold===i+2&&(!j||r.dps<=results[j-1].dps)));
  assert.equal(different.length,new Set(results.map(r=>r.mask)).size);
  assert.ok(different.every(r=>results.find(x=>x.mask===r.mask)===r));
 });
 assert.equal(count,data.length);
 assert.equal(solve(data,initial(14)).results[1].dps,1128126);
 for (const k of [0,1]) assert.equal(solve(data,initial(k)).results.length,0);
});
test('Lock two exact characters; spend 9 and match previous four-star-free result',()=>{
 const s=initial(9);s.only5=true;s.lead=0;
 s.units[0]={c:2,r:1,rule:'fixed'};s.units[1]={c:2,r:0,rule:'fixed'};
 const z=solve(data,s);
 assert.equal(z.spent,7);assert.equal(z.results[0].dps,634689);
 assert.ok(z.results.every(r=>r.mask===15&&r.lead===0));
 s.budget=5;const over=solve(data,s);
 assert.equal(over.higher,9);assert.ok(over.error);assert.equal(over.results.length,0);
 s.budget=14;s.units[1].r=1;
 assert.equal(solve(data,s).results.length,0);
});
test('Owned resources do not disappear on the bench or when using an alternate weapon',()=>{
 const s=initial(14);s.units[4]={c:2,r:0,rule:'out'};
 const z=solve(data,s);assert.equal(z.results[0].dps,934368);
 assert.ok(z.results.every(r=>r.gold===11&&!(r.mask&16)));
 assert.ok(changes(z.results[0],s).stored.length);
 s.units[4].rule='must';
 assert.ok(solve(data,s).results.length);
 assert.ok(solve(data,s).results.every(r=>(r.mask&16)&&r.members.find(x=>x.id===4).c>=2));
 const t=initial(15);t.units[1]={c:2,r:1,rule:'must'};t.lead=0;
 const r=solve(data,t).results[0];
 assert.equal(r.dps,1225749);assert.equal(r.gold,14);
 assert.equal(changes(r,t).stored.length,1);
});
test('Random combinations match independent per-item accounting, with exact constraints',()=>{
 let seed=1942;
 const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
 for(let i=0;i<65;i++){
  const s=initial(2+random(34));s.only5=!!random(2);s.lead=[0,1,4,-1,-1][random(5)];
  for(const u of s.units)if(random(3)===1){u.rule=['fixed','must','owned','out'][random(4)];u.c=random(7);u.r=random(3)}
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
     if(u.rule==='fixed'&&(m.c!==u.c||m.r!==u.r))return false;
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
