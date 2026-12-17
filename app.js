const data=Solver.decode(DATA);
const key='stellar-73-account-v1';
const demo=/^#demo=(\d{1,2})$/.exec(location.hash);
const preview=Boolean(demo&&+demo[1]<=35);
let state=initial(preview?+demo[1]:14), page=0, result, activeRows=[];
let backup=null;
try {const saved=JSON.parse(localStorage.getItem(key));if(!preview&&Solver.valid(saved))state=saved;}catch{}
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
$('lead').onchange=e=>{state.lead=+e.target.value;render()};
$('only').onchange=e=>{state.only5=e.target.checked;render()};
$('distinct').onchange=e=>{state.distinct=e.target.checked;page=0;alternatives();save()};
function fresh(all) {
 backup=structuredClone(state);
 state=initial(all?14:state.budget);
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
 $('used').textContent=used+' 金';$('left').textContent=(n>=used?n-used:'超出 '+(used-n))+' 金';
 $('left').classList.toggle('bad',used>n);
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
 const message=easy?(g?'米提亚 0 命搭配三位四星，暂无同口径秒伤。':'使用四星普通超导过渡，暂无同口径秒伤。'):(error||'当前条件没有同金数记录。可以调整预算，或将「锁定上场」改成「必上」允许加抽。');
 const picks=[lower,higher].filter(k=>k!==undefined);
 const silver=state.units[1].rule==='fixed'&&state.units[1].r>0;
 return `${glow()}<div class="empty"><h2>${easy?g+' 金过渡建议':error?'请检查配置':'暂无匹配方案'}</h2>
 <p>${message}</p>${easy?`<div class="starter">${ids.map(i=>`<div>${icon(i)}<b>${names[i]}</b></div>`).join('')}</div>`:''}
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
 $('count').textContent=(n-1)+' 套';
 const start=1+page*pageSize, pages=Math.ceil((n-1)/pageSize);
 $('ranked').innerHTML=n===1?`<p class="hint">${state.distinct&&all.length>1?'没有其他四人阵容，关闭筛选可看同队不同配置。':'当前条件仅有一套匹配记录。'}</p>`:
 activeRows.slice(start,start+pageSize).map((r,i)=>{
   const drop=(1-r.dps/top.dps)*100;
   return `<details class="altrow">
   <summary aria-label="第 ${i+start+1} 名，${r.members.map(nice).join('，')}，查看差异">
     <span class="rank">${String(i+start+1).padStart(2,'0')}</span>
     <div class="minis">${r.members.map(m=>`<div class="mini">${icon(m.id)}<div><b>${names[m.id]}</b><span>${conf(m)}</span></div></div>`).join('')}</div>
     <div class="score"><b>${r.estimated?'≈':''}${fmt(r.dps)} <small>万/秒</small></b><span>${drop===0?'并列':drop<.01?'低于 0.01%':'−'+drop.toFixed(2)+'%'}</span></div>
     <span class="chev">⌄</span>
   </summary><div class="diff">与首选相比，${deltas(r,top)}。${r.estimated?'秒伤按换装前后的比例估算。':''}${r.axis?'木偶采用'+axis(r)+'。':''}</div>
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
function render(preserve=false) {
 page=0;
 result=solve(data,state);inputs(preserve);
 const rows=result.results,top=rows[0],g=state.budget;
 $('quick').textContent=top?(top.estimated?'≈':'')+fmt(top.dps)+' 万/秒 ↓':(result.error?'检查条件 ↓':g<2?'过渡建议 ↓':'查看提示 ↓');
 const expanded=$('best').querySelector('details')?.open;
 $('best').innerHTML=top?resultTitle(top,g,rows.length)+lineup(top)+
   (top.gold<g?`<div class="sunk">上场配置 ${top.gold} 金，另有 ${g-top.gold} 金已投入未使用</div>`:'')+
   details(top,state,expanded):unmatched();
 $('announce').textContent=top?`${g} 金，${top.members.map(nice).join('，')}，全队秒伤 ${fmt(top.dps)} 万`:(result.error||'缺少同金数记录');
 alternatives();save();
}
render();