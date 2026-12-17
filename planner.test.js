'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('./solver.js'), P=require('./planner.js');
const m=require('./templates.json');
const runs=new Map(require('./simulations.json').map(([k,d,a])=>[k,[d,a]]));
function setup(budget) {
 const s=S.initial(budget);s.excludeFiveRoles=true;
 s.units=[2,0,0,0,2].map((c,i)=>({c,r:i===4?1:0,rule:i===0||i===4?'must':'owned'}));
 return s;
}
function run(s) {
 const q=P.planQuery(m,s);
 const plans=Array.from(q.plans());
 assert.equal(plans.length,q.count);
 const rows=plans.map(p=>P.unpack(m,p,...runs.get(p.join('/')),S.sigs));
 const found=S.solve(rows,s);
 assert.equal(found.results.length,plans.length);
 return found;
}
test('Exact account budget, retained weapons, benched investments, four-star and 5-star branches',()=>{
 const s=setup(11), z=run(s);
 assert.equal(z.results.length,110);assert.equal(z.different.length,10);assert.equal(z.spent,10);
 assert.equal(z.results[0].dps,519168);
 assert.equal(z.results[1].dps,518787);
 assert.equal(z.results[0].gold,10);
 assert.deepEqual(S.changes(z.results[0],s),{added:['奥黛塔1命 +1'],stored:['达妮卡未上场 1 金']});
 assert.deepEqual(S.changes(z.results[1],s).added,['冰神1命 +1']);
 for(const row of z.results){
   assert.equal(row.lead,4);
   assert.equal(row.mask&17,17);
   assert.ok(row.members.every(x=>x.id!==0||x.c>=2));
   assert.equal(S.changes(row,s).added.length,1);
   assert.equal(row.gold+row.members.filter(x=>x.id>=5).length+1+(row.members[0].r?0:1),11);
 }
 s.only5=true;const f=run(s);assert.equal(f.results.length,41);assert.equal(f.different.length,3);
 s.units[4].rule='fixed';assert.ok(run(s).results.every(row=>row.members[0].r===1&&row.members[0].c===2));
 s.units[0].rule='fixed';assert.ok(run(s).results.every(row=>row.members.find(x=>x.id===0).r===0));
});
test('All warmed plans have matching template IDs and scores for both account fixtures',()=>{
 const keys=[];
 for(const [g,n,dps] of [[10,20,474468],[11,110,519168],[12,372,627903]]){
   const s=setup(g);const found=run(s);
   assert.equal(found.results.length,n);assert.equal(found.results[0].dps,dps);
   keys.push(...P.enumerate(m,s).map(p=>p.join('/')));
 }
 for(const [g,n,dps] of [[11,38,613901],[12,207,695337],[13,695,784165]]){
   const s=S.initial(g);s.excludeFiveRoles=true;s.units=[2,2,0,0,2].map(c=>({c,r:0,rule:'owned'}));
   const found=run(s);
   assert.equal(found.results.length,n);assert.equal(found.results[0].dps,dps);
   keys.push(...P.enumerate(m,s).map(p=>p.join('/')));
 }
 assert.deepEqual(new Set(keys),new Set(runs.keys()));
});
test('Untabled accounts still enumerate, invalid conditions must not be relaxed',()=>{
 const s=setup(11);
 s.units=[1,0,1,0,1].map((c,i)=>({c,r:[1,0,0,0,2][i],rule:i===3?'bench':'fixed'}));
 const a=P.enumerate(m,s);assert.equal(a.length,1);assert.ok(!runs.has(a[0].join('/')));
 s.budget=10;assert.equal(P.planQuery(m,s).count,0);
 s.budget=11;s.units[3].rule='fixed';assert.equal(P.planQuery(m,s).count,0);
 s.units[3].rule='bench';s.lead=0;assert.equal(P.planQuery(m,s).count,0);
 s.lead=-1;s.units[1].r=1;s.budget++;assert.equal(P.planQuery(m,s).count,0);
});
test('Every original configuration is feasible in the independent enumerator, including on-field weapon slots',()=>{
 const reference=S.decode(require('./data.json'));
 const lookup=new Map(m.teams.map((t,i)=>[t.slots.map(x=>x[0]).join('/'),i]));
 for(const row of reference){
   const ti=lookup.get(row.members.map(x=>x.id).join('/'));
   assert.ok(Number.isInteger(ti));
   const fresh=P.unpack(m,[ti,...row.members.map(x=>10*x.c+x.r)],row.dps,row.axis,S.sigs);
   assert.deepEqual(fresh.members,row.members);
   assert.equal(fresh.gold,row.gold);
 }
});
