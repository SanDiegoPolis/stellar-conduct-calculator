'use strict';
// Replay numerical samples against the offline 7.3 public calculator snapshot.
// Outputs go to .cache/replay only. The source datasets remain unchanged.
const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const tm=require('./templates.json'),gear=require('./gear.json'),planner=require('./planner');
const root='.cache/replay';
const engine=z.gunzipSync(fs.readFileSync('.cache/engine.gz'));
if(crypto.createHash('sha256').update(engine).digest('hex')!=='f52ac56a836c57641fdfd8211755d6bae4483993ee72eafd31234239ba9a7c7c')throw Error('Unexpected public engine build');
const sim=fs.readFileSync('worker.js','utf8')
 .replace('return [r.total/b.setup.duration,flow];','return [r.total/b.setup.duration,flow,slots.map(([n])=>Math.round((r.byCharacter[n]||0)/b.setup.duration))];')
 .replace("toUpperCase()[0]:''","toUpperCase()[0]:'',a[2]");
const source=engine.toString()+';\n'+sim;
function job(key){
 const [id,gearPart]=key.split('@');
 const entries=id.split('/');
 if(entries.length===5)return {...planner.job(tm,entries.map(Number),gearPart?gearPart.split('/').map(Number):null,gear.items),idx:key};
 const ti=Number(entries[0]),c=Number(entries[1]),pos=Number(entries[3]),change=Number(entries[4]),con=Number(entries[5]),r=Number(entries[6]);
 const {tid,slots}=tm.teams[ti];
 return {tid,idx:key,lead:[0,1,4].indexOf(slots[0][0]),slots:slots.map(([i,n,w,_,ref,,set],j)=>{
  const cons=j===pos&&con>=0?con:i===11?1:i>=5?6:c;
  return [n,cons,j===pos&&change?change:w,j===pos&&change?(r||gear.items[change][2]):ref,set]
 })};
}
const groups=[['measurements','trial5'],['yae','yae5'],['anchors','extra5'],['verified','equip5']];
(async()=>{
 const full=process.argv.includes('--full');
 fs.mkdirSync(root,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true,chromiumSandbox:true});
 try{
  const page=await browser.newPage();
  await page.route('**/*',r=>r.abort());
  for(const [name,dest] of groups){
    const samples=require('./'+name+'.json');
    const chosen=full?samples:[samples[0],samples[Math.floor(samples.length/2)],samples.at(-1)];
    const rows=chosen.map(([k])=>job(k));
    const measured=await page.evaluate(async([source,list,danica])=>{
      const w=new Worker(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
      return new Promise((resolve,reject)=>{
        const scores=[];
        const next=()=>{if(!list.length){w.terminate();resolve(scores);return}w.postMessage({rows:list.splice(0,15),danica})};
        w.onerror=e=>reject(Error(e.message));
        w.onmessage=e=>{if(e.data.error){reject(Error(e.data.error));return}scores.push(...e.data.records);next()};
        next();
      });
    },[source,rows,tm.danica]);
    const normalized=name==='verified'?measured.map(([k,v,a])=>[k,[v,a]]):measured;
    const changed=chosen.filter((s,i)=>JSON.stringify(s)!==JSON.stringify(normalized[i]));
    console.log(name,measured.length,'records, changed:',changed.length);
    if(changed.length)process.exitCode=1;
    if(full)fs.writeFileSync(root+'/'+dest+'.ndjson',measured.map(s=>JSON.stringify(s)).join('\n')+'\n');
  }
  if(full)fs.copyFileSync('gear.json',root+'/gear.json');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
