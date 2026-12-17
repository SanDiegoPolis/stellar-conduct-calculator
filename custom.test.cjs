const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=pathToFileURL(path.resolve(process.argv[2]||'dist')+path.sep).href;
const tmp=process.env.SCREEN_DIR;
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--disable-sync','--no-first-run']});
try {
const page=await browser.newPage({viewport:{width:1440,height:920}});
const err=[];page.on('pageerror', e=>{err.push(e.message);console.log(e.message)});
page.on('console',msg=>{if(['error','warning'].includes(msg.type()))console.log(msg.text().slice(0,140))});
await page.route('http**/*',route=>route.abort());
const L=id=>page.locator('#'+id);
const txt=async sel=>(await page.locator(sel).first().textContent()).trim();
const shot=async name=>tmp&&page.screenshot({path:tmp+name+'.png',fullPage:true});
page.setDefaultTimeout(12000);
const Ls=async(id,n)=>L(id).selectOption(String(n));
const gold=async n=>{await L('gold').fill(String(n));await L('gold').press('Enter')};
const choose=async (i,c,r,rule)=>{await Ls('c'+i,c);await Ls('r'+i,r);await Ls('rule'+i,rule)};
await page.goto(base+'calculator.html');
const settle=async()=>page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('全档快算 ·'),null,{timeout:45000});
const score=()=>txt('#best .num');
for(const width of [1440,1024,768,390,320]){
 await page.setViewportSize({width,height:980});
 const result=await page.evaluate(()=>{
  const a=document.querySelector('.allocation h2'),b=document.querySelector('.conditions h2');
  const ga=a.getBoundingClientRect(),gb=b.getBoundingClientRect();
  const r=a.closest('section').getBoundingClientRect();
  const budget=document.querySelector('.budget').getBoundingClientRect();
  return {aligned:Math.abs(ga.x-gb.x)<1,ordered:budget.bottom<=r.top+1&&r.bottom<=gb.top,
    typography:[a,b].map(h=>[getComputedStyle(h).fontSize,getComputedStyle(h).fontWeight]),
    labels:[a.textContent,b.textContent],fits:document.documentElement.scrollWidth<=innerWidth};
 });
 assert.deepEqual(result.labels,['新增投入','角色配置']);
 assert.ok(result.aligned&&result.ordered&&result.fits,JSON.stringify(result));
 assert.deepEqual(...result.typography);
 console.log(width,result.typography[0]);
 if(tmp&&[1440,390].includes(width))await L('settings').screenshot({path:tmp+'section'+width+'.png'});
}
await page.setViewportSize({width:1440,height:920});
await gold(13);
for(let i=0;i<5;i++)await choose(i,[2,2,0,0,2][i],0,'owned');
await settle();
const split=async(c,w)=>{
 assert.equal(await L('characterGold').inputValue(),String(c));
 assert.equal(await L('weaponGold').inputValue(),String(w));
};
const number=async(id,n)=>{await L(id).fill(String(n));await L(id).press('Enter')};
const action=(id,k)=>page.locator('[data-w="'+id+'"] [data-action="'+k+'"]');
await split(0,0);
assert.equal(await page.locator('#slots,#pool,#mass').count(),0);
await number('weaponGold',1);await split(0,1);
assert.match(await txt('#recalc'),/734 套/);
assert.match(await txt('#freeGold'),/剩余 1 金/);
await number('weaponGold',2);await split(0,2);assert.match(await txt('#recalc'),/283 套/);
assert.ok(await page.locator('[data-split="character"][data-delta="1"]').isDisabled());
await number('weaponGold',1);
await page.locator('[data-split="character"][data-delta="1"]').click();
await split(1,1);assert.match(await txt('#recalc'),/451 套/);
await L('plus').click();await split(1,1);await L('minus').click();
await L('autoSplit').click();await split(0,0);
await Ls('yae',6);await L('yaeGear').click();assert.equal(await L('owner').inputValue(),'11');
await action(14509,'single').click();await action(14509,'ref').selectOption('3');await shot('customDesktop');
await L('gearApply').click();assert.match(await txt('#yaeGear'),/神乐之真意 精3/);
assert.equal(await txt('#used'),'11 金');assert.match(await L('best').textContent(),/神子 6命/);
assert.match(await L('best').textContent(),/神乐之真意 精3/);
await number('weaponGold',1);await number('characterGold',1);await split(1,1);await page.reload();await settle();
assert.equal(await L('yae').inputValue(),'6');await split(1,1);
assert.match(await txt('#yaeGear'),/神乐之真意 精3/);
await L('yaeOff').click();assert.ok(await L('yae').isDisabled());assert.ok(await L('yaeGear').isDisabled());
await L('yaeOn').click();assert.equal(await L('yae').inputValue(),'6');
await L('openGear').click();await Ls('owner','0s');await action(14416,'single').click();
await Ls('owner','0');assert.ok(await action(14437,'allow').isChecked());await action(14437,'single').click();
await L('byWeapon').click();await L('weaponSearch').fill('凝雪');assert.equal(await page.locator('.gearItem').count(),1);
await action(14437,'count').selectOption('2');await action(14437,'ref').selectOption('4');
await L('byRole').click();await Ls('owner','0s');assert.equal(await action(14437,'ref').inputValue(),'4');assert.equal(await action(14437,'count').inputValue(),'2');
await L('gearApply').click();await shot('customScreen');
await L('noWeapon').check();assert.match(await txt('#yaeGear'),/无可用/);assert.doesNotMatch(await L('best').textContent(),/神子/);
await L('noWeapon').uncheck();await L('yaeGear').click();await L('gearDefault').click();await L('gearCancel').click();
assert.match(await txt('#yaeGear'),/神乐之真意 精3/);
for(const width of [320,360,390,610,856,1024,1440]){
 await page.setViewportSize({width,height:860});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await L('openGear').click();
 assert.ok(await page.evaluate(()=>document.querySelector('#gearDialog').scrollWidth<=document.querySelector('#gearDialog').clientWidth));
 if(width===390)await shot('customMobileDialog');
 await L('gearCancel').click();if(width===390)await shot('customMobile');
}
await L('yaeGear').click();await L('gearDefault').click();await L('gearApply').click();assert.match(await txt('#yaeGear'),/自动择优/);
await gold(11);await split(1,1);assert.match(await txt('.empty p'),/还差 2 金/);await gold(13);await split(1,1);
await L('reset').click();await settle();assert.equal(await score(),'127.18');
await gold(9);
await choose(0,2,1,'fixed');await choose(1,2,0,'fixed');await choose(2,0,1,'fixed');
await Ls('lead',0);await L('only').check();
await L('yaeGear').click();
await action(14509,'single').click();await action(14509,'ref').selectOption('2');
await Ls('owner','1s');await action(15437,'single').click();await action(15437,'ref').selectOption('4');
await L('gearApply').click();await settle();
assert.match(await txt('#recalc'),/1 套配置，1 支队伍，1 组武器/);
async function exact(){
 await page.getByText('全档精算',{exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#recalc').textContent.includes('全档精算 ·'),null,{timeout:25000});
 return score();
}
const a=await exact();assert.match(await L('best').textContent(),/神乐之真意 精2/);
assert.match(await L('best').textContent(),/柔风游弦 精4/);
await L('yaeGear').click();await action(14509,'ref').selectOption('5');await Ls('owner','1s');await action(15437,'ref').selectOption('1');await L('gearApply').click();
const b=await exact();assert.match(await L('best').textContent(),/神乐之真意 精5/);
assert.notEqual(a,b);console.log('Refinement cache isolation',a,b);
console.log('Custom loadouts, stock, allocation, saved state and responsive views verified');
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
