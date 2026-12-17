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
 const warm=new Map(PRECALC.map(([key,dps,axis])=>[key,[dps,axis]]));
 const available=!!$('local-lib').textContent&&typeof DecompressionStream!=='undefined';
 const fromScore=(plan,[value,flow])=>Planner.unpack(CATALOG,plan,value,flow,Solver.sigs);
 function prepare(input,base){
   if(base.error||input.budget<2)return null;
   const q=Planner.planQuery(CATALOG,input);
   // An enlarged simulation cache should not replace already complete table rankings.
   if(!q.count||q.count===base.results.length)return null;
   if(q.count<=warm.size && q.count<=3000){
     const ready=[];
     for(const plan of q.plans()){
       const record=warm.get(plan.join('/'));
       if(!record)break;
       ready.push(fromScore(plan,record));
     }
     if(ready.length===q.count)q.ready=ready;
   }
   return q;
 }
 function start(query,{onProgress,onComplete,onError}){
   let running=true,frame=null,channel=null,timer,debounce;
   const iterator=query.plans(),completed=[];
   function finish(){
     running=false;
     clearTimeout(timer);clearTimeout(debounce);
     channel?.port1.close();frame?.remove();
   }
   function fail(error){
     if(!running)return;
     finish();console.warn('离线复算中断',error);onError();
   }
   function watchdog(){clearTimeout(timer);timer=setTimeout(()=>fail('计算超时'),45000)}
   function boot(){
     if(!running)return;
     const pipe=new MessageChannel();channel=pipe;
     frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.hidden=true;
     frame.setAttribute('aria-hidden','true');
     frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; connect-src 'none'"><script>(${sandboxBoot.toString()})();<\/script>`;
     let awaiting=[];
     const schedule=()=>{
       if(!running)return;
       if(completed.length===query.count){
         finish();onComplete(completed);return;
       }
       awaiting=[];
       while(awaiting.length<6){
         const next=iterator.next();
         if(next.done)break;
         const plan=next.value, key=plan.join('/');
         if(warm.has(key))completed.push(fromScore(plan,warm.get(key)));
         else awaiting.push(plan);
       }
       if(!awaiting.length){
         if(completed.length!==query.count)return fail('未能完成阵容枚举');
         finish();onComplete(completed);return;
       }
       watchdog();
       pipe.port1.postMessage({rows:awaiting.map(p=>Planner.job(CATALOG,p)),danica:CATALOG.danica});
     };
     pipe.port1.onmessage=({data})=>{
       if(!running)return;
       if(data?.error)return fail(data.error);
       if(data?.ready){schedule();return}
       if(!Array.isArray(data?.records)||data.records.length!==awaiting.length)return fail('返回数据不完整');
       for(let i=0;i<awaiting.length;i++){
         const plan=awaiting[i],r=data.records[i];
         if(!Array.isArray(r)||r[0]!==plan.join('/')||!Number.isSafeInteger(r[1])||r[1]<=0||!['','L','S'].includes(r[2]))return fail('计算结果无效');
         if(warm.size<6000)warm.set(r[0],[r[1],r[2]]);
         completed.push(fromScore(plan,[r[1],r[2]]));
       }
       onProgress(completed.length);schedule();
     };
     frame.onload=()=>{if(running)frame.contentWindow.postMessage($('local-lib').textContent,'*',[pipe.port2])};
     watchdog();document.body.append(frame);
   }
   debounce=setTimeout(boot,230);
   return finish;
 }
 return {available,prepare,start};
})();
