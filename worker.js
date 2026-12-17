function simulate({rows,danica}){
 const C=GensriConfig,E=GensriEngine;
 const res=[];

 for (const row of rows) {
   const {lead,tid,slots}=row;
   if(C.state()?.activeTeam!==tid) C.init({...GensriTeamPages.anastasya,defaultTeam:tid},store);
   if(C.state().activeTeam!==tid) throw Error('bad team '+tid+' '+C.state().activeTeam);
   const S=C.state();
   const axes={odetteBurst:0,annaBurst:1,danicaBurst:lead===0?0:1,gloryNormal:'5A'};
   if(lead===0){axes.mitiaChargeMode='average';if(slots[0][1]===6)axes.mitiaSixCounts=[8,9];else delete axes.mitiaSixCounts}
   const alloc=[];
   for(const [n,c,w,r,set] of slots) {
     const st=S.roles[n];
     Object.assign(st,{cons:c,weapon:w,refine:r,set,levels:{normal:10,skill:10,burst:10},weaponParams:{},weaponChoices:{}});
     if(n==='达妮卡'){
       Object.assign(st,structuredClone(danica[c===0?'c0':'c1Plus'][w===12517?'signature':'other']));
       st.circletPick='atkPct';
     }else if(C.rollMode(n)==='fast'){
       C.setRollTotal(n,34);
       alloc.push(n);
     }
   }
   const run=(flow)=>{
     axes.sandroneFlow=flow;
     S.global.axis={...axes};
     C.allocateAll(C.build(true,axes).buffs,alloc);
     const b=C.build(true,axes),r=E.run(b.setup);
     return [r.total/b.setup.duration,flow];
   };
   let a=run(row.axis==='S'?'short':'long');
   if(lead===2){
     let b=run(a[1]==='long'?'short':'long');if(b[0]>a[0])a=b;
   }
   res.push([row.idx,Math.round(a[0]),lead===2?a[1].toUpperCase()[0]:'']);
 }
 return res;
}

let store;
const initialization=GensriData.load('/data/',GensriTeamPages.anastasya.versionSources).then(v=>{store=v});
self.onmessage=async e=>{
 try{
  await initialization;
  const records=simulate(e.data);
  self.postMessage({records});
 }catch(err){self.postMessage({error:String(err.stack||err).slice(0,700)})}
};
