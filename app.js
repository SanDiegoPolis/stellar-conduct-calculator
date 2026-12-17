const data=Solver.decode(DATA);
let scoreStorage=null;
try{if(!location.hash.startsWith('#demo='))scoreStorage=localStorage}catch{}
const accuracy=Accuracy.create(CALIBRATION,scoreStorage,AUDIT_VERSION,EXTENDED);
const equip=Equipment.create(CATALOG,GEAR,MEASURED,PRECALC,CHECKED,accuracy);
const countFmt=n=>n.toLocaleString('zh-CN');
const key='stellar-73-account-v1';
const demo=/^#demo=(\d{1,2})$/.exec(location.hash);
const preview=Boolean(demo&&+demo[1]<=35);
let state=initial(preview?+demo[1]:14), page=0, result, activeRows=[];
let backup=null;
try{
 const saved=JSON.parse(localStorage.getItem(key));
 if(!preview&&saved){
   const next={...initial(),...saved,requireYae:false};
   if(Solver.valid(next)){
     const spent=next.units.reduce((n,u)=>n+cost(u),0),old=Solver.limits(next,spent);
     next.split=old.character||old.weapon?{character:old.character,weapon:old.weapon}:null;
     next.pool='all';next.pools={};
     for(const [id,v] of Object.entries(next.inventory))if(!GEAR.items[id]||!Number.isInteger(v?.count)||v.count<0||v.count>4||!Number.isInteger(v.ref)||v.ref<1||v.ref>5)delete next.inventory[id];
     for(const [id,a] of Object.entries(next.allowed))if(!Array.isArray(a)||!a.every(w=>GEAR.pools[id]?.includes(w)))delete next.allowed[id];
     state=next;
   }
 }
}catch{}
const pageSize=6;
function save(){
 if(preview){$('status').innerHTML='示例模式　<a href="calculator.html">返回我的配置</a>';return;}
 try{localStorage.setItem(key,JSON.stringify(state));$('status').textContent='已保存到本机';}
 catch{$('status').textContent='未开启本机存储';}
}
const options=(a)=>a.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
const cs=options([[-1,'未持有'],...Array.from({length:7},(_,c)=>[c,c+' 命'])]);
const rs=options(Array.from({length:6},(_,r)=>[r,r?'精 '+r:'无']));
const rules=options([['owned','已有'],['must','必上'],['fixed','锁定上场'],['bench','锁定可替补'],['out','排除']]);
$('units').innerHTML=five.map((n,i)=>`<div class="fields char" id="char${i}">
  <span class="person">${icon(i)}<b title="${i===1?'安娜丝塔夏':i===4?'桑多涅':n}">${n}</b></span>
  <select aria-label="${n}命座" id="c${i}">${cs}</select>
  <select aria-label="${n}专武" id="r${i}">${rs}</select>
  <select aria-label="${n}条件" id="rule${i}">${rules}</select></div>`).join('');
$('ticks').innerHTML=Array.from({length:8},(_,i)=>`<button aria-label="设为 ${5*i} 金" data-budget="${i*5}">${i*5}</button>`).join('');
function setBudget(n) {
 if(!Number.isFinite(n))n=state.budget;
 state.budget=Math.min(35,Math.max(0,Math.round(n)));render();
}
$('plus').onclick=()=>setBudget(state.budget+1);
$('minus').onclick=()=>setBudget(state.budget-1);
$('slide').oninput=e=>setBudget(+e.target.value);
$('gold').onfocus=e=>e.target.select();
$('gold').oninput=e=>{
 const n=e.target.valueAsNumber;
 if(Number.isInteger(n)&&n>=0&&n<=35){state.budget=n;render(true);}
};
$('gold').onchange=e=>setBudget(e.target.valueAsNumber);
$('gold').onblur=e=>setBudget(e.target.valueAsNumber);
$('gold').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('units').onchange=e=>{
 const el=e.target, i=+el.id.at(-1),u=state.units[i],v=el.value;
 if(el.id.startsWith('rule')){
   u.rule=v;
   if(v==='must'||v==='fixed')u.c=Math.max(u.c,0);
 }else if(el.id[0]==='c'){
   u.c=+v;
   if(u.c<0){u.r=0;if(u.rule!=='out'&&u.rule!=='bench')u.rule='owned'}
 }else{u.r=+v;if(u.r>0)u.c=Math.max(0,u.c)}
 render();
};
const remaining=()=>Math.max(0,state.budget-state.units.reduce((n,u)=>n+cost(u),0));
const splitValues=()=>state.split||{character:0,weapon:0};
function splitControls(){
 const room=remaining(),v=splitValues(),free=room-v.character-v.weapon;
 $('autoSplit').disabled=!v.character&&!v.weapon;
 $('freeGold').textContent=free<0?'还差 '+(-free)+' 金':free===0?(room?'已全部指定':'暂无新增投入'):'剩余 '+free+' 金自动分配';
 $('freeGold').classList.toggle('bad',free<0);
 const top=result?.results[0],pick=$('poolPick');
 pick.hidden=!top||!room;
 if(!pick.hidden){
   const weapon=top.members.reduce((n,m)=>n+(m.id<5?Math.max(0,m.r-state.units[m.id].r):0),0);
   pick.textContent=(result.examined?'首选合计':'初筛合计')+'　角色池 '+(room-weapon)+' 金 · 武器池 '+weapon+' 金';
 }
 for(const kind of ['character','weapon']){
   const input=$(kind+'Gold');
   input.disabled=!room&&!v[kind];input.max=Math.max(v[kind],v[kind]+free);
   if(document.activeElement!==input||input.value!==''||!room)input.value=v[kind];
   document.querySelectorAll('[data-split="'+kind+'"]').forEach(b=>{
     b.disabled=+b.dataset.delta<0?!v[kind]:free<=0;
   });
 }
}
function splitSet(kind,n){
 if(!Number.isFinite(n))return;
 const v=splitValues(),free=remaining()-v.character-v.weapon;
 const amount=Math.min(v[kind]+Math.max(0,free),Math.max(0,Math.round(n)));
 const next={...v,[kind]:amount};
 state.split=next.character||next.weapon?next:null;render();
}
for(const kind of ['character','weapon']){
 const input=$(kind+'Gold');
 input.onfocus=()=>input.select();
 input.oninput=()=>{if(input.value!==''&&Number.isInteger(input.valueAsNumber)&&input.valueAsNumber<=+input.max)splitSet(kind,input.valueAsNumber)};
 input.onchange=()=>{if(input.value!=='')splitSet(kind,input.valueAsNumber)};
 input.onblur=splitControls;
 input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
}
document.querySelectorAll('[data-split]').forEach(b=>b.onclick=()=>{
 const kind=b.dataset.split;splitSet(kind,splitValues()[kind]+Number(b.dataset.delta));
});
$('autoSplit').onclick=()=>{state.split=null;render()};
$('lead').onchange=e=>{state.lead=+e.target.value;render()};
$('yaeName').innerHTML=icon(Solver.yaeId)+'<b>八重神子</b><span>0 金</span>';
$('yae').innerHTML=options(Array.from({length:7},(_,i)=>[i,i+' 命']));
$('yae').onchange=e=>{state.yae=+e.target.value;render()};
function chooseYae(enabled){
 if(state.excludeFiveRoles===!enabled)return;
 state.excludeFiveRoles=!enabled;render();
}
$('yaeOn').onclick=()=>chooseYae(true);
$('yaeOff').onclick=()=>chooseYae(false);
$('noWeapon').onchange=e=>{state.excludeFiveWeapons=e.target.checked;render()};
$('only').onchange=e=>{state.only5=e.target.checked;render()};
function updateGrouping(){
 if(state.distinct&&$('distinct').checked)state.byLead=$('byLead').checked;
 state.distinct=$('distinct').checked;
 page=0;alternatives();save();
}
$('distinct').onchange=updateGrouping;
$('byLead').onchange=updateGrouping;
function fresh(all) {
 backup=structuredClone(state);
 state=all?initial():{...initial(state.budget),yae:state.yae,excludeFiveRoles:state.excludeFiveRoles,excludeFiveWeapons:state.excludeFiveWeapons,inventory:state.inventory,allowed:state.allowed,split:state.split};
 render();
 $('status').innerHTML='<button class="text clear" id="undo">撤销重置</button>';
 $('undo').onclick=()=>{state=backup;render()};
}
$('reset').onclick=()=>fresh(true);
$('clear').onclick=()=>fresh(false);
function inputs(preserve){
 const n=state.budget,used=result.spent;
 if(!preserve)$('gold').value=n;
 $('slide').value=n;$('slide').style.setProperty('--fill',n*100/35+'%');
 $('minus').disabled=n===0;$('plus').disabled=n===35;
 splitControls();
 $('yae').value=state.yae;$('yae').disabled=$('yaeGear').disabled=state.excludeFiveRoles;
 gearEditor.update();
 $('used').textContent=used+' 金';$('left').textContent=(n>=used?n-used:'超出 '+(used-n))+' 金';
 $('left').classList.toggle('bad',used>n);
 $('noWeapon').checked=state.excludeFiveWeapons;
 $('yaeOn').setAttribute('aria-pressed',String(!state.excludeFiveRoles));
 $('yaeOff').setAttribute('aria-pressed',String(state.excludeFiveRoles));
 $('yaeCard').classList.toggle('inactive',state.excludeFiveRoles);

 $('only').checked=state.only5;$('lead').value=state.lead;$('distinct').checked=state.distinct;
 state.units.forEach((u,i)=>{
   $('c'+i).value=u.c;$('r'+i).value=u.r;$('rule'+i).value=u.rule;
   $('char'+i).className='fields char '+u.rule+(u.c>-1?' held':'');
   $('rule'+i).options[0].text=u.c<0?'不限':'已有';
   $('rule'+i).title={owned:u.c<0?'自由分配':'保留已有投入，可加抽或不上场',must:'必须上场，允许加抽',fixed:'按当前命座和专武精炼上场',bench:'已有投入不能增加或退回，可以不上场。未持有则不抽取',out:'不参与配队，已有投入仍计金'}[u.rule];
 });
}
function unmatched(){
 const {error,lower,higher}=result,g=state.budget;
 const easy=!error&&g<2 && !state.only5&&(state.lead===-1||(g===1&&state.lead===0))&&
    state.units.every((u,i)=>i===0?u.rule!=='out'&&u.c<g&&(u.rule!=='bench'||u.c===g-1):u.c===-1&&u.rule!=='fixed'&&u.rule!=='must');
 const ids=g?[0,8,6,5]:[9,10,8,6];
 const message=easy?(g?'米提亚 0 命搭配三位四星，暂无同口径秒伤。':'使用四星普通超导过渡，暂无同口径秒伤。'):(error||'当前收录的阵容无法在这些条件下正好用完预算。可调整金数，或检查角色上场限制。');
 const need=Solver.limits(state,result.spent);
 const poolReason=g>=2&&!error&&!easy&&(need.weapon||need.character)?
    '没有能按指定卡池正好花完预算的方案。请检查角色锁定和精炼上限，或点击「清除限制」。':'';
 const picks=[lower,higher].filter(k=>k!==undefined);
 const silver=state.units[1].rule==='fixed'&&state.units[1].r>0;
 return `${glow()}<div class="empty"><h2>${easy?g+' 金过渡建议':error?'请检查配置':'暂无匹配方案'}</h2>
 <p>${poolReason||message}</p>${easy?`<div class="starter">${ids.map(i=>`<div>${icon(i)}<b>${names[i]}</b></div>`).join('')}</div>`:''}
 ${!error&&silver?'<p>原表只有冰神站场时使用银昼，后台武器未收录银昼。</p>':''}
 ${picks.length?`<div class="near"><span>相同条件下有记录的预算</span>${picks.map(k=>`<button data-budget="${k}">${k} 金 →</button>`).join('')}</div>`:''}</div>`;
}
function deltas(r,top){
 const parts=[];
 if(r.lead!==top.lead)parts.push(names[r.lead]+'站场');
 const lost=top.members.filter(m=>!(r.mask&(1<<m.id))),gain=r.members.filter(m=>!(top.mask&(1<<m.id)));
 if(lost.length)parts.push(lost.map(m=>names[m.id]).join('、')+'换成'+gain.map(m=>names[m.id]).join('、'));
 for(const m of r.members) {
   const prev=top.members.find(x=>x.id===m.id);
   if(!prev) continue;
   if(m.c!==prev.c||m.r!==prev.r)parts.push(names[m.id]+' '+conf(prev)+' → '+conf(m));
   else if(m.weapon!==prev.weapon)parts.push(names[m.id]+'换用'+m.weapon);
 }
 return parts.join('，')||'阵容相同，查看配装差异';
}
function alternatives(){
 const all=result.results;
 const split=state.distinct&&state.byLead;
 $('byLead').disabled=!state.distinct;
 $('byLead').checked=split;
 const grouped=split?result.differentByLead:result.different;
 activeRows=state.distinct?grouped:all;
 const label=document.querySelector('#recalc > span');
 if(label&&/^全档(精算|快算|校对) · /.test(label.textContent)){
   label.textContent=label.textContent.replace(/[\d,]+ 支队伍/,grouped.length+' 支队伍');
 }
 const n=activeRows.length,top=all[0];
 $('compare').hidden=!top; if(!top)return;
 $('count').textContent=(n-1)+' 套'+(!state.distinct&&result.examined>n?'（仅列前 '+n+'）':'');
 const start=1+page*pageSize, pages=Math.ceil((n-1)/pageSize);
 $('ranked').innerHTML=n===1?`<p class="hint">${state.distinct&&all.length>1?'没有其他匹配阵容，关闭筛选可看同队不同配置。':'当前条件仅有一套匹配记录。'}</p>`:
 activeRows.slice(start,start+pageSize).map((r,i)=>{
   const drop=(1-r.dps/top.dps)*100;
   return `<details class="altrow">
   <summary aria-label="第 ${i+start+1} 名，${r.members.map(nice).join('，')}，查看差异">
     <span class="rank">${String(i+start+1).padStart(2,'0')}</span>
     <div class="minis">${r.members.map(m=>`<div class="mini${split&&m.id===r.lead?' lead-mini':''}">${icon(m.id)}<div><b>${shortName(m)}</b><span>${split&&m.id===r.lead?'主C ':''}${conf(m)}</span></div></div>`).join('')}</div>
     <div class="score"><b>${r.method==='fast'?'≈':''}${fmt(r.dps)} <small>万/秒</small></b><span>${drop===0?'并列':drop<.01?'低于 0.01%':'−'+drop.toFixed(2)+'%'}</span></div>
     <span class="chev">⌄</span>
   </summary><div class="diff">与首选相比，${deltas(r,top)}。${r.method==='exact'?'本队武器已经逐组精算。':r.method==='checked'?'已按本组武器复算，不代表武器已穷举。':'当前为快算估值。'}${r.axis?'木偶采用'+axis(r)+'。':''}</div>
   ${details(r,state,true)}</details>`;
 }).join('');
 $('pages').innerHTML=pages>1?`<button data-page="${page-1}" ${!page?'disabled':''}>上一页</button>
  <label>第 <input id="jump" aria-label="备选页码" type="number" min="1" max="${pages}" value="${page+1}"> / ${pages} 页</label>
 <button data-page="${page+1}" ${page+1===pages?'disabled':''}>下一页</button>`:'';
 if($('jump')) {
   $('jump').onchange=e=>toPage(Math.min(pages,Math.max(1,Math.floor(+e.target.value||1)))-1);
   $('jump').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 }
}
function toPage(index){
 page=index;alternatives();
 if($('compare').getBoundingClientRect().top<0)$('compare').scrollIntoView({block:'start'});
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');
 if(!btn)return;
 if(btn.dataset.budget!==undefined)setBudget(+btn.dataset.budget);
 if(btn.dataset.page!==undefined)toPage(+btn.dataset.page);
});
let halt=null;
let lastKey='';
function display(preserve=false){
 page=0;inputs(preserve);
 const rows=result.results,top=rows[0],g=state.budget;
 $('quick').textContent=top?(top.method==='fast'?'≈':'')+fmt(top.dps)+' 万/秒 ↓':(result.error?'检查条件 ↓':g<2?'过渡建议 ↓':'查看提示 ↓');
 const expanded=$('best').querySelector('details')?.open;
 const change=top?changes(top,state):null;
 const next=top&&g-result.spent===1?change.added.map(p=>p.replace(/\s\+1$/,'')).join('、'):'';
 $('best').innerHTML=top?resultTitle(top,g,result.examined||rows.length)+lineup(top)+
   (next?`<div class="upgrade">第 ${g} 金建议　<b>${next}</b></div>`:'')+
   (top.gold<g?`<div class="sunk">上场配置 ${top.gold} 金，另有 ${g-top.gold} 金已投入未使用${change.stored.length===1?'（'+change.stored[0].replace(/ \d+ 金$/,'')+'）':''}</div>`:'')+
   details(top,state,expanded):unmatched();
 $('announce').textContent=top?`${g} 金，${top.members.map(nice).join('，')}，全队秒伤 ${fmt(top.dps)} 万`:(result.error||'缺少同金数记录');
 alternatives();
}
const gearEditor=(()=>{
 const roles=['0','0s','1','1s','2','3','4','5','6','7','11'];
 const title=k=>names[parseInt(k)]+(k.endsWith('s')?'（后台）':k==='0'||k==='1'?'（站场）':'');
 const dialog=$('gearDialog'),list=$('gearList');
 let draft,role='0',inventory=false;
 const item=(s,id)=>s.inventory[id]||{count:1,ref:GEAR.items[id][2]};
 const enabled=(s,k)=>s.allowed[k]||GEAR.pools[k];
 const excluded=id=>state.excludeFiveWeapons&&GEAR.items[id][1]===5;
 function update(){
   const active=enabled(state,'11').filter(id=>!excluded(id)&&item(state,id).count);
   const text=!active.length?'无可用武器':active.length===1?GEAR.items[active[0]][0]+' 精'+item(state,active[0]).ref:'自动择优';
   $('yaeGear').textContent='武器　'+text;
   $('yaeGear').title='八重神子武器 · '+text;
   $('openGear').textContent=Object.keys(state.inventory).length||Object.keys(state.allowed).length?'下位武器 · 已改':'下位武器设置';
 }
 function setAllowed(ids){
   if(ids.length===GEAR.pools[role].length)delete draft.allowed[role];
   else draft.allowed[role]=ids;
 }
 function draw(){
   const search=$('weaponSearch').value.trim().toLowerCase();
   $('byWeapon').setAttribute('aria-pressed',String(inventory));$('byRole').setAttribute('aria-pressed',String(!inventory));
   $('owner').hidden=inventory;$('weaponSearch').hidden=!inventory;$('allowAll').hidden=inventory;
   $('owner').value=role;
   const pool=inventory?Object.keys(GEAR.items).map(Number):GEAR.pools[role];
   const visible=pool.filter(w=>!excluded(w)&&(!inventory||GEAR.items[w][0].toLowerCase().includes(search)));
   const selected=enabled(draft,role);
   $('gearScope').textContent=(inventory?'数量设为 0 即不使用。同名武器共用精炼等级。':'勾选多把自动择优，点「仅用」指定一把。数量和精炼全队共用。')+(state.excludeFiveWeapons?'已隐藏五星下位武器。':'');
   list.innerHTML=`<div class="gearTable ${inventory?'stockMode':''}"><div class="gearHeader"><span>${inventory?'武器':'候选武器'}</span><span>持有</span><span>精炼</span>${inventory?'':'<span></span>'}</div>`+
    visible.map(w=>{
     const [name,star]=GEAR.items[w],{count}=item(draft,w);
     const check=inventory?'':`<input type="checkbox" data-action="allow" aria-label="允许${name}" ${selected.includes(w)&&count?'checked':''} ${count?'':'disabled'}>`;
     const rank=Array.from({length:5},(_,i)=>[i+1,'精 '+(i+1)]);
     const qty=Array.from({length:5},(_,i)=>[i,i+' 把']);
     return `<div class="gearItem ${count?'':'emptyStock'}" data-w="${w}">
       <label>${check}<span class="weapon-tag star${star}">${name}</span></label>
       <select aria-label="${name}持有数量" data-action="count">${options(qty)}</select>
       <select aria-label="${name}精炼" data-action="ref" ${count?'':'disabled'}>${options(rank)}</select>
       ${inventory?'':`<button data-action="single" aria-label="仅用${name}" ${count?'':'disabled'}>仅用</button>`}</div>`;
    }).join('')+'</div>';
   for(const el of list.querySelectorAll('[data-w]')){
     const value=item(draft,el.dataset.w);
     for(const action of ['count','ref'])el.querySelector('[data-action="'+action+'"]').value=value[action];
   }
   if(!visible.length)list.innerHTML='<p>没有匹配的武器</p>';
   else if(!inventory&&!visible.some(w=>item(draft,w).count&&selected.includes(w)))
    list.insertAdjacentHTML('beforeend','<p class="warn">此位置没有可用的下位武器，未带专武的配置将被排除。</p>');
 }
 function mode(value){
   inventory=value;$('weaponSearch').value='';draw();list.parentElement.scrollTop=0;
 }
 list.onchange=e=>{
    const el=e.target,action=el.dataset.action,w=Number(el.closest('[data-w]').dataset.w);
    if(action==='allow'){
      const set=new Set(enabled(draft,role));
      if(el.checked)set.add(w);else set.delete(w);setAllowed([...set]);
    }else{
      const obj={...item(draft,w),[action]:+el.value};
      if(obj.count===1&&obj.ref===GEAR.items[w][2])delete draft.inventory[w];else draft.inventory[w]=obj;
    }
    draw();
    list.querySelector(`[data-w="${w}"] [data-action="${action}"]`)?.focus({preventScroll:true});
 };
 list.onclick=e=>{
   const btn=e.target.closest('button[data-action="single"]');if(!btn)return;
   setAllowed([+btn.closest('[data-w]').dataset.w]);draw();
 };
 $('owner').innerHTML=options(roles.map(k=>[k,title(k)]));
 $('owner').onchange=e=>{role=e.target.value;draw();list.parentElement.scrollTop=0};
 $('allowAll').onclick=()=>{delete draft.allowed[role];draw()};
 $('byRole').onclick=()=>mode(false);
 $('byWeapon').onclick=()=>mode(true);
 $('weaponSearch').oninput=draw;
 $('gearDefault').onclick=()=>{draft={inventory:{},allowed:{}};draw()};
 $('gearClose').onclick=$('gearCancel').onclick=()=>dialog.close();
 $('gearApply').onclick=()=>{Object.assign(state,draft);dialog.close();render()};
 function open(k){
   role=k;draft=structuredClone({inventory:state.inventory,allowed:state.allowed});
   mode(false);dialog.showModal();
 }
 $('openGear').onclick=()=>open(String(state.lead<0?0:state.lead));
 $('yaeGear').onclick=()=>open('11');
 return {update};
})();
const meter=$('recalc');
function status(text,actions=[]){
 meter.hidden=false;meter.replaceChildren();
 const detail=document.createElement('span');detail.textContent=text;meter.append(detail);
 for(const [label,fn] of actions){
  const btn=document.createElement('button');btn.className='text clear';btn.textContent=label;btn.onclick=fn;meter.append(btn);
 }
}
let current=null,stopDialog=null,pendingCheck=null;
function stopCheck(){
 if(stopDialog)stopDialog();stopDialog=null;
}
$('checkDialog').onclose=()=>{
 stopCheck();
 const update=pendingCheck;
 pendingCheck=null;
 if(update&&current===update){lastKey='';render()}
};
function verify(row){
 if(!Supplement.available||!row?.plan)return;
 const dialog=$('checkDialog'),body=$('checkContent');
 const n=equip.combinations(row.plan,state.excludeFiveWeapons).ids.length;
 const header=`<p>${row.members.map(nice).join('、')}</p>`;
 body.innerHTML=header+`<p>逐组比较替代武器，角色配置和专武不变。</p><progress max="${n}" value="0"></progress><p id="progress" role="status">启动中…</p>`;
 dialog.showModal();
 let best,sameDps;
 const jobs=Supplement.enumerate(equip,[row.plan],state.excludeFiveWeapons,winner=>{best=winner},(ids,dps,flow)=>{
   if(ids.every((w,i)=>w===row.gear[i])){
     sameDps=dps;accuracy.remember(equip.resultKey(row.plan,ids),dps,flow);
   }
 });
 stopDialog=Supplement.start(jobs,{
  onProgress:k=>{body.querySelector('progress').value=k;$('progress').textContent=`已算 ${k} / ${n} 组，关闭窗口可停止。`},
  onComplete:()=>{
   stopDialog=null;
   equip.rememberWinner(best,state.excludeFiveWeapons);
   accuracy.flush();
   pendingCheck=current;
   const was=row.estimate??row.dps;
   const percent=(num,den)=>((num/den-1)*100).toFixed(2)+'%';
   body.innerHTML=header+`<div class="confirmDps">本队最高 <b>${fmt(best.dps)} 万 / 秒</b></div>
   <p>已比较 ${countFmt(n)} 组武器${best.axis?'，采用'+axis(best):''}。关闭后将按精算结果重新排名。</p>
   <div class="audit-readout"><span>原配装估值</span><b>${fmt(was)} 万/秒</b><span>同武器复算</span><b>${fmt(sameDps)} 万/秒</b><span>原估值相对复算</span><b>${percent(was,sameDps)}</b><span>改用最佳武器的提升</span><b>${percent(best.dps,sameDps)}</b></div>`+
   best.members.map(m=>`<div class="gear-result">${icon(m.id)}<b>${nice(m)}</b><span>${m.weapon}</span></div>`).join('');
  },
  onError:()=>{stopDialog=null;body.textContent='精算未完成，原来的快算结果未改动。'}
 });
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-verify]');if(!el)return;
 if(halt){$('announce').textContent='当前计算还在进行中，完成后可精算单队。';return}
 const row=[...result.results,...result.differentByLead].find(r=>r.plan?.join('/')===el.dataset.verify);
 verify(row);
});
function auditBudget(task){
 const {q,base,no5}=task;
 const total=result.needAudit,old=result;
 const collector=Ranking.collect(base,state,q.count);
 const jobs=Supplement.checkAll(equip,task,collector.add);
 status('正在逐一校对推荐配装…',[['停止',()=>{
    halt?.();halt=null;accuracy.flush();lastKey='';render();
 }]]);
 const progress=meter.querySelector('span');
 let last=0;
 halt=Supplement.start(jobs,{
   onProgress:n=>{if(performance.now()-last>300||n===total){
     progress.textContent='正在按原武器复算 '+countFmt(n)+' / '+countFmt(total)+' 套';last=performance.now();
   }},
   onComplete:()=>{
     halt=null;
     const done=collector.finish();
     for(const row of [...done.results.slice(0,100),...done.differentByLead]){
       if(row.method==='checked')accuracy.remember(equip.resultKey(row.plan,row.gear),row.dps,row.axis);
     }
     accuracy.flush();
     done.results[0]={...done.results[0],rankedChecked:true};
     complete(task,done,false,true);
   },
   onError:()=>{halt=null;status('校对中断，未完成的配装仍为估值。',[['重新排名',()=>{lastKey='';render()}]])}
 });
}
function whole(task){
 const {base,q,no5}=task;
 const total=result.combos;
 const old=result;
 const collector=Ranking.collect(base,state,q.count);
 const jobs=Supplement.enumerate(equip,q.plans(),no5,(winner,n)=>{
   collector.add(winner,n);equip.rememberWinner(winner,no5);
 });
 let count=0;
 const progressText=()=>`全档精算　${countFmt(count)} / ${countFmt(total)} 组武器`;
 status(progressText(),[['停止',()=>{
   halt?.();halt=null;complete(task,old);
 }]]);
 let lastPaint=0;
 const progress=meter.querySelector('span');
 halt=Supplement.start(jobs,{
   onProgress:n=>{
     count=n;
     if(performance.now()-lastPaint>=500||n===total){
       progress.textContent=progressText();lastPaint=performance.now();
     }
   },
   onComplete:()=>{
     halt=null;const done=collector.finish();
     for(const row of [...done.results.slice(0,100),...done.differentByLead])equip.rememberWinner(row,no5);
     accuracy.flush();
     done.results[0]={...done.results[0],rankedExact:true};complete(task,done,true)
   },
   onError:()=>{halt=null;status('精算中断，快算结果已保留。',[['重试',()=>whole(task)]])}
 });
}
function complete(task,done,exact=false,audited=false){
 result=done;display(document.activeElement===$('gold'));
 const n=countFmt(result.combos);
 const text=`${exact?'全档精算':audited?'全档校对':'全档快算'} · ${countFmt(result.examined)} 套配置，${(state.distinct&&state.byLead?result.differentByLead:result.different).length} 支队伍，${n} 组武器`;
 const actions=[];
 if(!exact&&Supplement.available){
  if(result.results[0].method!=='exact')actions.push(['精算首选',()=>verify(result.results[0])]);
  if(result.needAudit)actions.push(['校对本档',()=>{
    const go=()=>auditBudget(task);
    if(result.needAudit>800)status(`将校对 ${countFmt(result.needAudit)} 套推荐配装，每套只算当前选中的武器。耗时较长，可随时停止。`,[['开始校对',go],['返回',()=>complete(task,result)]]);
    else go();
  }]);
  actions.push(['全档精算',()=>{
    if(result.combos>1500){
     status(`将逐一模拟 ${n} 组武器，可能耗时很长。可先锁定配置或只精算一队。`,[['开始精算',()=>whole(task)],['返回',()=>complete(task,result)]]);
    }else whole(task);
  }]);
 }
 status(text+(result.needAudit?'；待校对 '+countFmt(result.needAudit)+' 套配置':''),actions);
}
function render(preserve=false){
 const fingerprint=JSON.stringify({...state,distinct:false,byLead:false});
 if(fingerprint===lastKey&&result){inputs(preserve);return}
 if(halt)halt();halt=null;
 if($('checkDialog').open){stopCheck();$('checkDialog').close()}
 lastKey=fingerprint;
 const task=Ranking.prepare(CATALOG,equip,data,state);
 current=task;
 const {base,q}=task;
 result=base;save();meter.hidden=true;
 if(base.error||!q.count){
   result={...base,results:[],different:[],differentByLead:[]};display(preserve);return;
 }
 const run=Ranking.sweep(task,equip,state),large=q.count>6000;
 if(!large){
   run.step(q.count);complete(task,run.finish());return;
 }
 const first=task.seed();
 result=solve(first,state);
 display(preserve);
 if(!first.length){
   $('best').innerHTML=glow()+'<div class="empty"><h2>正在比较配装</h2><p>先核对角色和预算，再选全队秒伤最高的武器组合。</p></div>';
 }
 let timer,n=0;
 const show=()=>status(`正在快算 ${countFmt(n)} / ${countFmt(q.count)} 套，当前为初筛结果`);
 function tick(){
   if(current!==task)return;
   const start=performance.now();
   do {n=run.step(400)}while(n<q.count&&performance.now()-start<24);
   if(n>=q.count){halt=null;complete(task,run.finish());return}
   show();timer=setTimeout(tick,2);
 }
 show();timer=setTimeout(tick,70);
 halt=()=>{clearTimeout(timer)};
}
render();
