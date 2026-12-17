'use strict';
const Solver = (() => {
  const names = ['米提亚','冰神','奥黛塔','达妮卡','木偶','瓦列里','砂糖','阿罗夏','迪奥娜','菲谢尔','北斗'];
  const five = names.slice(0,5);
  const sigs = ['秘星典谕','银昼','白湖冬羽','春潮','超越之匙'];
  const cost = ({c,r}) => c+1+r;
  const initial = (budget=14) => ({budget,pool:'all',lead:-1,only5:false,distinct:false,
    units:five.map(()=>({c:-1,r:0,rule:'owned'}))});
  const integer=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
  function valid(s) {
    return s && integer(s.budget,0,35) && [-1,0,1,4].includes(s.lead)
      && (s.pool===undefined||['all','character','weapon'].includes(s.pool))
      && typeof s.only5==='boolean' && typeof s.distinct==='boolean'
      && Array.isArray(s.units) && s.units.length===5 && s.units.every(u=>u&&
        integer(u.c,-1,6) && integer(u.r,0,5) && ['owned','fixed','bench','must','out'].includes(u.rule)
        && (u.c>=0 || (u.r===0 && !['must','fixed'].includes(u.rule))));
  }
  // Only a positive delta is a purchase. Already owned signature weapons remain usable.
  function permits(pool,u,c,r) {
    if(pool==='character')return r<=u.r;
    if(pool==='weapon')return c<=u.c;
    return true;
  }
  function decode(data) {
    return data.rows.map(([gold,dps,idx,...codes])=>{
      const [ids,gear,sets,axis,estimated]=data.kits[idx];
      const members=ids.map((id,i)=>({id,c:Math.floor(codes[i]/10),r:codes[i]%10,
        weapon:gear[i],set:sets[i].replace('元素精通 2+2（+160）','精通 2+2'),slot:i}));
      const mask=ids.reduce((acc,id)=>acc|(1<<id),0);
      return {gold,dps,estimated,members,mask,lead:ids[0],axis};
    });
  }
  // Retain sunk costs for benched characters and unequipped signature weapons.
  function evaluate(row,s,spent,mandatory,excluded) {
    if((row.mask&mandatory)!==mandatory || row.mask&excluded || (s.only5 && row.mask>=32)
       || (s.lead!==-1 && row.lead!==s.lead))return -1;
    let total=spent;
    for(const m of row.members) {
      if(m.id>=5)continue;
      const u=s.units[m.id];
      if(!permits(s.pool,u,m.c,m.r))return -1;
      if(m.c<u.c || (m.r>0 && m.r<u.r))return -1;
      if((u.rule==='fixed'||u.rule==='bench') && (m.c!==u.c || m.r!==u.r))return -1;
      total+=(m.c-u.c)+Math.max(0,m.r-u.r);
    }
    return total;
  }
  function solve(data,s) {
    if(!valid(s)) throw new Error('配置超出范围');
    let spent=0,mandatory=0,excluded=0;
    s.units.forEach((u,i)=>{
      spent+=cost(u);
      if(u.rule==='must'||u.rule==='fixed')mandatory|=1<<i;
      if(u.rule==='out')excluded|=1<<i;
    });
    const results=[], levels=new Set();
    let error='';
    if(spent>s.budget)error='配置已占 '+spent+' 金，超过预算 '+(spent-s.budget)+' 金。';
    else if(mandatory===31)error='四人队最多指定 4 位角色上场，请放开至少一位。';
    else if(s.lead!==-1 && (excluded&(1<<s.lead)))error='指定的主 C 已被排除，请更改主 C 或角色条件。';
    else if(s.only5 && five.filter((_,i)=>!(excluded&(1<<i))).length<4)error='可用五星不足四人，请允许四星补位或减少排除的角色。';
    else if(s.pool==='weapon'&&s.budget>0&&s.units.every(u=>u.c===-1))error='仅武器池不能新增角色。请先填写已有角色，或切换到「不限」。';
    if(!error || spent>s.budget) {
      for (const row of data) {
        const total=evaluate(row,s,spent,mandatory,excluded);
        if(total<0||total>35)continue;
        levels.add(total);
        if(total===s.budget) results.push(row);
      }
    }
    results.sort((a,b)=>b.dps-a.dps||b.gold-a.gold);
    const teams=new Set();
    const different=results.filter(row=>{
      if(teams.has(row.mask))return false;
      teams.add(row.mask);return true;
    });
    const nearest=[...levels].sort((a,b)=>a-b);
    const lower=nearest.filter(k=>k<s.budget).at(-1),higher=nearest.find(k=>k>s.budget);
    return {spent,error,results,different,lower,higher};
  }
  function changes(row,s) {
    let added=[],stored=[];
    for(let i=0;i<5;i++) {
      const u=s.units[i], m=row.members.find(x=>x.id===i);
      const n=names[i];
      if(!m) {
        if(cost(u))stored.push(n+'未上场 '+cost(u)+' 金');
        continue;
      }
      if(m.c>u.c)added.push(n+(m.c===0?'本体':m.c+'命')+' +'+(m.c-u.c));
      if(m.r>u.r)added.push(sigs[i]+'精'+m.r+' +'+(m.r-u.r));
      if(u.r>0 && !m.r)stored.push(sigs[i]+'未装备 '+u.r+' 金');
    }
    return {added,stored};
  }
  return {names,five,sigs,permits,initial,cost,valid,decode,solve,changes};
})();
if (typeof module!=='undefined' && module.exports) module.exports=Solver;
