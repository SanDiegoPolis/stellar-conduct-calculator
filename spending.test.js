'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('./solver'),P=require('./planner'),catalog=require('./templates.json');
const base=S.decode(require('./data.json'));
const snapshots=require('./simulations.json').map(([k,d,a])=>P.unpack(catalog,k.split('/').map(Number),d,a,S.sigs));
const modeList=['all','character','weapon'];
const setup=g=>{
 const s=S.initial(g);s.excludeFiveRoles=true;
 s.units=[2,0,0,0,2].map((c,i)=>({c,r:i===4?1:0,rule:[0,4].includes(i)?'must':'owned'}));
 return s;
};
const key=row=>row.members.map(m=>[m.id,m.c,m.r].join('.')).join('/');
const delta=(row,s)=>{
 let character=0,weapon=0;
 for(const m of row.members)if(m.id<5){
   character+=m.c-s.units[m.id].c;
   weapon+=Math.max(0,m.r-s.units[m.id].r);
 }
 return {character,weapon};
};
test('The original 11-gold account partitions into 64 character and 46 weapon results',()=>{
 const s=setup(11),all=S.solve(snapshots,s);
 const union=[];
 for(const [mode,n,dps,upgrade] of [['character',64,519168,'奥黛塔1命 +1'],['weapon',46,496192,'白湖冬羽精1 +1']]){
   s.pool=mode;
   const res=S.solve(snapshots,s);
   assert.equal(res.results.length,n);assert.equal(P.planQuery(catalog,s).count,n);
   assert.equal(res.spent,10);assert.equal(res.results[0].dps,dps);
   assert.deepEqual(S.changes(res.results[0],s).added,[upgrade]);
   for(const r of res.results){assert.equal(delta(r,s)[mode],1);union.push(key(r))}
 }
 assert.deepEqual(union.sort(),all.results.map(key).sort());
});
test('Existing signatures and benched investments remain, mixed purchases vanish, no budget left is mode-independent',()=>{
 const s=setup(10);
 const options=modeList.map(pool=>S.solve(snapshots,{...s,pool}).results);
 assert.deepEqual(options[0],options[1]);assert.deepEqual(options[1],options[2]);
 assert.ok(options[1].some(r=>r.members[0].r===1));
 s.budget=12;
 for(const [pool,n] of [['all',372],['character',138],['weapon',82]]){
   const z=S.solve(snapshots,{...s,pool});
   assert.equal(z.results.length,n);
   if(pool!=='all')assert.ok(z.results.every(r=>delta(r,s)[pool]===2));
 }
 s.pool='character';s.budget=11;s.units[4].rule='fixed';
 assert.ok(S.solve(snapshots,s).results.every(r=>r.members[0].r===1));
 s.pool='weapon';s.units[4].rule='bench';s.units[0].rule='fixed';
 assert.ok(S.solve(snapshots,s).results.every(r=>r.members.find(m=>m.id===0).r===0));
});
test('Both query paths enforce the same independent incremental constraints',()=>{
 const inputs=[setup(12),setup(14),S.initial(4),S.initial(9)];
 inputs[1].units[2].rule='fixed';inputs[1].units[3].rule='bench';
 inputs[3].units[0]={c:2,r:1,rule:'must'};inputs[3].units[2]={c:0,r:0,rule:'owned'};
 for(const s of inputs) {
   s.excludeFiveRoles=true;
   const z=S.solve(base,s);
   const full=P.enumerate(catalog,s);
   for(const pool of ['character','weapon']){
     const search={...s,pool};
     const added=s.budget-z.spent;
     const expected=z.results.filter(row=>delta(row,s)[pool]===added);
     assert.deepEqual(S.solve(base,search).results.map(key),expected.map(key));
     const predictions=full.filter(p=>delta(P.unpack(catalog,p,1,'',S.sigs),s)[pool]===added);
     const query=P.planQuery(catalog,search);
     assert.equal(query.count,predictions.length);assert.deepEqual([...query.plans()],predictions);
   }
 }
});
test('Old accounts default to unrestricted; weapons never buy new characters',()=>{
 const s=setup(11);delete s.pool;assert.ok(S.valid(s));assert.equal(S.solve(snapshots,s).results.length,110);
 s.pool='unrecognized';assert.equal(S.valid(s),false);
 const q={...S.initial(5),pool:'weapon'};
 assert.match(S.solve(base,q).error,/已有角色/);assert.equal(P.planQuery(catalog,q).count,0);
 q.units[0]={rule:'owned',c:2,r:1};
 assert.equal(P.planQuery(catalog,q).count,0);
});
