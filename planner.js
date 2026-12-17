'use strict';
// Use an independent team catalogue to enumerate exact investments before looking at DPS.
const Planner = (() => {
  const {limits,isFive,yaeId}=typeof module!=='undefined'&&module.exports?require('./solver'):Solver;
  function choices(slot,u,room,q,s) {
    const [id,,,,,sig]=slot;
    if(id===yaeId)return s.excludeFiveRoles?[]:[[(s.yae??1)*10,0,0]];
    if(id>=5)return [[60,0,0]];
    if(u.rule==='out')return [];
    if(u.rule==='bench'||u.rule==='fixed') {
      if(u.c<0||(!sig&&u.r))return [];
      return [[u.c*10+u.r,0,0]];
    }
    const codes=[];
    for(let c=Math.max(0,u.c);c<=6&&c-u.c<=room;c++){
      // Spare weapons still count even if the owner uses a free alternative.
      if(c-u.c>room-q.weapon)break;
      codes.push([10*c,c-u.c,0]);
      if(sig)for(let r=Math.max(1,u.r);r<=5&&c-u.c+r-u.r<=room;r++){
        if(r-u.r>room-q.character)break;
        codes.push([10*c+r,c-u.c+r-u.r,r-u.r]);
      }
    }
    return codes;
  }
  function planQuery(templates,s,canEquip=null) {
    const spent=s.units.reduce((a,u)=>a+u.c+1+u.r,0);
    const room=s.budget-spent, pool=[];
    if(room<0 || s.budget<1)return {count:0,plans:function*(){}};
    const q=limits(s,spent),maxW=room-q.character;
    if(q.weapon>maxW)return {count:0,plans:function*(){}};
    const forced=s.units.map((u,i)=>['must','fixed'].includes(u.rule)?i:-1).filter(i=>i>=0);
    for(let ti=0;ti<templates.teams.length;ti++){
      const {slots}=templates.teams[ti], ids=slots.map(slot=>slot[0]);
      if(s.lead!==-1&&ids[0]!==s.lead||s.only5&&ids.some(id=>!isFive(id))||forced.some(id=>!ids.includes(id)))continue;
      const options=slots.map(slot=>choices(slot,s.units[slot[0]],room,q,s));
      if(options.some(o=>!o.length))continue;
      // A signature can make an otherwise impossible shared inventory feasible.
      let groups=[options];
      if(canEquip){
        let masks=[0];
        for(let i=0;i<4;i++){
          const hasBase=options[i].some(([v])=>v%10===0);
          const hasSig=options[i].some(([v])=>v%10!==0);
          const signed=hasSig?masks.map(m=>m|(1<<i)):[];
          masks=hasBase?masks.concat(signed):signed;
        }
        const feasible=masks.filter(m=>canEquip(ti,m));
        if(feasible.length!==masks.length)groups=feasible.map(mask=>options.map((list,i)=>
          list.filter(([v])=>Boolean(v%10)===Boolean(mask&(1<<i)))));
      }
      for(const sets of groups){

      // Count by both remaining cost and weapon copies. An unrestricted slot
      // is a choice of pool, not a second occurrence of the same loadout.
      const ways=Array.from({length:5},()=>Array.from({length:room+1},()=>new Float64Array(maxW+1)));
      ways[4][0][0]=1;
      for(let i=3;i>=0;i--)for(const [,p,w] of sets[i]){
        for(let rem=p;rem<=room;rem++){
          const out=ways[i][rem],next=ways[i+1][rem-p];
          for(let k=w;k<=Math.min(maxW,rem-p+w);k++)out[k]+=next[k-w];
        }
      }
      function countAt(i,left,usedW){
        let count=0;
        const freq=ways[i][left];
        for(let k=Math.max(0,q.weapon-usedW);k<=Math.min(left,maxW-usedW);k++)count+=freq[k];
        return count;
      }
      const count=countAt(0,room,0);
      if(count)pool.push({ti,sets,countAt,count});
      }
    }
    function* plans(){
      for(const {ti,sets,countAt} of pool){
        function* visit(i,left,usedW,prefix){
          if(i===4){yield prefix;return;}
          for(const [v,p,w] of sets[i])if(p<=left&&countAt(i+1,left-p,usedW+w)){
            yield* visit(i+1,left-p,usedW+w,[...prefix,v]);
          }
        }
        yield* visit(0,room,0,[ti]);
      }
    }
    return {count:pool.reduce((n,a)=>n+a.count,0),plans};
  }
  function enumerate(templates,s){return [...planQuery(templates,s).plans()];}
  function job(templates,plan,loadout=null,items=null){
    const [ti,...codes]=plan;
    const t=templates.teams[ti];
    const slots=t.slots.map((slot,i)=>{
      const [,name,base,,ref,sig,set]=slot,v=codes[i],r=v%10;
      const wid=loadout?.[i]||base;
      return [name,Math.floor(v/10),r?sig:wid,r||(items?.[wid]?.[2]||ref),set];
    });
    return {idx:plan.join('/'),lead:[0,1,4].indexOf(t.slots[0][0]),tid:t.tid,slots};
  }
  function unpack(templates,plan,score,axis,sigs){
    const [ti,...codes]=plan;
    let gold=0,mask=0;
    const members=templates.teams[ti].slots.map((slot,index)=>{
      const [id,,,wp,ref,,,set]=slot, c=Math.floor(codes[index]/10), r=codes[index]%10;
      if(id<5)gold+=1+c+r;
      mask|=1<<id;
      return {id,c,r,slot:index,set:set.replace('元素精通 2+2（+160）','精通 2+2'),weapon:(r?sigs[id]:wp)+' 精'+(r||ref)};
    });
    return {gold,dps:score,estimated:true,simulated:true,members,mask,lead:members[0].id,axis};
  }
  return {enumerate,planQuery,job,unpack};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Planner;
