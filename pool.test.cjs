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
await L('yaeOff').click();await gold(11);await choose(0,2,0,'must');for(let i=1;i<=3;i++)await choose(i,0,0,'owned');await choose(4,2,1,'must');
const expect=async x=>assert.equal(await txt('#best .num'),x);
const pool=async(mode,n=1)=>{
 if(!await L('autoSplit').isDisabled())await L('autoSplit').click();
 const input=L(mode+'Gold');await input.fill(String(n));await input.press('Enter');
};
const chosen=async()=>await L('autoSplit').isDisabled()?'all':(await L('weaponGold').inputValue()==='0'?'character':'weapon');
const fit=async()=>{const ext=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth, ...Array.from(document.querySelectorAll('.quota')).map(n=>n.scrollWidth-n.clientWidth)]);assert.ok(ext.every(x=>x<2),'overflows '+ext)};
await expect('54.14');assert.equal(await chosen(),'all');
await pool('character');assert.match(await txt('#recalc'),/64 套/);await expect('54.14');
assert.equal(await txt('#used'),'10 金');assert.match(await txt('#best .gear'),/超越之匙 精1/);
await pool('weapon');await expect('50.62');assert.match(await txt('#recalc'),/46 套/);
assert.match(await txt('#best .upgrade'),/白湖冬羽精1/);assert.match(await txt('.altrow .score'),/50.48/);
assert.match(await txt('#best .sunk'),/达妮卡/);await shot('poolFull');
await page.reload();assert.equal(await chosen(),'weapon');await expect('50.62');assert.equal(await L('rule4').inputValue(),'must');
await L('plus').click();await expect('56.08');
assert.match(await txt('#recalc'),/234 套/);
assert.match(await txt('#poolPick'),/角色池 1 金.*武器池 1 金/);
await L('characterGold').fill('1');await L('characterGold').press('Enter');
assert.match(await txt('#recalc'),/152 套/);
await L('plus').click();await expect('67.53');assert.match(await txt('#recalc'),/611 套/);
assert.match(await txt('#poolPick'),/角色池 2 金.*武器池 1 金/);
await page.reload();assert.match(await txt('#freeGold'),/剩余 1 金/);
for(const width of [1440,390,320]){
 await page.setViewportSize({width,height:850});await fit();
 if(tmp)await page.locator('.allocation').screenshot({path:tmp+'min'+width+'.png'});
}
await L('minus').click();await pool('weapon',2);await expect('51.88');assert.match(await txt('#recalc'),/82 套/);
await pool('character');await expect('65.41');assert.match(await txt('#recalc'),/290 套/);
await pool('character',2);await expect('65.41');assert.match(await txt('#recalc'),/138 套/);
await L('minus').click();assert.match(await txt('#freeGold'),/还差 1 金/);await L('autoSplit').click();await L('minus').click();await expect('49.22');assert.ok(await L('weaponGold').isDisabled());
await L('plus').click();await pool('weapon');await expect('50.62');
for(const width of [320,360,390,600,780,856,1024,1172,1360]){await page.setViewportSize({width,height:850});await fit()}
await page.setViewportSize({width:390,height:840});await shot('poolMobile');
await L('clear').click();assert.equal(await chosen(),'weapon');assert.match(await txt('#freeGold'),/剩余 10 金/);
await L('undo').click();await expect('50.62');
await gold(13);await page.getByText('全档精算',{exact:true}).click();if(await page.getByText('开始精算',{exact:true}).count())await page.getByText('开始精算',{exact:true}).click();await page.locator('iframe').waitFor({state:'attached'});await pool('character');assert.equal(await chosen(),'character');
assert.equal(await page.locator('iframe').count(),0);
await gold(11);await expect('54.14');assert.equal(await txt('#count'),'63 套');
await L('reset').click();assert.equal(await chosen(),'all');await page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('全档快算 ·'));await expect('127.18');
console.log('Pool selection and mobile, persistence, reset, in-flight cancellation all passed');
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
