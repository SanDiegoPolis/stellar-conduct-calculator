'use strict';
// Generate a new complete calibration reference using the pinned simulation engine.
// node audit_replay.cjs [--controls | --validation | --leaders] [--prepare-only]
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const tmp=path.resolve('.cache','dps-audit')+path.sep;
const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto');
fs.mkdirSync(tmp,{recursive:true});
const req=n=>require('./'+n),src=n=>fs.readFileSync(n,'utf8');
const S=req('solver.js'),E=req('equipment.js'),P=req('planner.js'),R=req('ranking.js'),tm=req('templates.json');
const engine=z.gunzipSync(fs.readFileSync(path.resolve('.cache/engine.gz')));
assert.equal(crypto.createHash('sha256').update(engine).digest('hex'),'f52ac56a836c57641fdfd8211755d6bae4483993ee72eafd31234239ba9a7c7c');
const sim=src('worker.js');
const source=engine.toString()+';\n'+sim;
const stock=S.decode(req('data.json')),saved=req('simulations.json').concat(req('yae.json'),req('anchors.json')),known=new Map(req('verified.json'));
const opt=E.create(tm,req('gear.json'),req('measurements.json').concat(req('refines.json')),saved,req('verified.json'));
const rows=new Map(stock.map(row=>[opt.idOf(row).join('/'),row]));
for(const [key,dps,axis] of saved)if(!rows.has(key))rows.set(key,null);

const validation=process.argv.includes('--validation');
const controls=process.argv.includes('--controls');
const leaders=process.argv.includes('--leaders');
function register(){
 if(leaders){
   const keys=new Set(JSON.parse(fs.readFileSync(tmp+'audit-list.json')).map(row=>row[0]));
   const all=[],tasks=[],tops=[];
   for(const g of [30,31,32,33,...Array.from({length:35},(_,i)=>i+1).filter(x=>x<30||x>33)]){
     const s=S.initial(g),task=R.prepare(tm,opt,stock,s),sw=R.sweep(task,opt,s);
     sw.step(Infinity);const scores=sw.finish().results;
     for(const [index,row] of scores.slice(0,80).entries()){
       const job=opt.exactJob(row.plan,row.gear);
       if(!index)tops.push([g,job.idx,row.dps,row.lead,row.method]);
       if(keys.has(job.idx))continue;
       keys.add(job.idx);all.push([job.idx,row.dps,g,row.lead]);tasks.push(job);
     }
   }
   fs.writeFileSync(tmp+'audit-tops.json',JSON.stringify(tops.sort((a,b)=>a[0]-b[0])));
   fs.writeFileSync(tmp+'audit-highest.json',JSON.stringify(all));
   return tasks;
 }
 if(validation){

let counter=4457706;
const rnd=n=>{counter=(Math.imul(counter,1664525)+1013904223)>>>0;return Math.floor((counter/4294967296)*n)};
const tasks=[],all=[],keys=new Set();
for(let ti=0;ti<tm.teams.length;ti++){
 const t=tm.teams[ti];
 for(let j=0;j<25;j++){
   const sample=t.slots.map(([id,,,,,sig])=>id===11?rnd(7)*10:id>=5?60:rnd(7)*10+(sig?[0,0,0,1,1,2,3,4,5][rnd(9)]:0));
   const p=[ti,...sample];
   if (rows.has(p.join('/'))||keys.has(p.join('/'))||sample.reduce((n,c,i)=>n+(t.slots[i][0]>=5?0:1+Math.floor(c/10)+c%10),0)>35) continue;
   keys.add(p.join('/'));opt.configure({});
   const r=opt.best(p,j%2===0);const job=opt.exactJob(p,r.gear);
   tasks.push(job);all.push([job.idx,r.dps,r.gold,r.lead,ti,'new',0]);
 }
}
const raw=[...rows.keys()].sort();
for(let i=0;i<raw.length;i+=16){
 const k=raw[i],p=k.split('/').map(Number),orig=rows.get(k);opt.configure({});
 const old=opt.best(p,false,orig);
 const changed=Object.fromEntries(old.gear.filter(w=>w).map(w=>[w,{count:1,ref:2+rnd(3)}]));
 if(i%32===0)opt.configure({inventory:changed});
 const r=opt.best(p,i%32!==0,orig);const job=opt.exactJob(p,r.gear);
 if(job.idx===opt.exactJob(p,old.gear).idx&&i%32!==0||!Object.keys(changed).length)continue;
 tasks.push(job);all.push([job.idx,r.dps,r.gold,r.lead,p[0],i%32===0?'ref':'exclude',old.dps]);
}
tasks.sort((a,b)=>a.tid.localeCompare(b.tid));
fs.writeFileSync(tmp+'audit-holdout.json',JSON.stringify(all));console.log('separate test',all.length);

 return tasks;
 }
 const all=[],tasks=[];
const recorded=new Map(saved.map(([key,dps,axis])=>[key,[dps,axis]]));
for(const [key,old] of rows){
 const p=key.split('/').map(Number);
 const row=opt.best(p,false,old),job=opt.exactJob(p,row.gear);
 const matches=job.slots.every((slot,i)=>p[i+1]%10||slot[2]===tm.teams[p[0]].slots[i][2] && slot[3]===tm.teams[p[0]].slots[i][4]);
 const existing=known.get(job.idx)||(matches&&recorded.get(key));
 all.push([job.idx,row.dps,row.gold,row.lead,old?1:0,existing||null]);
 if(Boolean(existing)===controls)tasks.push(job);
}
tasks.sort((a,b)=>a.tid.localeCompare(b.tid)||a.idx.localeCompare(b.idx));
fs.writeFileSync(tmp+'audit-list.json',JSON.stringify(all));
console.log('corpus',all.length,'live',tasks.length);

 return tasks;
}
const tasks=register();
async function run(){
 if(process.argv.includes('--prepare-only'))return;
 const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge',chromiumSandbox:true});
 try{
 const page=await browser.newPage();
 await page.route('**/*',route=>route.abort());
 const output=tmp+(leaders?'audit-leaders.ndjson':validation?'audit-validate.ndjson':controls?'audit-control.ndjson':'audit-real.ndjson');
const prior=new Set(fs.existsSync(output)?fs.readFileSync(output,'utf8').trim().split('\n').filter(x=>x).map(l=>JSON.parse(l)[0]):[]);
const todo=tasks.filter(t=>!prior.has(t.idx));
const t0=Date.now();let done=0,cursor=0;
await page.exposeFunction('nextBatch',records=>{
 if(records.length){
  if(records.some(r=>!Number.isSafeInteger(r[1])||r[1]<=0))throw Error('invalid output');
  fs.appendFileSync(output,records.map(r=>JSON.stringify(r)).join('\n')+'\n');
  done+=records.length;if(done%2000===0||done===40)console.log(done,todo.length,(Date.now()-t0)/1000);
 }
 const part=todo.slice(cursor,cursor+40);cursor+=40;return part;
});
await page.evaluate(async([source,danica])=>{
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
 await Promise.all(Array.from({length:Math.min(6,Math.max(1,Number(process.env.AUDIT_WORKERS)||4))},()=>new Promise((resolve,reject)=>{
 const w=new Worker(url);w.onerror=e=>reject(Error(e.message+' at '+e.lineno));
 async function next(results){
  const rows=await window.nextBatch(results);
  if(!rows.length){w.terminate();return resolve()}
  w.postMessage({rows,danica});
 }
 w.onmessage=e=>{if(e.data.error)return reject(Error(e.data.error));next(e.data.records).catch(reject)};
 next([]).catch(reject);
 })));
},[source,tm.danica]);
console.log('Finished',done,(Date.now()-t0)/1000);
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
