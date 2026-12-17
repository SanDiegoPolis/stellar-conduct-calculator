const demos=Solver.decode(DATA);
function sample(n){
 const row=demos.find(r=>r.gold===n);
 $('sample').innerHTML=resultTitle(row,n,DATA.count[n])+lineup(row)+`<div class="showfoot">首位为主 C，命座 + 专武精炼 <a href="calculator.html#demo=${n}">试算 ${n} 金 →</a></div>`;
 $('samples').innerHTML=demos.map(r=>`<button data-gold="${r.gold}" aria-pressed="${n===r.gold}"><b>${r.gold} 金</b><strong>${r.estimated?'≈':''}${fmt(r.dps)} <small>万 / 秒</small></strong></button>`).join('');
}
$('samples').onclick=e=>{const btn=e.target.closest('button');if(btn)sample(+btn.dataset.gold)};
sample(14);