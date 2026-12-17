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
await gold(13);
for(let i=0;i<5;i++)await choose(i,[2,2,0,0,2][i],0,'owned');
const saved=await page.evaluate(()=>{
 const k='stellar-73-account-v1',x=JSON.parse(localStorage.getItem(k));
 delete x.split;x.pools={12:'weapon',13:'character'};
 localStorage.setItem(k,JSON.stringify(x));return x;
});
await page.reload();await score('75.63');
assert.equal(await L('weaponGold').inputValue(),'1');
assert.equal(await L('characterGold').inputValue(),'1');
assert.equal(await L('autoSplit').isDisabled(),false);
assert.equal(await page.locator('#slots,#mass,.itinerary').count(),0);
await L('best').locator('summary').click();assert.match(await L('best').innerText(),/角色池 1 金.*武器池 1 金/);
await page.evaluate(()=>{
 const k='stellar-73-account-v1',x=JSON.parse(localStorage.getItem(k));
 x.split={kind:'weapon',amount:1};localStorage.setItem(k,JSON.stringify(x));
});
await page.reload();await score('75.63');
await L('plus').click();assert.match(await txt('#freeGold'),/剩余 1 金/);
await page.reload();assert.equal(await L('characterGold').inputValue(),'1');
assert.equal(await L('weaponGold').inputValue(),'1');
await L('minus').click();await L('autoSplit').click();await score('83.93');
await page.setViewportSize({width:390,height:850});await gold(35);
assert.equal(await page.locator('.quota').count(),2);
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await L('reset').click();
console.log('Saved individual purchases migrated to two amounts');
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
