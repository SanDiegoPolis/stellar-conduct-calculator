'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const P=require('./planner'),S=require('./solver'),E=require('./equipment'),R=require('./ranking');
const T=require('./templates.json'),info=require('./gear.json'),samples=require('./measurements.json');
const stock=S.decode(require('./data.json')),verified=require('./verified.json');
const opt=E.create(T,info,samples,require('./simulations.json').concat(require('./yae.json'),require('./anchors.json')),verified);
const account=()=>{
 const s=S.initial(12);s.units=[2,2,0,0,2].map(c=>({c,r:0,rule:'owned'}));return s;
};
const search=s=>{
 const t=R.prepare(T,opt,stock,s),run=R.sweep(t,opt,s);
 run.step(Infinity);return run.finish();
};
test('Unique 70 templates, 32 templates with one free Yae; catalog is dimensioned by role',()=>{
 assert.equal(T.teams.length,70);assert.equal(new Set(T.teams.map(t=>t.tid)).size,70);
 assert.equal(T.teams.filter(t=>t.slots.some(s=>s[0]===11)).length,32);
 assert.equal(Object.keys(info.items).length,42);
 assert.notDeepEqual(info.pools['0'],info.pools['0s']);assert.notDeepEqual(info.pools['1'],info.pools['1s']);
 for(const t of T.teams)for(const [idx,[id,n,w,name,ref,sig]] of t.slots.entries()){
  assert.equal(info.items[w][0],name);
  assert.equal(info.items[w][2],ref);
  assert.ok(info.pools[E.rolePool(id,idx)].includes(w));
  if(id===11){assert.equal(n,'八重神子');assert.equal(sig,0)}
 }
});
test('Yae is optional, always free and has a configurable constellation',()=>{
 const s=account();assert.equal(s.yae,1);
 const q=search(s);assert.equal(q.examined,346);assert.equal(q.spent,11);
 const joined=q.results.filter(r=>r.members.some(m=>m.id===11));
 assert.equal(joined.length,139);
 for(const row of joined){
  const m=row.members.find(m=>m.id===11);
  assert.equal(m.c,1);assert.equal(m.r,0);
  assert.equal(opt.exactJob(row.plan,row.gear).slots[m.slot][1],1);
  assert.ok(S.schedule(row,s).every(step=>step.id<5));
  assert.ok(!JSON.stringify(S.changes(row,s)).includes('神子'));
 }
 for(const c of [0,2,3,4,5,6]){
  const alts=search({...s,yae:c});assert.equal(alts.spent,11);
  assert.ok(alts.results.filter(r=>r.mask&2048).every(r=>r.members.find(m=>m.id===11).c===c));
 }
 assert.ok(!S.valid({...s,yae:7}));
 assert.ok(!S.valid({...s,requireYae:true}));
 s.excludeFiveRoles=true;assert.equal(search(s).examined,207);
});
test('Two exclusions are independent, non-signature only, respect all results and five-star-only',()=>{
 for(const excludeFiveWeapons of [true,false])for(const excludeFiveRoles of [true,false])for(const only5 of [false,true]){
   const s={...account(),only5,excludeFiveRoles,excludeFiveWeapons};
   const z=search(s);
   assert.ok(z.examined>0);
   assert.equal(z.results.some(r=>r.members.some(m=>m.id===11)),!excludeFiveRoles);
   assert.equal(z.results.some(r=>r.members.some(m=>m.rarity===5&&!m.r)),!excludeFiveWeapons);
   assert.ok(z.results.some(r=>r.members.some(m=>m.r>0&&m.rarity===5)));
   for(const r of z.results){
      assert.equal(new Set(r.members.map(m=>m.weaponId)).size,4);
      for(const m of r.members){
       if(only5)assert.ok(m.id<5||m.id===11);
       if(!m.r&&excludeFiveWeapons)assert.ok(m.rarity<5);
       if(m.r)assert.ok(m.weapon.includes(S.sigs[m.id]));
      }
   }
 }
});
test('Team-wide equipment rankings agree with both independently simulated full products',()=>{
 for(const [p,combo,top,filtered] of [[[38,20,20,10,10],1404,722443,705795],[[0,20,10,20,0],1296,713728,713728]]){
   for(const ex of [false,true]){
     const full=opt.combinations(p,ex).ids;
     if(!ex)assert.equal(full.length,combo);
     const calculated=new Map(verified);
     const scores=full.map(w=>calculated.get(p.join('/')+'@'+w.join('/'))[0]);
     const win=opt.best(p,ex);
     assert.equal(win.method,'exact');assert.equal(win.dps,Math.max(...scores));
     assert.equal(win.dps,ex?filtered:top);
   }
 }
});
test('Full four-star exclusions still admit an owned signature and normal team controls',()=>{
 const s=account();
 s.excludeFiveWeapons=true;s.yae=1;
 s.units[0]={c:2,r:1,rule:'fixed'};s.lead=0;
 const r=search(s);assert.ok(r.results.length);
 assert.ok(r.results.every(x=>x.members[0].r===1&&x.members[0].weaponId===14525));
 assert.ok(r.results.every(x=>x.members.slice(1).every(m=>m.rarity<5)));
 assert.ok(r.results.every(x=>S.changes(x,s).added.length===0));
 assert.ok(!S.valid({...s,yae:7}));
 const old=S.initial();delete old.yae;delete old.excludeFiveRoles;delete old.excludeFiveWeapons;
 assert.ok(S.valid(old));
});
test('Unpruned comparison across every eligible loadout gives identical fast optimum',()=>{
 const measured=new Map(samples.map(([k,d,a,v])=>[k,{d,a,v:v.concat(Math.max(0,d-v.reduce((a,b)=>a+b)))}]));
 for(let ti=0;ti<T.teams.length;ti++){
   const t=T.teams[ti],p=[ti,...t.slots.map(([id])=>id===11?10:id>=5?60:20)];
   const ref=measured.get(ti+'/2/base/-1/0/-1/0');
   for(const ex of [true,false]){
     const v=opt.contribution(p).v;
     const scores=opt.combinations(p,ex).ids.map(ids=>{
       let x=v.slice();
       for(let i=0;i<4;i++){
        const y=measured.get([ti,2,'w',i,ids[i],-1,0].join('/'));
        if(y)x=x.map((val,j)=>ref.a!==y.a?val*y.d/ref.d:ref.v[j]?val*y.v[j]/ref.v[j]:val);
       }
       return x.reduce((a,b)=>a+b);
     });
     const result=opt.best(p,ex);
     assert.equal(result.dps,Math.round(Math.max(...scores)));
   }
 }
});
test('Main and support Mitya may use different weapons; higher-scoring team wins',()=>{
 const a=opt.best([0,20,20,20,20],false), b=opt.best([9,20,20,20,20],false);
 assert.equal(a.members[0].weaponId,14437);
 assert.equal(b.members[2].weaponId,14416);
 assert.equal(a.members[2].weaponId,15437);
 assert.equal(b.members[0].weaponId,15512);
});
