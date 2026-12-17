'use strict';
// Fast pass: measured effects on each teammate, including off-field party buffs.
// The separate offline pass evaluates the actual combinations without this approximation.
const Equipment=(()=>{
 const core=typeof module!=='undefined'&&module.exports?require('./solver'):Solver;
 const planner=typeof module!=='undefined'&&module.exports?require('./planner'):Planner;
 const {yaeId,sigs}=core;
 const rolePool=(id,slot)=>String(id)+((id===0||id===1)&&slot>0?'s':'');
 const tier=c=>c<=1?0:c<=4?2:6;
 const total=v=>v[0]+v[1]+v[2]+v[3]+v[4];
 const ratio=(v,z)=>v.map((x,i)=>z[i]>0?x/z[i]:1);
 const multiply=(x,y)=>[x[0]*y[0],x[1]*y[1],x[2]*y[2],x[3]*y[3],x[4]*y[4]];
 const dominates=(x,y)=>x[0]>=y[0]&&x[1]>=y[1]&&x[2]>=y[2]&&x[3]>=y[3]&&x[4]>=y[4];
 const dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2]+x[3]*y[3]+x[4]*y[4];
 const orderKey=ids=>ids.join('-');
 function create(catalog,gear,samples,baseline,checked=[],accuracy=null){
   const audited=new Map(),verified=new Map();
   for(const [k,val] of checked){const [plan,gear]=k.split("@");if(!audited.has(plan))audited.set(plan,new Map());audited.get(plan).set(gear,val)}
   const indexByTeam=new Map(catalog.teams.map((t,i)=>[orderKey(t.slots.map(s=>s[0])),i]));
   const dots=new Map(),frontiers=new Map(),combos=new Map(),known=new Map(),externals=Array.from({length:7},()=>[]);
   const {items,pools}=gear;
   let stock={}, allowed={}, stamp='', activeItems=items;
   function configure(state){
     const next=JSON.stringify([state.inventory||{},state.allowed||{}]);
     if(stamp===next)return;
     stamp=next;
     stock=state.inventory||{}; allowed=state.allowed||{};
     activeItems=Object.fromEntries(Object.entries(items).map(([id,[name,rarity,ref]])=>
       [id,[name,rarity,stock[id]?.ref||ref]]));
     verified.clear();frontiers.clear();combos.clear();
   }
   function candidates(ti,i,exclude){
     const slot=catalog.teams[ti].slots[i],role=rolePool(slot[0],i);
     return pools[role].filter(w=>(!exclude||items[w][1]!==5) &&
       (stock[w]?.count??1)>0 && (!allowed[role]||allowed[role].includes(w)));
   }
   function customLimits(){return Object.keys(stock).length>0||Object.keys(allowed).length>0}
   function changed(ids){return ids.some(w=>w&&activeItems[w][2]!==items[w][2])}
   function maskFits(ti,mask,exclude){
     const list=[ti, ...[0,1,2,3].map(i=>mask&(1<<i)?1:0)];
     return combinations(list,exclude).ids.length>0;
   }
   for(const [k,d,axis,parts] of samples){
     const v=parts.concat(Math.max(0,d-parts.reduce((a,b)=>a+b,0)));
     dots.set(k,{d,axis,v});
   }
   for(const [k,d,axis,parts] of baseline){
     const code=k.split('/').map(Number);
     const yi=catalog.teams[code[0]].slots.findIndex(slot=>slot[0]===yaeId);
     if(yi>=0&&!known.has(k))externals[Math.floor(code[yi+1]/10)].push(code);
     known.set(k,{d,axis,parts});
   }
   const idOf=r=>[indexByTeam.get(orderKey(r.members.map(m=>m.id))),...r.members.map(m=>m.c*10+m.r)];
   function reference(t,c){
     const a=dots.get([t,c,'base',-1,0,-1,0].join('/'));
     if(!a)throw Error('缺少参考阵容 '+t);
     return a;
   }
   // Combine the independently measured constellation effects for an unlisted build.
   function contribution(p,prior){
     const ti=p[0],tm=catalog.teams[ti],anchor=reference(ti,2);
     const saved=known.get(p.join('/'));
     const primary=tier(Math.floor(p[1]/10));
     const axis=saved?.axis||prior?.axis||reference(ti,primary).axis;
     if(saved?.parts){
       return {v:saved.parts.concat(Math.max(0,saved.d-saved.parts.reduce((a,b)=>a+b,0))),axis};
     }
     let v=anchor.v;
     for(let i=0;i<4;i++){
       const code=p[i+1],r=code%10,c=Math.floor(code/10),[id,,,,,sig]=tm.slots[i];
       if(id>=5&&id!==yaeId)continue;
       let test;
       if(id===yaeId)test=dots.get([ti,2,'yae',i,0,c,0].join('/'));
       else if(r){
         const lo=dots.get([ti,2,'sig',i,sig,c,1].join('/'));
         const hi=dots.get([ti,2,'sig',i,sig,c,5].join('/'));
         test={v:lo.v.map((x,j)=>x+(hi.v[j]-x)*(r-1)/4)};
       }else test=dots.get([ti,2,'c',i,0,c,0].join('/'));
       if(test)v=multiply(v,ratio(test.v,anchor.v));
     }
     const scale=(saved?.d||prior?.dps||total(v))/total(v);
     return {v:v.map(x=>x*scale),axis};
   }
   function combinations(p,exclude){
     const ti=p[0],tm=catalog.teams[ti];
     const mask=p.slice(1).reduce((n,b,i)=>b%10?n|(1<<i):n,0);
     const key=[ti,mask,+exclude].join('/');
     let table=combos.get(key);if(table)return table;
     const lists=tm.slots.map(([id],i)=>mask&(1<<i)?[0]:
       candidates(ti,i,exclude));
     const ids=[];
     function visit(a){
       if(a.length===4){ids.push(a);return;}
       for(const w of lists[a.length])if(!w||a.filter(v=>v===w).length<(stock[w]?.count??1))visit(a.concat(w));
     }
     visit([]);

     table={key,ids,lists};
     combos.set(key,table);return table;
   }
   // Compare every distinct loadout. A component-wise dominated vector can never
   // win for any non-negative distribution of damage over the team.
   function front(p,exclude) {
     const ti=p[0],tm=catalog.teams[ti],table=combinations(p,exclude);
     const stages=tm.slots.map(([id],i)=>p[i+1]%10?2:tier(Math.floor(p[(id>=5?0:i)+1]/10)));
     const key=table.key+'-'+stages.join('');
     const old=frontiers.get(key);if(old)return old;
     const mult=table.lists.map((ws,i)=>{
       const ref=reference(ti,stages[i]);
       return new Map(ws.map(w=>{
         const one=[1,1,1,1,1];
         if(!w)return [w,one];
         function effect(r){
           const sample=dots.get([ti,stages[i],'w',i,w,-1,r].join('/'));
           if(!sample){
             if(!r && w===tm.slots[i][2])return one;
             throw Error('缺少武器样本 '+w+' / '+r);
           }
           return sample.axis!==ref.axis?Array(5).fill(sample.d/ref.d):ratio(sample.v,ref.v);
         }
         const standard=effect(0),defaultRank=items[w][2],rank=activeItems[w][2];
         if(rank===defaultRank)return [w,standard];
         const other=effect(defaultRank===5?1:5), weight=Math.abs(rank-defaultRank)/4;
         return [w,standard.map((v,j)=>v*(1-weight)+other[j]*weight)];
       }));
     });
     const best=[];
     for(const ids of table.ids){
       const vec=multiply(multiply(mult[0].get(ids[0]),mult[1].get(ids[1])),multiply(mult[2].get(ids[2]),mult[3].get(ids[3])));
       if(best.some(b=>dominates(b.vec,vec)))continue;
       for(let j=best.length-1;j>=0;j--)if(dominates(vec,best[j].vec))best.splice(j,1);
       best.push({ids,vec});
     }
     frontiers.set(key,best);return best;
   }
   function equip(plan,ids,dps,axis,method='fast'){
     const row=planner.unpack(catalog,plan,Math.round(dps),axis,sigs);
     row.plan=plan;row.gear=ids;row.method=method;row.simulated=method!=='fast';
     for(const m of row.members){
       const w=ids[m.slot];
       if(m.r){
         if(w!==0)throw Error('专武不可替换');
         m.weaponId=catalog.teams[plan[0]].slots[m.slot][5];m.rarity=5;
       }else{
         const [name,stars,ref]=activeItems[w];
         m.weaponId=w;m.refine=ref;m.weapon=name+' 精'+ref;m.rarity=stars;
       }
     }
     return row;
   }
   function resultKey(p,ids){
     const raw=p.join('/')+'@'+ids.join('/');
     if(!changed(ids))return raw;
     return raw+'~'+ids.map((w,i)=>w?activeItems[w][2]:p[i+1]%10).join('/');
   }
   function scope(p,exclude){
     return p.join('/')+':'+Number(exclude)+':'+stamp;
   }
   function rememberWinner(row,exclude){
     if(!accuracy)return;
     accuracy.keep(scope(row.plan,exclude),row);
     accuracy.remember(resultKey(row.plan,row.gear),row.dps,row.axis);
   }
   function checkedBest(p,exclude){
     const key=p.join('/'),hits=audited.get(key);
     if(!hits)return null;
     const id=key+':'+Number(exclude);
     if(verified.has(id))return verified.get(id);
     let winner=null;
     for(const gearIds of combinations(p,exclude).ids){
       const v=!changed(gearIds)&&hits.get(gearIds.join('/'));
       if(!v){winner=null;break}
       if(!winner||v[0]>winner.dps)winner=equip(p,gearIds,v[0],v[1],'exact');
     }
     verified.set(id,winner);return winner;
   }
   function best(p,exclude,prior=null){
     if(!combinations(p,exclude).ids.length)return null;
     const frozen=accuracy?.winner(scope(p,exclude));
     if(frozen&&combinations(p,exclude).ids.some(a=>a.every((w,i)=>w===frozen[2][i])))
       return equip(p,frozen[2],frozen[0],frozen[1],'exact');
     const full=checkedBest(p,exclude);
     if(full)return full;
     const {v,axis}=contribution(p,prior);
     const choices=front(p,exclude);
     let d=-1,ids;
     for(const x of choices){
       const score=dot(v,x.vec);
       if(score>d){d=score;ids=x.ids}
     }
     if(!(d>0&&Number.isFinite(d)))throw new Error('无效伤害');
     if(accuracy){
       const k=resultKey(p,ids);
       const direct=accuracy.read(k)||(!changed(ids)&&audited.get(p.join('/'))?.get(ids.join('/')));
       if(direct){
         const row=equip(p,ids,direct[0],direct[1],choices.length===1&&combinations(p,exclude).ids.length===1?'exact':'checked');
         row.estimate=Math.round(accuracy.estimate(k,p,d));
         return row;
       }
     }
     return equip(p,ids,accuracy?accuracy.adjust(p,d):d,axis);
   }
   function roster(yae){
     return externals[yae].map(p=>{
       const e=known.get(p.join('/'));
       return planner.unpack(catalog,p,e.d,e.axis,sigs);
     });
   }
   function exactJob(p,ids){
     const job=planner.job(catalog,p,ids,activeItems);
     job.idx=resultKey(p,ids);
     return job;
   }
   return {resultKey,rememberWinner,configure,customLimits,maskFits,best,checkedBest,equip,idOf,combinations,front,roster,exactJob,contribution,items,pools};
 }
 return {create,rolePool};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Equipment;
