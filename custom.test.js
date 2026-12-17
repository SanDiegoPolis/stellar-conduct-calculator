'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('./planner'),S=require('./solver'),E=require('./equipment'),R=require('./ranking');
const T=require('./templates.json'),gear=require('./gear.json'),db=S.decode(require('./data.json'));
const opt=E.create(T,gear,require('./measurements.json').concat(require('./refines.json')),require('./simulations.json').concat(require('./yae.json'),require('./anchors.json')),require('./verified.json'));
const account=(n=12)=>({...S.initial(n),units:[2,2,0,0,2].map(c=>({c,r:0,rule:'owned'}))});
function run(s){
 const task=R.prepare(T,opt,db,s), r=R.sweep(task,opt,s);
 r.step(Infinity);return r.finish();
}
test('Linked totals, clamp to remaining budget and ignore spent gold',()=>{
 const s=account(13);s.split={kind:'weapon',amount:1};
 const z=run(s);
 assert.equal(z.examined,451);
 for(const r of z.results){
  assert.equal(r.members.reduce((n,m)=>n+m.r,0),1);
 }
 s.budget=11;assert.deepEqual(S.limits(s,11),{all:0,character:0,weapon:0});
 s.budget=14;assert.deepEqual(S.limits(s,11),{all:0,character:2,weapon:1});
 assert.ok(!S.valid({...s,split:{kind:'weapon',amount:-1}}));
});
test('Changing a refine invalidates cached default scores and recomputes exact input',()=>{
 const p=[38,20,20,10,10],s=account();
 s.allowed={'11':[14509]};let first=run(s);
 assert.equal(first.results[0].method,'exact');
 const outputs=new Set();
 for(const ref of [1,2,3,4,5]){
  s.inventory={14509:{count:1,ref}};opt.configure(s);
  const row=opt.best(p,false);const job=opt.exactJob(p,row.gear);
  assert.equal(row.members[3].weapon,'神乐之真意 精'+ref);
  assert.equal(job.slots[3][3],ref);outputs.add(job.idx);
  if(ref>1)assert.equal(row.method,'fast');
 }
 assert.equal(outputs.size,5);
 assert.equal(run(account()).results[0].dps,722443);
});
test('Shared copies, exclusion, zero quantity and empty pool constraints',()=>{
 const s=account();s.allowed={0:[14437],11:[14437]};
 let z=run(s);const both=r=>r.lead===0&&(r.mask&2048)&&!r.members[0].r;
 assert.ok(!z.results.some(both));
 s.inventory={14437:{count:2,ref:4}};z=run(s);
 assert.ok(z.results.some(both));
 for(const r of z.results.filter(both))assert.equal(r.members.filter(m=>m.weapon==='凝雪沉心 精4').length,2);
 s.inventory={14437:{count:0,ref:5}};z=run(s);
 assert.ok(!z.results.some(r=>r.members.some(m=>m.weaponId===14437)));
 s.allowed={11:[14509]};s.excludeFiveWeapons=true;
 assert.ok(!run(s).results.some(r=>r.mask&2048));
 s.allowed=Object.fromEntries(Object.keys(gear.pools).map(k=>[k,[]]));
 const task=R.prepare(T,opt,db,s);
 assert.equal(task.q.count,0);assert.match(task.base.error,/库存/);
});
test('Idle inventory does not replace gold signatures or leak between on-field and support',()=>{
 const s=account();s.allowed={0:[14437],'0s':[14416]};
 const z=run(s);
 assert.ok(z.results.some(r=>r.members.some(m=>m.id===0&&m.r>0)));
 for(const r of z.results)for(const m of r.members){
    if(m.id===0)assert.equal(m.weaponId,m.r?14525:r.lead===0?14437:14416);
 }
});
test('Every template can use a non-default refinement in the fast model',()=>{
 const s=account();
 s.inventory=Object.fromEntries(Object.keys(gear.items).map(id=>[id,{count:1,ref:3}]));
 opt.configure(s);
 for(const [i,t] of T.teams.entries()){
   const p=[i,...t.slots.map(([id])=>id===11?10:id<5?20:60)];
   const r=opt.best(p,false);
   assert.ok(r.dps>0);
   assert.ok(r.members.every(m=>m.weapon.endsWith('精3')));
   assert.ok(opt.exactJob(p,r.gear).slots.every(slot=>slot[3]===3));
 }
});
