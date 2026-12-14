'use strict';
const $=id=>document.getElementById(id);
const fields=['length','kerf','mode','cuts','minKeep'];
const example={length:'990',kerf:'3',mode:'per',cuts:'585, 490, 290, 195, 195, 195',minKeep:'150'};
const amount=n=>n.toLocaleString('en-CA');
const boards=n=>n+' board'+(n===1?'':'s');
const input=()=>Object.fromEntries(fields.map(f=>[f,$(f).value]));
let result;
function showMap(target,title,set,m){
  const container=$(target);
  // Only integer values from the validated engine and fixed labels reach the markup.
  const track=(kind,size,text='')=>'<span class="'+kind+'" style="width:'+100*size/m.L+'%">'+(size/m.L>=0.17 && String(text).length<=4?text:'')+'</span>';
  container.innerHTML='<h3>'+title+' <span>· '+boards(set.rows.length)+'</span></h3>'+set.rows.map((row,i)=>{
    const strip=row.parts.map((p,j)=>track('part p'+((p.id-1)%4),p.size,p.size)+
      (m.mode==='per'||j<row.parts.length-1?track('gap',m.K):'')).join('')+
      track(row.keep?'kept':'short',row.remainder);
    return '<div class="board"><div class="track" aria-hidden="true">'+strip+'</div><p><b>B'+(i+1)+'</b> · '+row.parts.map(p=>'P'+p.id+': '+p.size).join(' + ')+' · '+row.kerf+' kerf · '+row.remainder+' left'+ (row.keep?' (keep candidate)':'')+'</p></div>';
  }).join('');
}
function render(){
  const {m,first,best,avoided,lower,ceiling}=result;
  const a=first.rows.length,b=best.rows.length;
  $('job').textContent=m.pieces.length+' piece'+(m.pieces.length===1?'':'s')+' / '+m.L+' mm stock / '+m.K+' mm kerf';
  $('outcome').textContent=avoided?boards(a)+' down to '+b+'.':'Both plans need '+boards(b)+'.';
  $('shelf').textContent=amount(avoided*m.L);
  $('summary').textContent=amount(best.built)+' mm of finished parts in either plan. '+(avoided?'The exact layout opens '+avoided+' fewer.':'First fit already meets the minimum.');
  showMap('exact','Exact minimum',best,m);
  showMap('baseline','First fit decreasing',first,m);
  $('accounts').innerHTML=[['Finished parts','built'],['Kerf allowance','lost'],['Keep ≥ '+m.T+' mm','keep'],['Short ends','short'],['Stock opened','total']].map(([t,k])=>'<tr><th scope="row">'+t+'</th><td>'+amount(first[k])+'</td><td>'+amount(best[k])+'</td></tr>').join('');
  const delta=best.short+best.lost-first.short-first.lost;
  $('tradeoff').textContent='Kerf + short ends: '+(delta===0?'no change.':amount(Math.abs(delta))+' mm '+(delta>0?'more':'less')+' in the exact plan.')+' Unopened length is not a measured waste reduction.';
  $('margin').textContent=ceiling===100?'No increase in board count through the 100 mm kerf limit.':'With this list, '+boards(b)+' still fit at '+ceiling+' mm kerf. At '+(ceiling+1)+' mm, that budget no longer works.';
  $('edge').hidden=ceiling===100;
  $('edge').textContent='Try '+(ceiling+1)+' mm kerf';
  $('proof').textContent='The length bound is ⌈('+best.built+' + '+m.pieces.length+' × '+m.K+') / '+(m.L+(m.mode==='between'?m.K:0))+'⌉ = '+lower+'. '+(b===lower?'The layout reaches this bound.':'The bound alone is too optimistic. The exhaustive subset solver needs '+boards(b)+'.')+' Checked '+amount(2**m.pieces.length)+' subsets including the empty set. '+(m.mode==='between'?'This convention credits one kerf per board.':'Each piece reserves its own kerf.');
  $('results').hidden=false; $('placeholder').hidden=true;
  $('announce').textContent=$('outcome').textContent+' '+$('summary').textContent;
}
function invalidate(){
  result=null; $('results').hidden=true; $('placeholder').hidden=false;
  $('error').textContent=''; $('announce').textContent='List edited. Compare again to update the maps.';
  $('kerfhelp').textContent=$('mode').value==='per'?'Reserve a cut after every part, including the last one.':'Planning only. No final trim is reserved; a separate end cut can use more stock.';
}
function compare(scroll=false){
  invalidate();
  try{result=Offcut.solve(input());render();}
  catch(err){$('error').textContent=err.message; $('announce').textContent='';return;}
  if(scroll && window.matchMedia('(max-width: 700px)').matches) $('results').scrollIntoView({block:'start'});
}
function set(data){for(const f of fields)$(f).value=data[f];compare(true);}
$('controls').addEventListener('submit',event=>{event.preventDefault();compare(true);});
for(const f of fields)$(f).addEventListener('input',invalidate);
$('mode').addEventListener('change',invalidate);
$('reset').onclick=()=>set(example);
$('wide').onclick=()=>set({...example,kerf:'15'});
$('tight').onclick=()=>set({...example,length:'1000',kerf:'2',cuts:'501, 501, 501',minKeep:'300'});
$('edge').onclick=()=>{if(result)set({...input(),kerf:String(result.ceiling+1)});};
$('print').onclick=()=>{if(result)window.print();};
$('export').onclick=()=>{
  if(!result)return;
  const url=URL.createObjectURL(new Blob([Offcut.csv(result)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url; a.download='offcut-ledger.csv';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
compare();
