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
page.setDefaultTimeout(3300);
const budget=async n=>{await L('gold').fill(''+n);await L('gold').press('Enter')};
const sel=async(id,v)=>L(id).selectOption(''+v);
const score=()=>txt('#best .num');
const fit=async()=>{let dims=await page.evaluate(()=>({
 overflow:document.documentElement.scrollWidth-innerWidth,badImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).length,
 footer:document.querySelector('footer').innerText,clipped:[...document.querySelectorAll('select,.mini,.gear,.info,.score')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.innerText).slice(0,2)
 }));assert.ok(dims.overflow<=1,JSON.stringify(dims));assert.equal(dims.badImages,0);assert.match(dims.footer,/SanDiegoPolis · Codex/);if(dims.clipped.length)console.log('clip',page.viewportSize(),dims.clipped)};
await page.goto(base+'calculator.html');
assert.equal(await score(),'128.02'); await L('minus').click();assert.equal(await score(),'120.73');
await L('plus').click();assert.equal(await score(),'128.02');
assert.match(await txt('.altrow .score'),/125.51/);
await page.locator('.altrow>summary').first().click();
assert.match(await txt('.altrow .diff'),/6\+1 → 6\+0/);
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
assert.equal(await score(),'66.57');
await L('best').locator('summary').click();
assert.match(await txt('#best .extra'),/奥黛塔本体/);
await page.reload();assert.equal(await score(),'66.57');assert.equal(await L('rule0').inputValue(),'fixed');
await budget(5);assert.match(await txt('.empty p'),/超过预算/);
await page.locator('.near button').last().click();
assert.equal(await L('gold').inputValue(),'9');
await sel('r1',1);
assert.equal(await L('best').locator('.num').count(),0);assert.match(await L('best').innerText(),/银昼/);
await L('clear').click();assert.equal(await score(),'78.98');
await L('undo').click();assert.equal(await L('r1').inputValue(),'1');
await L('reset').click();await sel('c4',2);await sel('rule4','out');
assert.match(await txt('.sunk'),/另有 3 金/);assert.equal(await score(),'97.91');
await sel('rule4','bench');
assert.match(await txt('.sunk'),/另有 3 金/);
assert.equal(await score(),'97.91');
assert.match(await L('best').innerText(),/凝雪沉心 精5/);
assert.match(await L('best').innerText(),/柔风游弦 精5/);
await page.reload();assert.equal(await L('rule4').inputValue(),'bench');
await sel('rule4','fixed');assert.equal(await score(),'89.45');
assert.equal(await txt('#best .info'),'木偶 2+0');
await sel('rule4','out');
await sel('lead',4);assert.match(await txt('.empty p'),/被排除/);
await L('clear').click();
for(let i=0;i<5;i++)await sel('rule'+i,'fixed');
assert.match(await txt('.empty p'),/最多指定/);
await L('reset').click();
await budget(0);assert.match(await txt('.empty h2'),/0 金/);assert.ok(await L('minus').isDisabled());
await budget(1);assert.match(await txt('.empty h2'),/1 金/);
await budget(35);assert.equal(await score(),'307.95');assert.ok(await L('plus').isDisabled());
await L('slide').focus();await page.keyboard.press('ArrowLeft');assert.equal(await score(),'299.74');
await sel('lead',1);assert.equal(await score(),'287.37');
await sel('lead',4);assert.equal(await score(),'250.90');
await page.locator('.how').click();assert.ok(await L('guide').isVisible());await page.keyboard.press('Escape');
await L('reset').click();
await budget(21);
await page.getByRole('link',{name:'项目介绍'}).click();
await L('samples').locator('[data-gold="5"]').click();assert.equal(await txt('.num'),'45.66');
await page.locator('.showfoot a').click();assert.equal(await score(),'45.66');
await L('plus').click();
await page.locator('#status a').click();await page.waitForLoadState();assert.equal(await score(),'197.82');
console.log('saved account unaffected by demonstration');
for (const width of [320,360,390,602,768,856,926,1024,1280,1536]) {
 await page.setViewportSize({width,height:850});await fit();
}
await page.setViewportSize({width:390,height:844});await L('reset').click();
await sel('c4',2);await sel('rule4','bench');
assert.equal(await score(),'97.91');await fit();await shot('bench390');
await page.setViewportSize({width:1440,height:960});await shot('bench1440');
await page.setViewportSize({width:390,height:844});
await L('reset').click();await L('plus').click();await sel('c0',2);await sel('r0',1);await sel('rule0','fixed');
await L('best').locator('summary').click();await page.locator('.altrow>summary').first().click();
await fit();await shot('expanded');
await page.getByRole('link',{name:'项目介绍'}).click();
for(const width of [320,390,768,856,1080,1440]) {await page.setViewportSize({width,height:860});await fit()}
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})