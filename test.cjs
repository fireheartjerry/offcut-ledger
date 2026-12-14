'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {solve,parse,audit,greedy,optimum,csv}=require('./engine.js');
const base={length:'990',kerf:'3',mode:'per',minKeep:'150',cuts:'585, 490, 290, 195, 195, 195'};
test('default: lower bound is met, unopened stock is not landfill savings',()=>{
 const {first,best,ceiling,avoided,lower}=solve(base);
 assert.deepEqual([first.rows.length,best.rows.length,avoided,lower,ceiling],[3,2,1,2,5]);
 assert.deepEqual([best.built,best.lost,best.short,best.keep],[1950,18,12,0]);
 assert.equal(first.keep,795-3); assert.equal(first.total,2970);
 assert.equal(solve({...base,kerf:15}).avoided,0);
 assert.equal(solve({...base,kerf:6,mode:'between'}).best.total,1980);
});
test('tight fit: volume alone understates number of boards',()=>{
 const r=solve({...base,length:1000,kerf:2,cuts:'501,501,501'});
 assert.deepEqual([r.lower,r.best.rows.length],[2,3]);
});
test('invalid and stale input, conflicting kerf conventions and edge conditions',()=>{
 for(const bad of ['',',','0','3,,4','1.0','1e2','-3','300,','1000','1\n\n2','1<br>2','0x11',Array(17).fill(5).join(',')])
   assert.throws(()=>solve({...base,cuts:bad}));
 for(const k of ['','-1','1.5','+1',101,Infinity,{},false]) assert.throws(()=>solve({...base,kerf:k}));
 for(const patch of [{length:0},{length:1e7},{minKeep:0},{mode:'x'},{cuts:'990'}])assert.throws(()=>solve({...base,...patch}));
 assert.equal(solve({...base,cuts:'990',mode:'between'}).best.short,0);
 assert.equal(solve({...base,cuts:'990',kerf:0}).best.short,0);
 assert.equal(solve({...base,cuts:'987'}).ceiling,3);
 assert.equal(solve({...base,cuts:'837'}).best.keep,150);
 assert.equal(solve({...base,cuts:'837',minKeep:151}).best.keep,0);
 assert.equal(solve({...base,cuts:'  1\r\n 12, 8   '}).best.built,21);
});
test('audit rejects duplicated, missing and overflowing pieces',()=>{
 const m=parse(base);const p=m.pieces;
 for(const bins of [[p],[[p[0],p[0]]],[[p[0]]],[[]]]) assert.throws(()=>audit(m,bins));
});
test('CSV includes each board, its own part IDs and allowance',()=>{
 const lines=csv(solve(base)).trim().split('\r\n');
 assert.equal(lines.length,6); for(const l of lines)assert.equal(l.split(',').length,12);
 assert.equal(lines.filter(l=>l.startsWith('Exact')).length,2);
});
test('16 pieces and large stock stay within bounds',()=>{
 const c=solve({...base,cuts:Array(16).fill(499999).join(','),length:1000000,kerf:1});
 assert.equal(c.best.total,8e6); assert.equal(c.ceiling,1);
});
// Independent restricted-growth enumeration of set partitions. No bit masks,
// packing transforms, pruning heuristics or solver calls inside this oracle.
function partition(target,k,mode,list){
 let best=Infinity;
 function put(i,groups) {
  if(i===list.length){best=Math.min(best,groups.length);return;}
  for(let j=0;j<=groups.length;j++){
   const existing=groups[j]||[], g=[...existing,list[i]];
   if(g.reduce((s,p)=>s+p,0)+k*(g.length-(mode==='between'?1:0))>target)continue;
   const next=groups.slice(); next[j]=g; put(i+1,next);
  }
 }
 put(0,[]);return best;
}
test('480 independent partition comparisons + kerf boundaries',()=>{
 let seed=7235;
 function random(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed*n/4294967296);}
 for(let i=0;i<480;i++) {
  const length=10+random(61),kerf=random(6),mode=i%2?'per':'between';
  const list=Array.from({length:1+random(8)},()=>1+random(length-kerf));
  const input={...base,length,kerf,mode,cuts:list.join(',')};
  const {m,best,first,ceiling}=solve(input);
  assert.equal(best.rows.length,partition(length,kerf,mode,list),JSON.stringify(input));
  assert.ok(best.rows.length<=first.rows.length);
  assert.equal(best.built,list.reduce((x,y)=>x+y,0));
  assert.equal(best.rows.length,partition(length,ceiling,mode,list));
  if(ceiling<100)assert.ok(partition(length,ceiling+1,mode,list)>best.rows.length);
  assert.equal(best.rows.length,solve({...input,cuts:list.reverse().join(',')}).best.rows.length);
 }
});
test('CLI and browser engine agree on defaults, overrides, export and errors',()=>{
 const {spawnSync}=require('node:child_process');
 const cmd=(...a)=>spawnSync(process.execPath,[require.resolve('./plan.cjs'),...a],{encoding:'utf8'});
 assert.equal(cmd('csv').stdout,csv(solve(base)));
 assert.match(cmd('exact').stdout,/P2:490  P3:290  P6:195/);
 assert.match(cmd('limits','--kerf','6','--mode','between').stdout,/Exact minimum +2 board/);
 assert.match(cmd('compare','--stock','1000','--cuts','501,501,501').stdout,/EXACT MINIMUM +3 board/);
 for(const args of [['--kerf'],['--cuts','1001'],['--kerf','2','--kerf','3'],['--mode','bad']]){
  const r=cmd('compare',...args);assert.equal(r.status,1);assert.equal(r.stdout,'');assert.match(r.stderr,/ORDER REJECTED/);
 }
});
