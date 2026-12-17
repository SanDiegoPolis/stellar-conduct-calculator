'use strict';
// Enumerate only account-legal character/constellation/signature plans. For each
// plan keep its best weapon combination, so a lineup cannot fill the list by swapping gear.
const Ranking=(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const S=node?require('./solver'):Solver;
 const P=node?require('./planner'):Planner;
 const priority=(a,b)=>b.dps-a.dps||b.gold-a.gold;
 function prepare(catalog,opt,stock,s) {
   const source=s.excludeFiveRoles?stock:stock.concat(opt.roster(s.yae??1));
   // Pre-selection operates on gold and roster only. A disallowed default weapon
   // must be replaced, not used to delete a team that has valid alternatives.
   const base=S.solve(source,{...s,excludeFiveWeapons:false});
   opt.configure(s);
   const q=P.planQuery(catalog,s,opt.customLimits()?(ti,mask)=>opt.maskFits(ti,mask,!!s.excludeFiveWeapons):null);
   if(!base.error && !q.count && opt.customLimits() && P.planQuery(catalog,s).count){
     base.error='当前武器库存无法配齐队伍。请检查候选勾选、同名武器数量和五星下位武器限制。';
     base.lower=base.higher=undefined;
   }
   const prior=new Map(base.results.map(row=>[opt.idOf(row).join('/'),row]));
   const no5=!!s.excludeFiveWeapons;
   const score=p=>opt.best(p,no5,prior.get(p.join('/')));
   const seed=()=>base.results.map(r=>score(opt.idOf(r))).filter(Boolean);
   return {base,q,score,seed,no5};
 }
 function collect(base,s,expected){
   let examined=0,combos=0,needAudit=0;
   const topByLead=new Map();
   let list=[];
   function add(row,count){
     examined++;combos+=count;
     if(row.method==='fast')needAudit++;
     const key=S.lineupKey(row,true),last=topByLead.get(key);
     if(!last||priority(row,last)<0)topByLead.set(key,row);
     list.push(row);
     if(expected>8000&&list.length>=4000)list=list.sort(priority).slice(0,2000);
   }
   function finish(){
     if(expected>8000&&list.length>2000)list=list.sort(priority).slice(0,2000);
     const done=S.solve(list,s);
     if(done.results.length!==list.length||examined!==expected)throw Error('角色或卡池条件核对失败');
     const differentByLead=Array.from(topByLead.values()).sort(priority);
     return {...done,lower:base.lower,higher:base.higher,examined,combos,needAudit,differentByLead,different:S.uniqueTeams(differentByLead)};
   }
   return {add,finish};
 }
 function sweep(task,opt,s){
   const collector=collect(task.base,s,task.q.count),iter=task.q.plans();
   let progress=0;
   function step(limit){
     const end=Math.min(progress+limit,task.q.count);
     while(progress<end){
       const p=iter.next().value;
       collector.add(task.score(p),opt.combinations(p,task.no5).ids.length);
       progress++;
     }
     return progress;
   }
   return {step,finish:collector.finish};
 }
 return {prepare,collect,sweep};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Ranking;
