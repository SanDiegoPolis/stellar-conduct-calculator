'use strict';
// Only messages containing plan IDs, sets and talents enter the offline calculation sandbox.
// The frame has an opaque origin and its worker inherits a no-network CSP.
function sandboxBoot(){
  window.addEventListener('message',async event=>{
    if(event.source!==parent||!event.ports[0])return;
    const port=event.ports[0];
    const fail=e=>port.postMessage({error:e?.message||'无法启动本地计算模块'});
    try{
      const raw=Uint8Array.from(atob(event.data),ch=>ch.charCodeAt(0));
      const js=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
      const worker=new Worker(url);
      worker.onmessage=e=>port.postMessage(e.data);
      worker.onerror=fail;
      port.onmessage=e=>worker.postMessage(e.data);
      port.postMessage({ready:true});
    }catch(e){fail(e)}
  },{once:true});
}

const Supplement=(()=>{
 const available=!!$('local-lib').textContent&&typeof DecompressionStream!=='undefined';
 const memo=new Map(CHECKED);
 const cache=k=>accuracy.read(k)||memo.get(k);
 function start(jobs,{onProgress,onComplete,onError}){
   let running=true,frame=null,pipe=null,timer,buffer=[],sent=0;
   const iterator=jobs[Symbol.iterator]();
   function stop(){
     running=false; clearTimeout(timer);pipe?.port1.close();frame?.remove();
   }
   function fail(e){if(running){stop();console.warn('离线精算中断',e);onError()}}
   const watchdog=()=>{clearTimeout(timer);timer=setTimeout(()=>fail('计算超时'),60000)};
   function schedule(){
     if(!running)return;
     buffer=[];
     let count=0;
     while(buffer.length<6){
       const {done,value}=iterator.next();
       if(done)break;
       const hit=cache(value.job.idx);
       if(!hit){buffer.push(value);continue}
       value.accept(hit);sent++;
       if(++count>=1000)break;
     }
     onProgress(sent);
     if(!buffer.length){
       if(count>=1000){setTimeout(schedule,0);return}
       stop();onComplete();return;
     }
     watchdog();pipe.port1.postMessage({rows:buffer.map(v=>v.job),danica:CATALOG.danica});
   }
   function boot(){
     pipe=new MessageChannel();
     frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.hidden=true;
     frame.setAttribute('aria-hidden','true');
     frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; connect-src 'none'"><script>(${sandboxBoot.toString()})();<\/script>`;
     pipe.port1.onmessage=({data})=>{
       if(!running)return;
       if(data?.error)return fail(data.error);
       if(data?.ready){schedule();return}
       if(!Array.isArray(data?.records)||data.records.length!==buffer.length)return fail('记录缺失');
       for(let i=0;i<buffer.length;i++){
         const r=data.records[i];
         if(!Array.isArray(r)||r[0]!==buffer[i].job.idx||!Number.isSafeInteger(r[1])||r[1]<=0||!['','L','S'].includes(r[2]))return fail('数值异常');
         const pair=[r[1],r[2]];
         if(memo.size>=40000)memo.delete(memo.keys().next().value);
         memo.set(r[0],pair);
         buffer[i].accept(pair);sent++;
       }
       schedule();
     };
     frame.onload=()=>{if(running)frame.contentWindow.postMessage($('local-lib').textContent,'*',[pipe.port2])};
     watchdog();document.body.append(frame);
   }
   timer=setTimeout(boot,10);
   return stop;
 }
 // For every plan evaluate the full Cartesian product. No pruning based on the fast estimate.
 function* enumerate(opt,plans,no5,record,inspect=null){
   for(const plan of plans){
     const ids=opt.combinations(plan,no5).ids;
     let best=null,n=0,first=Infinity;
     for(const [ordinal,weapons] of ids.entries()){
       yield {job:opt.exactJob(plan,weapons),accept([dps,axis]){
         if(inspect)inspect(weapons,dps,axis);
         if(!best||dps>best.dps||(dps===best.dps&&ordinal<first)){
           best=opt.equip(plan,weapons,dps,axis,'exact');first=ordinal;
         }
         if(++n===ids.length)record(best,n);
       }};
     }
   }
 }
 // Replay just the current recommended loadout of every configuration.
 function* checkAll(opt,task,record){
   for(const plan of task.q.plans()){
     const row=task.score(plan);
     const count=opt.combinations(plan,task.no5).ids.length;
     if(row.method!=='fast'){record(row,count);continue}
     const job=opt.exactJob(plan,row.gear);
     yield {job,accept([dps,axis]){
       accuracy.remember(job.idx,dps,axis);
       const checked=opt.equip(plan,row.gear,dps,axis,count===1?'exact':'checked');
       checked.estimate=row.dps;record(checked,count);
     }};
   }
 }
 return {available,start,enumerate,checkAll};
})();
