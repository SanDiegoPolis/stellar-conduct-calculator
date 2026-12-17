'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('./solver'),P=require('./planner'),t=require('./templates.json');
const records=S.decode(require('./data.json'));
const cache=require('./simulations.json').map(([k,d,a])=>P.unpack(t,k.split('/').map(Number),d,a,S.sigs));
const modes=['character','weapon','all'];
function owned(s){
 s.excludeFiveRoles=true;s.units=[2,2,0,0,2].map(c=>({c,r:0,rule:'owned'}));return s;
}
function restricted(s){
 s.excludeFiveRoles=true;s.units=[2,0,0,0,2].map((c,i)=>({c,r:i===4?1:0,rule:i===0||i===4?'must':'owned'}));return s;
}
const signature=row=>row.members.map(m=>m.id+'-'+m.c+'-'+m.r).join('/');
function totals(row,s){
 let character=0,weapon=0;
 for(const m of row.members.filter(m=>m.id<5)){
   character+=m.c-s.units[m.id].c;
   weapon+=Math.max(m.r-s.units[m.id].r,0);
 }
 return {character,weapon};
}
function check(row,s){
 const steps=S.schedule(row,s),total=totals(row,s);
 assert.equal(steps.length,total.character+total.weapon);
 for(const [j,step] of steps.entries()){
   assert.equal(step.gold,s.budget-steps.length+j+1);
   const rule=s.pools[step.gold]||s.pool;
   assert.ok(rule==='all'||rule===step.pool);
   total[step.pool]--;
 }
 assert.deepEqual(total,{character:0,weapon:0});
}
test('Pool orders, wildcards and prev/next matching across both search paths',()=>{
 for(const [setup,budget] of [[owned,13],[restricted,12]]){
  const s=setup(S.initial(budget));
  const base=P.enumerate(t,s);
  for(const a of modes)for(const b of modes){
   s.pools={[budget-1]:a,[budget]:b};
   const charges=[a,b],fits=r=>{
     const total=totals(r,s);
     return total.character>=charges.filter(x=>x==='character').length&&total.weapon>=charges.filter(x=>x==='weapon').length;
   };
   const q=P.planQuery(t,s);
   const expected=base.filter(p=>fits(P.unpack(t,p,1,'',S.sigs)));
   const plans=Array.from(q.plans());
   assert.equal(q.count,expected.length);
   assert.deepEqual(plans,expected);
   assert.equal(new Set(plans.map(p=>p.join('/'))).size,plans.length);
   for(const data of [records,cache]){
     const out=S.solve(data,s);
     const target=S.solve(data,{...s,pools:{}}).results.filter(fits);
     assert.deepEqual(out.results.map(signature),target.map(signature));
     for(const row of out.results)check(row,s);
     if(data===cache)assert.equal(out.results.length,q.count);
   }
  }
 }
});
test('A selected order determines the plan while final costs and ranking stay identical',()=>{
 const s=owned(S.initial(13));
 s.pools={12:'weapon',13:'character'};
 const result=S.solve(cache,s);
 assert.equal(result.results.length,292);
 const row=result.results[0];
 assert.equal(row.dps,739785);
 assert.deepEqual(S.schedule(row,s).map(x=>[x.gold,x.pool,x.id]),[[12,'weapon',3],[13,'character',2]]);
 s.pools={12:'character',13:'weapon'};
 assert.deepEqual(S.solve(cache,s).results,result.results);
 assert.deepEqual(S.schedule(row,s).map(x=>x.pool),['character','weapon']);
 s.pools={11:'weapon',12:'all',13:'character',14:'weapon'};
 assert.equal(S.solve(cache,s).results.length,517);
 s.budget=12;assert.equal(S.solve(cache,s).results.length,207);
});
test('A free slot may not take the only purchase reserved for a later slot',()=>{
 const s=restricted(S.initial(12));s.pools={12:'character'};
 const z=S.solve(cache,s);
 assert.equal(z.results.length,290);
 const mixed=z.results.find(row=>totals(row,s).weapon===1);
 assert.deepEqual(S.schedule(mixed,s).map(v=>v.pool),['weapon','character']);
 s.pools={12:'weapon'};assert.equal(S.solve(cache,s).results.length,234);
 s.pools={11:'weapon',12:'character'};assert.equal(S.solve(cache,s).results.length,152);
 s.units[0].rule='fixed';s.units[4].rule='bench';s.only5=true;
 const filtered=S.solve(cache,s);assert.ok(filtered.results.length);
 for(const r of filtered.results)check(r,s);
});
test('Validate legacy, invalid and out-of-budget slot settings',()=>{
 const s=S.initial(5);delete s.pools;s.pool='character';assert.ok(S.valid(s));
 assert.deepEqual(S.limits(s,3),{character:2,weapon:0,all:0});
 s.pools={3:'weapon',5:'all',6:'weapon'};assert.deepEqual(S.limits(s,3),{character:1,weapon:0,all:1});
 for(const invalid of [{0:'weapon'},{36:'all'},{1:'bad'},{'1.5':'character'},[]])assert.ok(!S.valid({...s,pools:invalid}));
 const acct=owned(S.initial(12));acct.pools={12:'weapon',13:'character',14:'character'};
 const result=S.solve(records,acct);
 assert.equal(result.results.length,42);assert.equal(result.results[0].dps,675255);
 assert.ok(S.solve(records,{...acct,budget:result.higher}).results.length);
});

test('Independent minimums match unrestricted search filtered by new purchases',()=>{
 const s=restricted(S.initial(13)),base=P.enumerate(t,s);
 const rows=S.solve(records,s).results;
 for(let character=0;character<=3;character++)for(let weapon=0;weapon<=3-character;weapon++){
   s.split={character,weapon};
   const fits=r=>totals(r,s).character>=character&&totals(r,s).weapon>=weapon;
   assert.deepEqual(S.limits(s,10),{character,weapon,all:3-character-weapon});
   const plans=P.enumerate(t,s);
   assert.deepEqual(plans,base.filter(p=>fits(P.unpack(t,p,1,'',S.sigs))));
   const z=S.solve(records,s);
   assert.deepEqual(z.results,rows.filter(fits));
   for(const p of plans)check(P.unpack(t,p,1,'',S.sigs),s);
 }
 s.split={character:1,weapon:1};
 s.budget=11;
 assert.equal(P.planQuery(t,s).count,0);
 assert.match(S.solve(records,s).error,/还差 1 金/);
 assert.equal(S.solve(records,s).results.length,0);
 s.budget=13;assert.equal(P.planQuery(t,s).count,611);
 for(const split of [{character:1},{weapon:1},{character:35,weapon:1},{character:0,weapon:-1},{character:1.2,weapon:0}]){
    assert.equal(S.valid({...s,split}),false);
 }
});
