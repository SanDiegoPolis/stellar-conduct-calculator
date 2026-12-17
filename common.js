const $=id=>document.getElementById(id);
const {names,five,initial,cost,solve,changes}=Solver;
const icon=(id,cl='')=>`<img class="avatar u${id} ${cl}" src="${images[id]}" alt="" draggable="false">`;
const fmt=n=>(n/1e4).toFixed(2);
const conf=m=>m.id===Solver.yaeId?m.c+'命':m.id<5?m.c+'+'+m.r:'满命';
const shortName=m=>m.id===Solver.yaeId?'神子':names[m.id];
const nice=m=>names[m.id]+' '+conf(m);
const unitCost=m=>m.id<5?cost(m):0;
const axis=r=>r.axis==='L'?'长轴':r.axis==='S'?'短轴':'';
const titleIcon='<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M11.5 1C13 8.5 15 10 22 11.5 15 13 13 15 11.5 22 10 15 8 13 1 11.5 8 10 10 8 11.5 1ZM20 1l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/></svg>';
function glow(){
 return `<svg aria-hidden="true" viewBox="0 0 460 250" class="orbit"><g fill="none" stroke="#c2baff" stroke-width="0.8" opacity=".34">
 <ellipse cx="315" cy="124" rx="164" ry="79" transform="rotate(-23 315 124)"/>
 <ellipse cx="315" cy="124" rx="192" ry="92" transform="rotate(-23 315 124)"/>
 <circle cx="315" cy="124" r="109"/><path d="M380 0L271 114 461 56 310 16 440 181"/></g>
 <g fill="#efeaff"><path d="M313 8q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9M200 50q2 10 10 11-8 1-10 10-1-9-9-10 8-1 9-11M401 63q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11"/><circle cx="144" cy="85" r="1.7"/><circle cx="255" cy="37" r="1.2"/><circle cx="379" cy="21" r="2"/><circle cx="118" cy="51" r="1.4"/><circle cx="302" cy="73" r="2"/></g></svg>`;
}
function lineup(row){
 return `<div class="cards">${row.members.map((m,i)=>`<div class="card u${m.id}">
 <div class="pic">${icon(m.id,'large')}${i===0?'<span class="leadtag">主 C</span>':''}</div>
 <div class="info"><b>${shortName(m)}</b> <strong>${conf(m)}</strong></div>
 <div class="gear" title="${m.weapon}">${m.weapon.replace(/ 精(\d+)$/, '<span class="refine"> 精$1</span>')}</div></div>`).join('')}</div>`;
}
function details(row,state,open=false) {
 const {added,stored}=changes(row,state);
 const used=row.members.reduce((n,m)=>n+(m.id<5?Math.max(0,m.r-state.units[m.id].r):0),0);
 const remaining=state.budget-state.units.reduce((n,u)=>n+cost(u),0);
 return `<details class="detail" ${open?'open':''}><summary>配装与补抽明细<span class="chev">⌄</span></summary>
 <div class="inner">${row.members.map(m=>`<div class="equipment"><b>${nice(m)}</b><span>${m.weapon}</span><span>${m.set}</span><b>${unitCost(m)} 金</b></div>`).join('')}
 <div class="extra"><b>需要补抽</b>　${added.join('、')||'当前配置已满足'}</div>
 ${remaining?`<div class="extra"><b>新增投入</b>　角色池 ${remaining-used} 金　武器池 ${used} 金</div>`:''}
 ${row.plan&&row.method!=='exact'?'<button type="button" class="verify" data-verify="'+row.plan.join('/')+'">精算本队武器</button>':''}
 ${stored.length?`<div class="extra"><b>已计入</b>　${stored.join('、')}</div>`:''}</div></details>`;
}
function resultTitle(row,budget,count){
 return `${glow()}<div class="line winner"><h2>${titleIcon} ${row.rankedExact?'全档精算推荐':row.rankedChecked?'校对后推荐':'快算推荐'}</h2><span>${budget} 金　 /　 ${count} 套可选</span></div>
 <div class="metric"><div><span class="num">${fmt(row.dps)}</span> <b>万 / 秒</b></div><div class="estimate">全队秒伤${row.method==='exact'?' · 本队已精算':row.method==='checked'?' · 配装已校对':' · 估算'}${axis(row)?' · '+axis(row):''}</div></div>`;
}
document.querySelectorAll('[data-help]').forEach(btn=>btn.onclick=()=>$('guide').showModal());
$('guide').addEventListener('click',e=>{if(e.target===$('guide')){
 const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close();
}});
