const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=pathToFileURL(path.resolve(process.argv[2]||'dist')+path.sep).href;
const tmp=process.env.SCREEN_DIR;
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true,args:['--disable-background-networking','--disable-sync','--no-first-run']});
try {
const page=await browser.newPage({viewport:{width:1440,height:920}});
const err=[];page.on('pageerror', e=>{err.push(e.message);console.log(e.message)});
page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,140))});
await page.route('http**/*',route=>route.abort());
const L=id=>page.locator('#'+id);
const txt=async sel=>(await page.locator(sel).first().textContent()).trim();
const shot=async name=>tmp&&page.screenshot({path:tmp+name+'.png',fullPage:true});
page.setDefaultTimeout(25000);
const settle=()=>page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('全档快算 ·'));
const budget=async n=>{await L('gold').fill(''+n);await L('gold').press('Enter')};
const sel=async(id,v)=>L(id).selectOption(''+v);
const score=()=>txt('#best .num');
const fit=async()=>{let dims=await page.evaluate(()=>({
 overflow:document.documentElement.scrollWidth-innerWidth,badImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).length,
 footer:document.querySelector('footer').innerText,clipped:[...document.querySelectorAll('select,.mini,.gear,.info,.score')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.innerText).slice(0,2)
 }));assert.ok(dims.overflow<=1,JSON.stringify(dims));assert.equal(dims.badImages,0);assert.match(dims.footer,/SanDiegoPolis · Codex/);if(dims.clipped.length)console.log('clip',page.viewportSize(),dims.clipped)};
await page.goto(base+'calculator.html');
await settle();assert.equal(await score(),'127.26'); await L('minus').click();await settle();assert.equal(await score(),'120.59');
await L('plus').click();await settle();assert.equal(await score(),'127.26');
assert.match(await txt('.altrow .score'),/125.50/);
await page.locator('.altrow>summary').first().click();
assert.match(await txt('.altrow .diff'),/与首选相比/);
assert.equal(await page.locator('.altrow[open] .equipment').count(),4);
await page.locator('[data-page="1"]').click();
assert.equal(await txt('.rank'),'08');
await L('jump').fill('150');await L('jump').press('Enter');
assert.equal(await txt('.rank'),'896');
await L('distinct').check();
assert.equal(await txt('.rank'),'02');
await L('distinct').uncheck();
await sel('c0',2);await sel('r0',1);await sel('rule0','fixed');
assert.equal(await txt('#used'),'4 金');
await sel('c1',2);await sel('rule1','fixed');await sel('lead',0);
await budget(8);
assert.equal(await txt('#used'),'7 金');
assert.ok(await L('best').locator('.num').count());
console.log('8-gold double fixed',await score(),await L('best').locator('.info').allTextContents());
assert.equal(await txt('#best .info'),'米提亚 2+1');
await L('only').check();await budget(9);
assert.equal(await score(),'75.83');
await L('best').locator('summary').click();
assert.match(await txt('#best .extra'),/奥黛塔1命 \+2/);
await page.reload();assert.equal(await score(),'75.83');assert.equal(await L('rule0').inputValue(),'fixed');
await L('yaeOff').click();await budget(5);assert.match(await txt('.empty p'),/超过预算/);
await page.locator('.near button').last().click();
assert.equal(await L('gold').inputValue(),'9');
await sel('r1',1);
assert.equal(await L('best').locator('.num').count(),0);assert.match(await L('best').innerText(),/银昼/);
await L('clear').click();await L('yaeOn').click();await settle();assert.equal(await score(),'83.93');
await L('yaeOff').click();await L('clear').click();await L('undo').click();assert.equal(await L('yaeOff').getAttribute('aria-pressed'),'true');
await L('reset').click();await sel('c4',2);await sel('rule4','out');
await settle();assert.match(await txt('.sunk'),/另有 3 金/);assert.equal(await score(),'95.80');
await sel('rule4','bench');
await settle();assert.equal(await txt('#best .info'),'木偶 2+0');
assert.equal(await score(),'98.54');
assert.match(await L('best').innerText(),/焚曜千阳 精1/);
assert.match(await L('best').innerText(),/柔风游弦 精5/);
await page.reload();assert.equal(await L('rule4').inputValue(),'bench');
await sel('rule4','fixed');await settle();assert.ok(Number(await score())>0);
assert.equal(await txt('#best .info'),'木偶 2+0');
await sel('rule4','out');
await sel('lead',4);assert.match(await txt('.empty p'),/被排除/);
await L('clear').click();
for(let i=0;i<5;i++)await sel('rule'+i,'fixed');
assert.match(await txt('.empty p'),/最多指定/);
await L('reset').click();
await budget(0);assert.match(await txt('.empty h2'),/0 金/);assert.ok(await L('minus').isDisabled());
await budget(1);assert.match(await L('best').innerText(),/神子/);await L('yaeOff').click();assert.match(await txt('.empty h2'),/1 金/);await L('yaeOn').click();
await budget(35);await settle();assert.equal(await score(),'305.34');assert.ok(await L('plus').isDisabled());
await L('slide').focus();await page.keyboard.press('ArrowLeft');await settle();assert.equal(await score(),'296.76');
await sel('lead',1);await settle();assert.match(await txt('#best .info'),/冰神/);
await sel('lead',4);await settle();assert.match(await txt('#best .info'),/木偶/);
await page.locator('.how').click();assert.ok(await L('guide').isVisible());await page.keyboard.press('Escape');
await L('reset').click();
await budget(21);
await page.getByRole('link',{name:'项目介绍'}).click();
await L('samples').locator('[data-gold="5"]').click();assert.equal(await txt('.num'),'50.08');
await page.locator('.showfoot a').click();assert.equal(await score(),'50.08');
await L('plus').click();
await page.locator('#status a').click();await page.waitForLoadState();await settle();assert.equal(await score(),'194.03');
console.log('saved account unaffected by demonstration');
for (const width of [320,360,390,602,768,856,926,1024,1280,1536]) {
 await page.setViewportSize({width,height:850});await fit();
}
await page.setViewportSize({width:390,height:844});await L('reset').click();
await sel('c4',2);await sel('rule4','bench');await settle();
assert.equal(await score(),'98.54');await fit();await shot('bench390');
await page.setViewportSize({width:1440,height:960});await shot('bench1440');
await page.setViewportSize({width:390,height:844});
await L('reset').click();await L('plus').click();await sel('c0',2);await sel('r0',1);await sel('rule0','fixed');await settle();
await L('best').locator('summary').click();await page.locator('.altrow>summary').first().click();
await fit();await shot('expanded');
await page.getByRole('link',{name:'项目介绍'}).click();
for(const width of [320,390,768,856,1080,1440]) {await page.setViewportSize({width,height:860});await fit()}
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
