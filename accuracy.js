'use strict';
// One key corresponds to one actual loadout (template, four constellations,
// signature ranks, four weapon IDs, and all non-default refinements).
// Do not treat a single direct replay as a search over all the weapons.
const Accuracy=(()=>{
 const valid=([d,a])=>Number.isSafeInteger(d)&&d>0&&['','S','L'].includes(a);
 function create(defaults,storage=null,version='stellar-audit-v2',extended=[]){
   const built=new Map(),ratios=new Map();
   for(const [key,raw,dps,axis] of defaults){
     built.set(key,[dps,axis]);
     ratios.set(key.split('@')[0],dps/raw);
   }
   for(const [key,raw,dps,axis] of extended)built.set(key,[dps,axis]);
   function adjust(p,d){return d*(ratios.get(p.join('/'))||1)}
   const observed=new Map(),winners=new Map();
   const capacity=4000;
   const push=(map,k,v,max)=>{
     if(map.has(k))map.delete(k);
     map.set(k,v);
     if(map.size>max)map.delete(map.keys().next().value);
   };
   if(storage){
     try{
       const v=JSON.parse(storage.getItem(version));
       for(const [k,r] of v?.scores||[])if(typeof k==='string'&&Array.isArray(r)&&valid(r))push(observed,k,r,capacity);
       for(const [k,r] of v?.winners||[])if(typeof k==='string'&&Array.isArray(r)&&valid(r)&&Array.isArray(r[2])&&r[2].length===4&&r[2].every(Number.isInteger))push(winners,k,r,350);
     }catch{}
   }
   function flush(){
     if(!storage)return;
     try{
       storage.setItem(version,JSON.stringify({scores:[...observed].slice(-1800),winners:[...winners].slice(-250)}));
     }catch{}
   }
   function remember(key,d,a){
     if(!valid([d,a]))throw Error('模拟结果无效');
     if(!built.has(key))push(observed,key,[d,a],capacity);
   }
   function read(k){return built.get(k)||observed.get(k)}
   function winner(k){return winners.get(k)}
   function keep(k,row){
     if(!valid([row.dps,row.axis]))throw Error('无效的武器精算记录');
     push(winners,k,[row.dps,row.axis,row.gear.slice()],350);
   }
   function estimate(key,p,d){return observed.has(key)?adjust(p,d):d}
   return {remember,read,winner,keep,flush,adjust,estimate};
 }
 return {create};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Accuracy;
