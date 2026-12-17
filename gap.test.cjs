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
await expect('53.90');assert.match(await txt('#recalc'),/110 套/);assert.match(await txt('#best .upgrade'),/奥黛塔1命/);
assert.match(await txt('.score'),/53.62/);
await shot('eleven');await L('best').locator('summary').click();await page.locator('.altrow>summary').first().click();
await L('distinct').check();assert.match(await txt('#count'),/9 套/);
await L('only').check();assert.match(await txt('#recalc'),/41 套/);
await L('only').uncheck();await L('distinct').uncheck();
await L('minus').click();await expect('48.96');await L('plus').click();await L('plus').click();
await expect('65.24');await L('minus').click();await page.reload();await expect('53.90');
await page.setViewportSize({width:390,height:860});await shot('eleven390');
console.log('11 OK');
await page.setViewportSize({width:1290,height:1024});
await choose(0,1,1,'fixed');await choose(4,1,2,'fixed');
await choose(1,0,0,'fixed');await choose(2,1,0,'fixed');await choose(3,0,0,'bench');
await gold(11);
await L('noWeapon').check();
assert.match(await txt('#recalc'),/1 套配置/);
await page.getByText('全档精算',{exact:true}).click();
await page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('全档精算 ·'),null,{timeout:60000});
assert.ok(Number(await txt('.num'))>0);assert.match(await L('best').innerText(),/全档精算推荐/);await shot('uncached');
await L('reset').click();await L('yaeOff').click();
await choose(0,2,0,'must');for(let i=1;i<=3;i++)await choose(i,0,0,'owned');await choose(4,1,1,'must');
await gold(9);assert.match(await txt('#recalc'),/20 套配置/);
await gold(12);await page.getByText('全档精算',{exact:true}).click();await page.getByText('开始精算',{exact:true}).click();
await page.locator('iframe').waitFor({state:'attached'});
const stop=page.getByRole('button',{name:'停止',exact:true});
await stop.focus();await page.waitForFunction(()=>/全档精算\s+[1-9]/.test(document.querySelector('#recalc').innerText));
assert.ok(await stop.evaluate(el=>el===document.activeElement));
await page.keyboard.press('Enter');await page.locator('iframe').waitFor({state:'detached'});await L('reset').click();
assert.equal(await page.locator('iframe').count(),0);
console.log('manual and reset OK');assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
