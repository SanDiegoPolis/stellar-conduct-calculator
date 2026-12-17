'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('./templates.json'),S=require('./solver'),E=require('./equipment'),R=require('./ranking'),A=require('./accuracy');
const scores=require('./calibration.json'),extra=require('./extended.json'),acc=A.create(scores,null,'test',extra);
const opt=E.create(T,require('./gear.json'),require('./measurements.json').concat(require('./refines.json')),require('./simulations.json').concat(require('./yae.json'),require('./anchors.json')),require('./verified.json'),acc);
const stock=S.decode(require('./data.json'));
test('Every baseline recommendation is reproduced with the replayed loadout, DPS and rotation',()=>{
 const prior=new Map(stock.map(r=>[opt.idOf(r).join('/'),r]));
 assert.equal(scores.length,38604);
 opt.configure({});
 for(const [key,raw,dps,axis] of scores){
   const id=key.split('@')[0],p=id.split('/').map(Number);
   const r=opt.best(p,false,prior.get(id));
   assert.equal(opt.resultKey(p,r.gear),key);
   assert.equal(r.dps,dps,key);assert.equal(r.axis,axis,key);
   assert.notEqual(r.method,'fast');
   assert.ok(raw>0);
 }
});
test('No duplicate or missing records. All former 1–35 gold winners were replayed',()=>{
 const rows=new Map([...scores,...extra].map(r=>[r[0],r.slice(1)]));
 assert.equal(rows.size,42611);
 const report=require('./audit-stats.json');
 assert.equal(report.leader_rows.length,35);
 for(const [i,[g,key,f,e,a]] of report.leader_rows.entries()){
   assert.equal(i+1,g);assert.deepEqual(rows.get(key),[f,e,a]);
 }
 const errors=scores.map(([,f,e])=>f/e-1);
 assert.equal(errors.filter(x=>x>0).length,31148);
 assert.equal(errors.filter(x=>x<0).length,7230);
 assert.equal(errors.filter(x=>x===0).length,226);
});
test('Transfer only within the same template, constellation and signature plan. Evaluate before adding holdout observations',()=>{
 const trials=require('./validation.json');
 const ref=A.create(scores);
 let count=0,old=0,after=0;
 for(const [k,f,b,e,a,kind] of trials){
   const p=k.split('@')[0].split('/').map(Number);
   assert.equal(ref.read(k),undefined);assert.deepEqual(acc.read(k),[e,a]);
   assert.equal(Math.round(ref.adjust(p,f)),b);
   if(kind==='new'){assert.equal(f,b);continue}
   count++;old+=Math.abs(f/e-1);after+=Math.abs(b/e-1);
 }
 assert.equal(count,1909);assert.equal(trials.length,3581);
 assert.ok(after/count<.0051&&after<old/4);
});
test('Cache isolation across refinements, exclusions, inventory and versions',()=>{
 const storage=new Map(),store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const a=A.create([],store,'test'),clone=A.create([],store,'other');
 const p=scores[0][0].split('@')[0].split('/').map(Number);
 const instance=E.create(T,require('./gear.json'),require('./measurements.json'),[],[],a);
 instance.configure({});
 const ids=instance.combinations(p,false).ids[0],w=ids.find(Boolean);assert.ok(w);
 const key=instance.resultKey(p,ids),r=instance.equip(p,ids,987123,'','exact');
 instance.rememberWinner(r,false);a.flush();
 assert.equal(instance.best(p,false).dps,987123);
 assert.notEqual(instance.best(p,true)?.dps,987123);
 assert.deepEqual(A.create([],store,'test').read(key),[987123,'']);
 assert.equal(clone.read(key),undefined);
 instance.configure({inventory:{[w]:{count:1,ref:3}}});
 assert.notEqual(instance.resultKey(p,ids),key);
 assert.equal(a.read(instance.resultKey(p,ids)),undefined);
 instance.configure({inventory:{[w]:{count:0}}});
 assert.notEqual(instance.best(p,false)?.dps,987123);
});
