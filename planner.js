'use strict';
// Use an independent team catalogue to enumerate exact investments before looking at DPS.
const Planner = (() => {
  const permits=(typeof module!=='undefined'&&module.exports?require('./solver'):Solver).permits;
  function choices(slot,u,room,mode) {
    const [id,,,,,sig]=slot;
    if(id>=5)return [[60,0]];
    if(u.rule==='out')return [];
    if(u.rule==='bench'||u.rule==='fixed') {
      if(u.c<0||(!sig&&u.r))return [];
      return [[u.c*10+u.r,0]];
    }
    const codes=[];
    for(let c=Math.max(0,u.c);c<=6&&c-u.c<=room;c++){
      // Spare weapons still count even if the owner uses a free alternative.
      if(permits(mode,u,c,0))codes.push([10*c,c-u.c]);
      if(sig)for(let r=Math.max(1,u.r);r<=5&&c-u.c+r-u.r<=room;r++){
        if(permits(mode,u,c,r))codes.push([10*c+r,c-u.c+r-u.r]);
      }
    }
    return codes;
  }
  function planQuery(templates,s) {
    const spent=s.units.reduce((a,u)=>a+u.c+1+u.r,0);
    const room=s.budget-spent, pool=[];
    if(room<0 || s.budget<2)return {count:0,plans:function*(){}};
    const forced=s.units.map((u,i)=>['must','fixed'].includes(u.rule)?i:-1).filter(i=>i>=0);
    for(let ti=0;ti<templates.teams.length;ti++){
      const {slots}=templates.teams[ti], ids=slots.map(slot=>slot[0]);
      if(s.lead!==-1&&ids[0]!==s.lead||s.only5&&ids.some(id=>id>=5)||forced.some(id=>!ids.includes(id)))continue;
      const sets=slots.map(slot=>choices(slot,s.units[slot[0]],room,s.pool));
      if(sets.some(o=>!o.length))continue;
      // Suffix counts let us skip branches that cannot spend the remaining gold.
      const ways=Array.from({length:5},()=>Array(room+1).fill(0));
      ways[4][0]=1;
      for(let i=3;i>=0;i--)for(const [,p] of sets[i]){
        for(let rem=p;rem<=room;rem++)ways[i][rem]+=ways[i+1][rem-p];
      }
      if(ways[0][room])pool.push({ti,sets,ways});
    }
    function* plans(){
      for(const {ti,sets,ways} of pool){
        function* visit(i,left,prefix){
          if(i===4){yield prefix;return;}
          for(const [v,p] of sets[i])if(p<=left&&ways[i+1][left-p]){
            yield* visit(i+1,left-p,[...prefix,v]);
          }
        }
        yield* visit(0,room,[ti]);
      }
    }
    return {count:pool.reduce((n,a)=>n+a.ways[0][room],0),plans};
  }
  function enumerate(templates,s){return [...planQuery(templates,s).plans()];}
  function job(templates,plan){
    const [ti,...codes]=plan;
    const t=templates.teams[ti];
    const slots=t.slots.map((slot,i)=>{
      const [,name,base,,ref,sig,set]=slot,v=codes[i],r=v%10;
      return [name,Math.floor(v/10),r?sig:base,r||ref,set];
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
