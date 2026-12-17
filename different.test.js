'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('./solver'), R=require('./ranking');
const original=S.decode(require('./data.json'));
test('Team order remains irrelevant unless the lead changes',()=>{
 const mask=15;
 const row=(lead,ids,dps)=>({lead,mask,dps,gold:4,members:ids.map(id=>({id,c:0,r:0}))});
 const a=row(0,[0,1,2,3],300),b=row(1,[1,2,3,0],298),c=row(0,[0,3,1,2],299);
 const x=S.solve([b,c,a],S.initial(4));
 assert.deepEqual(x.different,[a]);assert.deepEqual(x.differentByLead,[a,b]);
 const old=S.initial(4);delete old.byLead;assert.ok(S.valid(old));old.byLead='true';assert.ok(!S.valid(old));
});
test('Lead winners outside the 2000-row display limit are retained',()=>{
 const base=S.solve(original,S.initial(14));
 const top=base.results.find(x=>x.mask===15&&x.lead===0);
 const low=base.results.find(x=>x.mask===15&&x.lead===1);
 const q=R.collect(base,S.initial(14),8100);
 for(let i=0;i<8099;i++)q.add({...top,dps:20000+i},1);
 q.add({...low,dps:1000},1);
 const ranked=q.finish();
 assert.equal(ranked.results.length,2000);
 assert.equal(ranked.different.length,1);
 assert.equal(ranked.differentByLead.length,2);
 assert.equal(ranked.differentByLead[1].lead,1);
 assert.equal(ranked.differentByLead[0].dps,28098);
});