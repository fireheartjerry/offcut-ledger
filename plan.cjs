#!/usr/bin/env node
'use strict';
// Terminal interface to the same planner and ledger as index.html.
const {solve,csv}=require('./engine.js');
const args=process.argv.slice(2);
const views=['compare','first','exact','ledger','limits','csv'];
const defaults={stock:'990',kerf:'3',keep:'150',mode:'per',cuts:'585,490,290,195,195,195'};
function options(args){
 const view=args.shift()||'compare';
 if(!views.includes(view))throw new Error('Choose a view: '+views.join(', '));
 const opts={...defaults}, seen=new Set();
 while(args.length){
  const key=args.shift();
  if(!key.startsWith('--')||!Object.hasOwn(defaults,key.slice(2))||!args.length||seen.has(key))
   throw new Error('Expected one value per option: --stock --kerf --keep --mode --cuts');
  seen.add(key);opts[key.slice(2)]=args.shift();
 }
 return {view,input:{length:opts.stock,kerf:opts.kerf,minKeep:opts.keep,mode:opts.mode,cuts:opts.cuts}};
}
const log=console.log;
const pad=(x,n=6)=>String(x).padStart(n);
function render({view,input}){
 const job=solve(input), {first,best,avoided,lower,ceiling,m}=job;
 if(view==='csv'){process.stdout.write(csv(job));return;}
 log('ORDER   '+m.L+' mm stock    /    '+m.K+' mm '+(m.mode==='per'?'per piece':'between pieces only')+'    /    keep from '+m.T+' mm');
 log('PARTS   '+m.pieces.map(p=>p.size).join('   ')+' mm');
 log('');
 function maps(plan,title) {
  log(title+'   /   '+plan.rows.length+' board'+(plan.rows.length===1?'':'s')+'   /   '+plan.total+' mm opened');
  plan.rows.forEach((row,i)=>{
   const parts=row.parts.map(p=>'P'+p.id+':'+p.size).join('  ');
   log('B'+(i+1)+'   '+parts.padEnd(28)+'  +'+pad(row.kerf,3)+' kerf    '+pad(row.remainder,4)+' left'+(row.keep?'  *':''));
   // Sample bins at their centres. Exact values are always printed above.
   const cells=[];let x=0;
   row.parts.forEach((p,j)=>{
    cells.push([x+=p.size,'█']);
    if(m.mode==='per'||j<row.parts.length-1)cells.push([x+=m.K,'│']);
   });
   cells.push([m.L,row.keep?'▒':'·']);
   log('     '+Array.from({length:56},(_,j)=>cells.find(([end])=>end>(j+.5)*m.L/56)[1]).join(''));
  });
  log('     █ part    │ kerf    · short    ▒ keep candidate    (approx.)');
 }
 if(view==='first')maps(first,'FIRST FIT DECREASING');
 if(view==='exact')maps(best,'EXACT MINIMUM');
 if(view==='ledger'){
  const pair=(title,a,b)=>log(title.padEnd(24)+pad(a,12)+pad(b,14));
  pair('MATERIAL  /  mm','FIRST FIT','EXACT');
  for(const [key,name] of [['built','Finished parts'],['lost','Kerf allowance'],['short','Short ends'],['keep','Keep candidates'],['total','Total stock opened']])
   pair(name,first[key],best[key]);
  log('');log('Kerf + short ends, first fit minus exact: '+(first.lost+first.short-best.lost-best.short)+' mm');
 }
 if(view==='compare'){
  log('FIRST FIT DECREASING     '+first.rows.length+' board(s)     '+pad(first.total)+' mm opened');
  log('EXACT MINIMUM            '+best.rows.length+' board(s)     '+pad(best.total)+' mm opened');
  log('');
  log('Same finished output     '+best.built+' mm');
  log('Stock left unopened      '+avoided*m.L+' mm');
  log('Checked all '+m.pieces.length+' part IDs and the balance on every board.');
 }
 if(view==='limits'){
  log('Combined length bound       '+lower+' board(s)');
  log('Exact minimum               '+best.rows.length+' board(s)');
  log('Subsets considered          '+(2**m.pieces.length));
  log('');
  log('Largest supported kerf within this board budget: '+ceiling+' mm');
  if(ceiling<100)log('At '+(ceiling+1)+' mm, the current board budget no longer works.');
 }
 if(m.mode==='between')log('CAUTION  No final separation allowed for. Check end cuts.');
}
try{render(options(args));}catch(e){console.error('ORDER REJECTED');console.error(e.message);process.exitCode=1;}
