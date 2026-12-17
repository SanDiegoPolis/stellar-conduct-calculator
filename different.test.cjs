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
await gold(4);
await L('yaeOff').click();await L('only').check();
for(let i=0;i<4;i++)await choose(i,0,0,'fixed');
await settle();
assert.equal(await L('byLead').isDisabled(),true);
const total=await score();
await L('distinct').check();
assert.equal(await txt('#count'),'0 套');
assert.ok(await L('byLead').isEnabled());
await L('byLead').check();
assert.equal(await txt('#count'),'1 套');
assert.equal(await score(),total);
assert.match(await txt('#recalc'),/2 支队伍/);
assert.match(await txt('.lead-mini'),/主C/);
assert.notEqual(await txt('.lead-mini b'),await txt('#best .card:first-child .info b'));
await shot('leadDesktop');
await L('distinct').uncheck();assert.ok(await L('byLead').isDisabled());
await L('distinct').check();assert.ok(await L('byLead').isChecked());
await page.reload();await settle();assert.equal(await txt('#count'),'1 套');
await L('lead').selectOption('1');assert.equal(await txt('#count'),'0 套');
await L('lead').selectOption('-1');
for(const width of [320,390,650,980,1440]){
 await page.setViewportSize({width,height:810});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(width===390)await shot('leadMobile');
}
console.log('Verified toggle, fixed lead, persistence and responsive layouts');
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})