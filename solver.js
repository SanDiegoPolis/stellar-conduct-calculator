'use strict';
const Solver = (() => {
  const names = ['米提亚','冰神','奥黛塔','达妮卡','木偶','瓦列里','砂糖','阿罗夏','迪奥娜','菲谢尔','北斗','八重神子'];
  const five = names.slice(0,5);
  const yaeId=11;
  const isFive=id=>id<5||id===yaeId;
  const sigs = ['秘星典谕','银昼','白湖冬羽','春潮','超越之匙'];
  const cost = ({c,r}) => c+1+r;
  const initial = (budget=14) => ({budget,pool:'all',pools:{},inventory:{},allowed:{},lead:-1,yae:1,requireYae:false,excludeFiveRoles:false,excludeFiveWeapons:false,only5:false,distinct:false,byLead:false,
    units:five.map(()=>({c:-1,r:0,rule:'owned'}))});
  const integer=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
  const poolTypes=['all','character','weapon'];
  // Absolute budget positions survive +/- and changes to owned investments.
  const poolAt=(s,g)=>s.pools?.[g]??s.pool??'all';
  function limits(s,spent,end=s.budget){
    if(s.split && !s.split.kind){
      const {character,weapon}=s.split;
      return {character,weapon,all:Math.max(0,end-spent-character-weapon)};
    }
    // Older saves linked one input to its complement. Decode both before migration.
    if(s.split){
      const room=Math.max(0,end-spent),part=Math.min(s.split.amount,room);
      const weapon=s.split.kind==='weapon'?part:room-part;
      return {character:room-weapon,weapon,all:0};
    }
    const counts={character:0,weapon:0,all:0};
    for(let g=spent+1;g<=end;g++)counts[poolAt(s,g)]++;
    return counts;
  }
  function valid(s) {
    return s && integer(s.budget,0,35) && [-1,0,1,4].includes(s.lead)
      && (s.split==null||(['character','weapon'].includes(s.split.kind)&&integer(s.split.amount,0,35))
        ||(s.split.kind===undefined&&integer(s.split.character,0,35)&&integer(s.split.weapon,0,35-s.split.character)))
      && (s.pool===undefined||poolTypes.includes(s.pool))
      && (s.pools===undefined||(s.pools && typeof s.pools==='object' && !Array.isArray(s.pools)
        && Object.entries(s.pools).every(([g,p])=>String(+g)===g && integer(+g,1,35)&&poolTypes.includes(p))))
      && (s.yae===undefined||integer(s.yae,0,6))
      && (s.requireYae===undefined||s.requireYae===false)
      && ['excludeFiveRoles','excludeFiveWeapons'].every(k=>s[k]===undefined||typeof s[k]==='boolean')
      && (s.byLead===undefined||typeof s.byLead==='boolean')
      && typeof s.only5==='boolean' && typeof s.distinct==='boolean'
      && Array.isArray(s.units) && s.units.length===5 && s.units.every(u=>u&&
        integer(u.c,-1,6) && integer(u.r,0,5) && ['owned','fixed','bench','must','out'].includes(u.rule)
        && (u.c>=0 || (u.r===0 && !['must','fixed'].includes(u.rule))));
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
  function evaluate(row,s,spent,mandatory,excluded,quotas) {
    if((row.mask&mandatory)!==mandatory || row.mask&excluded || (s.only5 && row.members.some(m=>!isFive(m.id)))
       || (s.lead!==-1 && row.lead!==s.lead))return -1;
    let total=spent, weapons=0;
    for(const m of row.members) {
      if(m.id===yaeId&&(s.excludeFiveRoles||m.c!==(s.yae??1)||m.r!==0))return -1;
      if(s.excludeFiveWeapons && m.r===0 && m.rarity===5)return -1;
      if(m.id>=5)continue;
      const u=s.units[m.id];
      if(m.c<u.c || (m.r>0 && m.r<u.r))return -1;
      if((u.rule==='fixed'||u.rule==='bench') && (m.c!==u.c || m.r!==u.r))return -1;
      const added=Math.max(0,m.r-u.r);
      weapons+=added;
      total+=m.c-u.c+added;
    }
    const q=quotas[total];
    return q && weapons>=q.weapon && total-spent-weapons>=q.character ? total : -1;
  }
  const lineupKey=(row,byLead=false)=>byLead?row.mask*16+row.lead:row.mask;
  function uniqueTeams(sorted,byLead=false){
    const keys=new Set();
    return sorted.filter(row=>{
      const k=lineupKey(row,byLead);
      if(keys.has(k))return false;
      keys.add(k);return true;
    });
  }
  function solve(data,s) {
    if(!valid(s)) throw new Error('配置超出范围');
    let spent=0,mandatory=0,excluded=0;
    s.units.forEach((u,i)=>{
      spent+=cost(u);
      if(u.rule==='must'||u.rule==='fixed')mandatory|=1<<i;
      if(u.rule==='out')excluded|=1<<i;
    });
    const results=[], levels=new Set(), quotas=[];
    // Neighbouring budgets must use their own active prefix of the slot settings.
    for(let g=spent;g<=35;g++)quotas[g]=limits(s,spent,g);
    const q=quotas[s.budget];
    let error='';
    if(spent>s.budget)error='配置已占 '+spent+' 金，超过预算 '+(spent-s.budget)+' 金。';
    else if(q.character+q.weapon>s.budget-spent)error='两池最低投入共 '+(q.character+q.weapon)+' 金，还差 '+(q.character+q.weapon+spent-s.budget)+' 金。请增加总金数或降低最低投入。';
    else if(mandatory===31)error='四人队最多指定 4 位角色上场，请放开至少一位。';
    else if(s.lead!==-1 && (excluded&(1<<s.lead)))error='指定的主 C 已被排除，请更改主 C 或角色条件。';
    else if(s.only5 && five.filter((_,i)=>!(excluded&(1<<i))).length+(s.excludeFiveRoles?0:1)<4)error='可用五星不足四人，请允许四星补位或减少排除的角色。';
    else if(s.budget>0&&q.weapon===s.budget&&s.units.every(u=>u.c===-1))error='仅武器池不能新增角色。请先填写已有角色，或减少武器池的最低投入。';
    for (const row of data) {
      const total=evaluate(row,s,spent,mandatory,excluded,quotas);
      if(total<0||total>35)continue;
      levels.add(total);
      if(total===s.budget) results.push(row);
    }
    results.sort((a,b)=>b.dps-a.dps||b.gold-a.gold);
    const differentByLead=uniqueTeams(results,true);
    const different=uniqueTeams(differentByLead);
    const nearest=[...levels].sort((a,b)=>a-b);
    const lower=nearest.filter(k=>k<s.budget).at(-1),higher=nearest.find(k=>k>s.budget);
    return {spent,error,results,different,differentByLead,lower,higher};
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
  // Construct a witness schedule. Never count unused copies or owned refines as purchases.
  function schedule(row,s){
    const spent=s.units.reduce((n,u)=>n+cost(u),0);
    const reserved=s.split?{character:0,all:s.budget-spent}:limits(s,spent), steps=[],characters=[],weapons=[];
    for(const m of row.members){
      if(m.id>=5)continue;
      const u=s.units[m.id];
      for(let c=u.c+1;c<=m.c;c++)characters.push({id:m.id,label:names[m.id]+(c===0?'本体':' '+c+' 命')});
      for(let r=u.r+1;r<=m.r;r++)weapons.push({id:m.id,label:names[m.id]+' '+sigs[m.id]+' 精 '+r});
    }
    const held=new Set(s.units.map((u,i)=>u.c<0?-1:i));
    for(let g=spent+1;g<=s.budget;g++){
      const rule=s.split?'all':poolAt(s,g);
      const pool=rule==='all'?(characters.length>reserved.character?'character':'weapon'):rule;
      reserved[rule]--;
      const idx=pool==='weapon'?Math.max(0,weapons.findIndex(x=>held.has(x.id))):0;
      const [item]=(pool==='weapon'?weapons:characters).splice(idx,1);
      if(!item)throw new Error('逐金分配与目标配置不符');
      if(pool==='character')held.add(item.id);
      steps.push({gold:g,pool,label:item.label,id:item.id});
    }
    if(weapons.length||characters.length)throw new Error('预算与补抽数量不符');
    return steps;
  }
  return {lineupKey,uniqueTeams,names,five,isFive,yaeId,sigs,poolAt,limits,schedule,initial,cost,valid,decode,solve,changes};
})();
if (typeof module!=='undefined' && module.exports) module.exports=Solver;
