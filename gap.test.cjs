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
await gold(11);await choose(0,2,0,'must');for(let i=1;i<=3;i++)await choose(i,0,0,'owned');await choose(4,2,1,'must');
const expect=async x=>assert.equal(await txt('#best .num'),x);
await expect('51.92');assert.match(await txt('#recalc'),/110 套/);assert.match(await txt('#best .upgrade'),/奥黛塔1命/);
assert.match(await txt('.score'),/51.88/);
await shot('eleven');await L('best').locator('summary').click();await page.locator('.altrow>summary').first().click();
await L('distinct').check();assert.match(await txt('#count'),/9 套/);
await L('only').check();assert.match(await txt('#recalc'),/41 套/);
await L('only').uncheck();await L('distinct').uncheck();
await L('minus').click();await expect('47.45');await L('plus').click();await L('plus').click();
await expect('62.79');await L('minus').click();await page.reload();await expect('51.92');
await page.setViewportSize({width:390,height:860});await shot('eleven390');
console.log('11 OK');
await page.setViewportSize({width:1290,height:1024});
await choose(0,1,1,'fixed');await choose(4,1,2,'fixed');
await choose(1,0,0,'fixed');await choose(2,1,0,'fixed');await choose(3,0,0,'bench');
await gold(11);
console.log('uncached',await L('recalc').innerText(),await L('best').innerText());
if(await page.getByText('全部复算',{exact:true}).count())await page.getByText('全部复算',{exact:true}).click();
await page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('本地复算'),null,{timeout:11000}).catch(async()=>{console.log('failed',await L('best').innerText(),await L('recalc').innerText());throw new Error('recalc not working')});
await expect('40.41');console.log('Uncached simulation passed');await shot('uncached');
await L('reset').click();await expect('128.02');
await choose(0,2,0,'must');for(let i=1;i<=3;i++)await choose(i,0,0,'owned');await choose(4,1,1,'must');
await gold(9);await page.getByText('全部复算',{exact:true}).click();
await page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('本地复算'));assert.match(await txt('#recalc'),/20 套/);
await gold(12);await page.getByText('全部复算',{exact:true}).click();await page.locator('#progress').waitFor();
await L('reset').click();await expect('128.02');assert.equal(await page.locator('iframe').count(),0);
console.log('manual and reset OK');assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})