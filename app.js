const data=Solver.decode(DATA);
const equip=Equipment.create(CATALOG,GEAR,MEASURED,PRECALC,CHECKED);
const countFmt=n=>n.toLocaleString('zh-CN');
const key='stellar-73-account-v1';
const demo=/^#demo=(\d{1,2})$/.exec(location.hash);
const preview=Boolean(demo&&+demo[1]<=35);
let state=initial(preview?+demo[1]:14), page=0, result, activeRows=[];
let backup=null;
try {const saved=JSON.parse(localStorage.getItem(key));if(!preview&&saved){const migrated={...initial(),...saved,yae:1,requireYae:false};if(Solver.valid(migrated))state=migrated;}}catch{}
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
const poolOptions=options([['all','不限'],['character','角色池'],['weapon','武器池']]);
function slotControls(used,n){
 const list=$('slots'),limit=Solver.limits(state,used);
 const key=used+'-'+n;
 if(list.dataset.bounds!==key){
   list.dataset.bounds=key;
   list.innerHTML=Array.from({length:Math.max(0,n-used)},(_,i)=>{
     const g=used+i+1;
     return `<label class="gold-slot"><span>第${g}金</span><select id="slot-${g}" aria-label="第${g}金卡池" data-gold="${g}">${poolOptions}</select></label>`;
   }).join('');
 }
 for(const el of list.querySelectorAll('select')){
   el.value=Solver.poolAt(state,+el.dataset.gold);
   el.parentElement.dataset.mode=el.value;
 }
 list.hidden=n<=used;
 const tip=$('pool-hint');
 tip.hidden=n<used;
 if(n===used)tip.textContent='预算已全部计入。增加总金数后，可逐金指定卡池。';
 else if(n>used)tip.textContent='新增 '+(n-used)+' 金　'+
   [['character','角色池'],['weapon','武器池'],['all','不限']].filter(([p])=>limit[p]).map(([p,name])=>name+' '+limit[p]+' 金').join('，');
 for(const b of $('pool').querySelectorAll('[data-pool]')){
   b.setAttribute('aria-pressed',String(n>used?limit[b.dataset.pool]===n-used:b.dataset.pool===state.pool));
 }
}
$('slots').onchange=e=>{
 const el=e.target,g=+el.dataset.gold;
 if(!Number.isInteger(g)||g<=result.spent||g>state.budget)return;
 if(el.value===state.pool)delete state.pools[g];else state.pools[g]=el.value;
 render();
};
$('pool').onclick=e=>{
 const button=e.target.closest('button[data-pool]');
 if(!button)return;
 state.pool=button.dataset.pool;
 state.pools={};
 $('mass').open=false;
 $('mass').querySelector('summary').focus();
 render();
};
document.addEventListener('click',e=>{if(!e.target.closest('#mass'))$('mass').open=false;});
$('mass').addEventListener('keydown',e=>{if(e.key==='Escape'){$('mass').open=false;$('mass').querySelector('summary').focus()}});
$('lead').onchange=e=>{state.lead=+e.target.value;render()};
$('yaeName').innerHTML=icon(Solver.yaeId)+'<b>八重神子</b><span>1 命</span><span>0 金</span>';
function chooseYae(enabled){
 if(state.excludeFiveRoles===!enabled)return;
 state.excludeFiveRoles=!enabled;render();
}
$('yaeOn').onclick=()=>chooseYae(true);
$('yaeOff').onclick=()=>chooseYae(false);
$('noWeapon').onchange=e=>{state.excludeFiveWeapons=e.target.checked;render()};
$('only').onchange=e=>{state.only5=e.target.checked;render()};
$('distinct').onchange=e=>{state.distinct=e.target.checked;page=0;alternatives();save()};
function fresh(all) {
 backup=structuredClone(state);
 state=all?initial():{...initial(state.budget),yae:state.yae,excludeFiveRoles:state.excludeFiveRoles,excludeFiveWeapons:state.excludeFiveWeapons,pool:state.pool,pools:{...state.pools}};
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
 slotControls(used,n);
 $('used').textContent=used+' 金';$('left').textContent=(n>=used?n-used:'超出 '+(used-n))+' 金';
 $('left').classList.toggle('bad',used>n);
 $('noWeapon').checked=state.excludeFiveWeapons;
 $('yaeOn').setAttribute('aria-pressed',String(!state.excludeFiveRoles));
 $('yaeOff').setAttribute('aria-pressed',String(state.excludeFiveRoles));
 $('yaeCard').classList.toggle('inactive',state.excludeFiveRoles);
 $('mass').querySelector('summary').firstChild.nodeValue=n<=used?'默认选池 ':'批量选池 ';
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
    '没有能按指定卡池正好花完预算的方案。请检查角色锁定和精炼上限，或把部分金改为「不限」。':'';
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
 activeRows=state.distinct?result.different:all;
 const n=activeRows.length,top=all[0];
 $('compare').hidden=!top; if(!top)return;
 $('count').textContent=(n-1)+' 套'+(!state.distinct&&result.examined>n?'（仅列前 '+n+'）':'');
 const start=1+page*pageSize, pages=Math.ceil((n-1)/pageSize);
 $('ranked').innerHTML=n===1?`<p class="hint">${state.distinct&&all.length>1?'没有其他四人阵容，关闭筛选可看同队不同配置。':'当前条件仅有一套匹配记录。'}</p>`:
 activeRows.slice(start,start+pageSize).map((r,i)=>{
   const drop=(1-r.dps/top.dps)*100;
   return `<details class="altrow">
   <summary aria-label="第 ${i+start+1} 名，${r.members.map(nice).join('，')}，查看差异">
     <span class="rank">${String(i+start+1).padStart(2,'0')}</span>
     <div class="minis">${r.members.map(m=>`<div class="mini">${icon(m.id)}<div><b>${shortName(m)}</b><span>${conf(m)}</span></div></div>`).join('')}</div>
     <div class="score"><b>${r.estimated?'≈':''}${fmt(r.dps)} <small>万/秒</small></b><span>${drop===0?'并列':drop<.01?'低于 0.01%':'−'+drop.toFixed(2)+'%'}</span></div>
     <span class="chev">⌄</span>
   </summary><div class="diff">与首选相比，${deltas(r,top)}。${r.method==='exact'?'本队武器已经逐组精算。':'快算已按全队伤害筛选下位武器。'}${r.axis?'木偶采用'+axis(r)+'。':''}</div>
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
 $('quick').textContent=top?(top.estimated?'≈':'')+fmt(top.dps)+' 万/秒 ↓':(result.error?'检查条件 ↓':g<2?'过渡建议 ↓':'查看提示 ↓');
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
function showWeapons(){
 const main=['米提亚 · 站场','冰神 · 站场','奥黛塔','达妮卡','木偶','瓦列里','砂糖','阿罗夏'];
 $('gearScope').textContent='按站场与后台分开选择。下位武器按已有、每队每种一把计算。'+(state.excludeFiveWeapons?'已排除五星下位武器。':'旧五星按精 1 参与。');
 $('gearList').innerHTML=['0','0s','1','1s','2','3','4','5','6','7','11'].map(k=>{
   const id=parseInt(k);
   if(id===11&&state.excludeFiveRoles)return '';
   const title=k.endsWith('s')?names[id]+' · 后台':main[id]||names[id];
   const list=equip.pools[k].filter(w=>!state.excludeFiveWeapons||equip.items[w][1]<5);
   return `<div class="catalog-line"><b>${title}</b><div>${list.map(w=>{
      const [name,star,r]=equip.items[w];
      return `<span class="weapon-tag star${star}">${name} 精${r}</span>`
   }).join('')}</div></div>`;
 }).join('');
 $('gearDialog').showModal();
}
$('openGear').onclick=showWeapons;
const meter=$('recalc');
function status(text,actions=[]){
 meter.hidden=false;meter.replaceChildren();
 const detail=document.createElement('span');detail.textContent=text;meter.append(detail);
 for(const [label,fn] of actions){
  const btn=document.createElement('button');btn.className='text clear';btn.textContent=label;btn.onclick=fn;meter.append(btn);
 }
}
let current=null,stopDialog=null;
function stopCheck(){
 if(stopDialog)stopDialog();stopDialog=null;
}
$('checkDialog').onclose=stopCheck;
function verify(row){
 if(!Supplement.available||!row?.plan)return;
 const dialog=$('checkDialog'),body=$('checkContent');
 const n=equip.combinations(row.plan,state.excludeFiveWeapons).ids.length;
 const header=`<p>${row.members.map(nice).join('、')}</p>`;
 body.innerHTML=header+`<p>逐组比较替代武器，角色配置和专武不变。</p><progress max="${n}" value="0"></progress><p id="progress" role="status">启动中…</p>`;
 dialog.showModal();
 let best;
 const jobs=Supplement.enumerate(equip,[row.plan],state.excludeFiveWeapons,winner=>{best=winner});
 stopDialog=Supplement.start(jobs,{
  onProgress:k=>{body.querySelector('progress').value=k;$('progress').textContent=`已算 ${k} / ${n} 组，关闭窗口可停止。`},
  onComplete:()=>{
   stopDialog=null;
   body.innerHTML=header+`<div class="confirmDps">本队最高 <b>${fmt(best.dps)} 万 / 秒</b></div>
   <p>已比较 ${countFmt(n)} 组武器${best.axis?'，采用'+axis(best):''}。此结果只比较本队，未改动其他配置的快算排名。</p>`+
   best.members.map(m=>`<div class="gear-result">${icon(m.id)}<b>${nice(m)}</b><span>${m.weapon}</span></div>`).join('');
  },
  onError:()=>{stopDialog=null;body.textContent='精算未完成，原来的快算结果未改动。'}
 });
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-verify]');if(!el)return;
 const row=[...result.results,...result.different].find(r=>r.plan?.join('/')===el.dataset.verify);
 verify(row);
});
function whole(task){
 const {base,q,no5}=task;
 const total=result.combos;
 const old=result;
 const collector=Ranking.collect(base,state,q.count);
 const jobs=Supplement.enumerate(equip,q.plans(),no5,collector.add);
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
   onComplete:()=>{halt=null;const done=collector.finish();done.results[0].rankedExact=true;complete(task,done,true)},
   onError:()=>{halt=null;status('精算中断，快算结果已保留。',[['重试',()=>whole(task)]])}
 });
}
function complete(task,done,exact=false){
 result=done;display(document.activeElement===$('gold'));
 const n=countFmt(result.combos);
 const text=`${exact?'全档精算':'全档快算'} · ${countFmt(result.examined)} 套配置，${result.different.length} 支队伍，${n} 组武器`;
 const actions=[];
 if(!exact&&Supplement.available){
  if(result.results[0].method!=='exact')actions.push(['精算首选',()=>verify(result.results[0])]);
  actions.push(['全档精算',()=>{
    if(result.combos>1500){
     status(`将逐一模拟 ${n} 组武器，可能耗时很长。可先锁定配置或只精算一队。`,[['开始精算',()=>whole(task)],['返回',()=>complete(task,result)]]);
    }else whole(task);
  }]);
 }
 status(text,actions);
}
function render(preserve=false){
 const fingerprint=JSON.stringify({...state,distinct:false});
 if(fingerprint===lastKey&&result){inputs(preserve);return}
 if(halt)halt();halt=null;
 if($('checkDialog').open){stopCheck();$('checkDialog').close()}
 lastKey=fingerprint;
 const task=Ranking.prepare(CATALOG,equip,data,state);
 current=task;
 const {base,q}=task;
 result=base;save();meter.hidden=true;
 if(base.error||!q.count){
   result={...base,results:[],different:[]};display(preserve);return;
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
