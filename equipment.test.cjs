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
await Ls('yaeRule','must');assert.equal(await score(),'70.58');
await L('noRole').check();assert.equal(await score(),'71.37');assert.ok(await L('yae').isDisabled());
await L('noWeapon').uncheck();assert.equal(await score(),'71.37');assert.equal(await page.locator('.mini').filter({hasText:'神子'}).count(),0);
await L('noRole').uncheck();assert.equal(await score(),'72.24');
await L('only').check();assert.equal(await score(),'72.24');
for(const i of [0,1,2,3,4,5,6]){
 await Ls('yae',i);assert.equal(await txt('#used'),'11 金');
 assert.ok((await L('best').textContent()).includes('神子 '+i+'命'));
}
await page.reload();await settle();assert.equal(await L('yae').inputValue(),'6');
await Ls('yae',1);await Ls('yaeRule','auto');await L('only').uncheck();
await page.setViewportSize({width:390,height:850});await shot('yaePhone');
await L('openGear').click();assert.ok((await page.locator('#gearList .star5').count())>0);await shot('yaeList');await page.keyboard.press('Escape');
await page.setViewportSize({width:1440,height:900});
await L('noRole').check();await L('noWeapon').check();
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