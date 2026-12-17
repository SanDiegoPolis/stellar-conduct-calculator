'use strict';
const fs=require('node:fs');
const T=require('./templates.json'),S=require('./solver'),E=require('./equipment'),R=require('./ranking');
const optimizer=E.create(T,require('./gear.json'),require('./measurements.json').concat(require('./refines.json')),
 require('./simulations.json').concat(require('./yae.json'),require('./anchors.json')),require('./verified.json'),require('./accuracy').create(require('./calibration.json'),null,'demo',require('./extended.json')));
const stock=S.decode(require('./data.json'));
const out={count:{},rows:[]};
for(const n of [5,9,14,21,35]){
 const state=S.initial(n),task=R.prepare(T,optimizer,stock,state);
 const sweep=R.sweep(task,optimizer,state);
 sweep.step(Infinity);
 out.count[n]=task.q.count;
 const top=sweep.finish().results[0];
 out.rows.push(top);
 console.log(n,task.q.count,top.dps,top.members.map(m=>S.names[m.id]+' '+m.weapon).join(' / '));
}
fs.writeFileSync('demos.json',JSON.stringify(out)+'\n');
