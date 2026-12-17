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
const score=async n=>assert.equal(await txt('#best .num'),n);
const select=async (n,mode)=>Ls('slot-'+n,mode);
const money=()=>page.locator('#slots select').count();
const order=()=>page.locator('#best .itinerary li').allTextContents();
const fit=async()=>{
 const view=await page.evaluate(()=>{
 const bounds=document.querySelector('#slots').getBoundingClientRect();
 const w=innerWidth;
 for(const label of document.querySelectorAll('#slots .gold-slot')){
   const text=label.querySelector('span'),s=label.querySelector('select');
   if(+getComputedStyle(text).zIndex!==1 || text.getBoundingClientRect().right+55>s.getBoundingClientRect().right)throw new Error('slot number covered or overlaps');
 }
 return {overflow:document.documentElement.scrollWidth-w,slotOverflow:document.querySelector('#slots').scrollWidth-bounds.width,between:bounds.top>=document.querySelector('.conditions h2').getBoundingClientRect().bottom&&bounds.bottom<=document.querySelector('.legend').getBoundingClientRect().top,footer:document.querySelector('footer').innerText};
 });
 assert.ok(view.overflow<=1&&view.slotOverflow<=1&&view.between,JSON.stringify(view));
 assert.match(view.footer,/SanDiegoPolis · Codex/);
};
await gold(13);for(let i=0;i<5;i++)await choose(i,[2,2,0,0,2][i],0,'owned');
assert.equal(await money(),2);await score('83.93');
await select(12,'character');await select(13,'weapon');await score('76.00');
assert.equal(await txt('#used'),'11 金');assert.equal(await txt('#left'),'2 金');
assert.match(await txt('#recalc'),/451 套/);assert.equal(await txt('#count'),'450 套');
await L('best').locator('summary').click();
assert.match((await order())[0],/第12金角色池奥黛塔/);assert.match((await order())[1],/第13金武器池达妮卡/);
await shot('slotsDesktop');
await select(12,'weapon');await score('70.71');await select(13,'character');await score('76.00');
assert.match((await order())[0],/第12金武器池达妮卡/);
assert.match((await order())[1],/第13金角色池奥黛塔/);
const backup=page.locator('.altrow').first();await backup.locator('summary').first().click();
assert.match(await backup.locator('.itinerary li').first().innerText(),/武器池/);
await page.reload();assert.equal(await L('slot-12').inputValue(),'weapon');assert.equal(await L('slot-13').inputValue(),'character');
await L('minus').click();await score('68.08');assert.equal(await money(),1);
await L('plus').click();await score('76.00');assert.equal(await L('slot-13').inputValue(),'character');
await Ls('c0',3);assert.equal(await money(),1);assert.equal(await L('slot-13').inputValue(),'character');
await Ls('c0',2);assert.equal(await L('slot-12').inputValue(),'weapon');
for(const width of [320,360,390,600,780,856,1024,1172,1360]){
 await page.setViewportSize({width,height:850});await fit();
}
await page.setViewportSize({width:390,height:844});await L('best').locator('summary').click();await shot('slotsMobile');
await gold(11);assert.equal(await money(),0);assert.match(await txt('#pool-hint'),/全部计入/);
await gold(10);assert.equal(await money(),0);assert.match(await txt('.empty p'),/超过预算/);
await gold(13);await page.locator('#mass summary').click();await page.locator('[data-pool=character]').click();
await score('83.93');assert.equal(await L('slot-12').inputValue(),'character');assert.equal(await L('slot-13').inputValue(),'character');
await select(12,'all');assert.match(await txt('#recalc'),/804 套/);
await L('reset').click();await gold(35);assert.equal(await money(),35);await select(35,'weapon');await fit();
await shot('slots35');await page.reload();assert.equal(await L('slot-35').inputValue(),'weapon');
await L('reset').click();await page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('全档快算 ·'));await score('127.26');
console.log('custom pools, output order, reload, changes in spent and budget, 35 slots and mobile passed');
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
