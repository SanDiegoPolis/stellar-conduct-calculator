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
await gold(12);
for(let i=0;i<5;i++)await choose(i,[2,2,0,0,2][i],0,'owned');
await settle();console.log('base',await score(),await L('recalc').innerText(),await L('best').innerText());
assert.equal(await score(),'72.24');
assert.match(await L('best').innerText(),/神子\s*1命/);
assert.match(await L('best').innerText(),/神乐之真意/);assert.equal(await txt('#used'),'11 金');
await shot('yaeMain');
await L('noWeapon').check();assert.equal(await score(),'71.37');assert.doesNotMatch(await L('best').innerText(),/神乐之真意/);
await L('openGear').click();assert.equal(await page.locator('#gearList .star5').count(),0);await page.keyboard.press('Escape');
await L('yaeOff').click();assert.equal(await score(),'71.37');
assert.equal(await L('yaeOff').getAttribute('aria-pressed'),'true');
await L('noWeapon').uncheck();assert.equal(await score(),'71.37');
assert.equal(await page.locator('.mini').filter({hasText:'神子'}).count(),0);
await page.reload();await settle();assert.equal(await L('yaeOff').getAttribute('aria-pressed'),'true');
await L('yaeOn').click();assert.equal(await score(),'72.24');
await L('only').check();assert.equal(await score(),'72.24');
assert.equal(await page.locator('#settings #yaeRow,#settings #yae,#yaeRule,#subNote,#noRole').count(),0);
assert.equal(await page.locator('#units .char').count(),5);
assert.equal(await L('yaeCard').locator('.yae-choice button').count(),2);
assert.equal(await L('yae').inputValue(),'1');
await L('only').uncheck();
const legacy=await page.evaluate(()=>{const key='stellar-73-account-v1';const old=JSON.parse(localStorage.getItem(key));old.yae=6;old.requireYae=true;localStorage.setItem(key,JSON.stringify(old));return old.budget});
await page.reload();await settle();assert.equal(+await L('gold').inputValue(),legacy);
assert.equal(await L('yae').inputValue(),'6');assert.match(await L('best').innerText(),/神子\s*6命/);await Ls('yae',1);
assert.equal(await page.locator('#yaeCard select').count(),1);
for(const width of [320,360,390,856,1280]){
 await page.setViewportSize({width,height:850});
 const only=await L('only').boundingBox(), ex=await L('noWeapon').boundingBox();
 assert.ok(Math.abs(only.x-ex.x)<2&&ex.y>only.y&&ex.y-only.y<65);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
await page.setViewportSize({width:390,height:850});await shot('yaePhone');
await L('openGear').click();assert.ok((await page.locator('#gearList .star5').count())>0);await shot('yaeList');await page.keyboard.press('Escape');
await page.setViewportSize({width:1440,height:900});
await L('yaeOff').click();await L('noWeapon').check();
await choose(0,2,1,'fixed');await choose(1,2,0,'fixed');await choose(2,0,1,'fixed');await choose(3,0,1,'fixed');await choose(4,-1,0,'out');
await gold(11);await Ls('lead',0);await settle();
console.log('fixed',await L('best').innerText(),await L('recalc').innerText());
await page.getByText('精算首选',{exact:true}).click();
await page.locator('.confirmDps').waitFor({timeout:35000});
console.log('solo',await L('checkContent').innerText());
await page.keyboard.press('Escape');
await page.getByText('全档精算',{exact:true}).click();
await page.waitForFunction(()=>document.querySelector('#recalc').innerText.includes('全档精算 ·'),null,{timeout:25000});
console.log('exact',await L('recalc').innerText(),await score());
assert.match(await L('best').innerText(),/秘星典谕/);
await L('reset').click();await settle();await shot('yaeDefault');
console.log('actual',await score(),await L('recalc').innerText());
assert.deepEqual(err,[]);console.log('browser OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
