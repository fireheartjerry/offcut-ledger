/* Offcut Ledger R2 • deterministic 1D packing, no network or dependencies. */
(function(root) {
  "use strict";
  const MAX = 16;
  function integer(raw, label, low, high) {
    if (!['string','number'].includes(typeof raw) || !/^[0-9]+$/.test(String(raw).trim()))
      throw new Error(label + ' needs a whole number of millimetres.');
    const n = Number(raw);
    if (!Number.isSafeInteger(n) || n < low || n > high)
      throw new Error(label + ' must be ' + low + '–' + high + ' mm.');
    return n;
  }
  function parse({length, kerf, minKeep, mode, cuts}) {
    const L = integer(length,'Stock length',1,1000000);
    const K = integer(kerf,'Kerf',0,100);
    const T = integer(minKeep,'Keep threshold',1,1000000);
    if (!['per','between'].includes(mode)) throw new Error('Choose a kerf convention.');
    if (typeof cuts !== 'string' || cuts.length > 1000 || !cuts.trim()) throw new Error('Enter 1–16 pieces, separated by commas or line breaks.');
    const parts = cuts.trim().split(/,|\r?\n/);
    if (parts.length > MAX) throw new Error('Split the job into lists of at most 16 pieces.');
    const pieces = parts.map((s,i) => {
      const size = integer(s, 'Piece ' + (i+1),1,1000000);
      if (size + (mode==='per' ? K : 0) > L)
        throw new Error('Piece ' + (i+1) + ' (' + size + ' mm) exceeds the stock length' + (mode==='per'?' with its kerf allowance.':'.'));
      return {id:i+1, size};
    });
    return {L,K,T,mode,pieces};
  }
  const capacity = (m,k) => m.L + (m.mode==='between' ? k : 0);
  const weight = (p,k) => p.size+k;
  function greedy(m) {
    const bins = [];
    for (const p of m.pieces.slice().sort((a,b)=> b.size-a.size || a.id-b.id)) {
      let target = bins.find(b => b.free >= weight(p,m.K));
      if (!target) {
        target={free:capacity(m,m.K), parts:[]};
        bins.push(target);
      }
      target.parts.push(p); target.free-=weight(p,m.K);
    }
    return bins.map(b=>b.parts);
  }
  // For every subset keep the lexicographically smallest (boards, last-board fill).
  // Appending an item preserves this ordering, including when a board must open.
  function optimum(m, k=m.K, reconstruct=true) {
    const {pieces}=m, n=pieces.length, limit=capacity(m,k), count=1<<n;
    const w=pieces.map(p=>weight(p,k));
    if (w.some(size=>size>limit)) return Infinity;
    const boards=new Uint8Array(count), fill=new Uint32Array(count);
    const last=reconstruct ? new Uint8Array(count) : null;
    for (let mask=1;mask<count;mask++) {
      let minBoards=255, minFill=Infinity, chosen=0;
      for (let bits=mask; bits; bits &= bits-1) {
        const bit=bits & -bits, i=31-Math.clz32(bit), prev=mask^bit;
        const proposed=fill[prev]+w[i];
        const fresh=prev===0 || proposed>limit;
        const b=boards[prev]+(fresh?1:0), f=fresh?w[i]:proposed;
        if (b<minBoards || (b===minBoards && f<minFill)) {
          minBoards=b; minFill=f; chosen=i;
        }
      }
      boards[mask]=minBoards; fill[mask]=minFill;
      if (last) last[mask]=chosen;
    }
    if (!reconstruct) return boards[count-1];
    const bins=Array.from({length:boards[count-1]},()=>[]);
    for (let mask=count-1;mask;) {
      const i=last[mask]; bins[boards[mask]-1].push(pieces[i]); mask^=1<<i;
    }
    return bins.map(bin=>bin.sort((a,b)=>b.size-a.size||a.id-b.id));
  }
  function audit(m,bins) {
    const seen = new Set();
    const rows=bins.map(parts=>{
      if (!parts.length) throw new Error('Empty board.');
      for (const p of parts) {
        if (seen.has(p.id) || m.pieces[p.id-1]?.size!==p.size) throw new Error('Invalid piece assignment.');
        seen.add(p.id);
      }
      const product=parts.reduce((n,p)=>n+p.size,0);
      const kerf=m.K*(parts.length-(m.mode==='between'?1:0));
      const remainder=m.L-product-kerf;
      if (remainder<0) throw new Error('Overfilled board.');
      return {parts,product,kerf,remainder,keep:remainder>=m.T};
    });
    if (seen.size!==m.pieces.length) throw new Error('Missing piece.');
    const sum=fn=>rows.reduce((s,r)=>s+fn(r),0);
    const total=rows.length*m.L, built=sum(r=>r.product), lost=sum(r=>r.kerf);
    const keep=sum(r=>r.keep?r.remainder:0), short=sum(r=>r.keep?0:r.remainder);
    if (built+lost+keep+short!==total) throw new Error('Balance mismatch.');
    return {rows,total,built,lost,keep,short};
  }
  function solve(input) {
    const m=parse(input);
    const first=audit(m,greedy(m)), best=audit(m,optimum(m));
    const avoided=first.rows.length-best.rows.length;
    // Largest integer kerf in the supported range preserving this board budget.
    let lo=m.K, hi=101;
    while (lo+1<hi) {
      const k=(lo+hi)>>1;
      if (optimum(m,k,false)<=best.rows.length) lo=k; else hi=k;
    }
    const lower=Math.ceil((best.built+m.pieces.length*m.K)/capacity(m,m.K));
    return {m,first,best,avoided,lower,ceiling:lo};
  }
  function csv({m,first,best}) {
    const rows=[['plan','board','stock_mm','part_ids','lengths_mm','finished_mm','kerf_mode','kerf_width_mm','kerf_total_mm','remainder_mm','threshold_mm','classification']];
    for (const [key,set] of [['FFD',first],['Exact',best]]) set.rows.forEach((r,i)=>
      rows.push([key,i+1,m.L,r.parts.map(p=>'P'+p.id).join(' '),r.parts.map(p=>p.size).join(' '),
        r.product,m.mode,m.K,r.kerf,r.remainder,m.T,r.keep?'candidate':'short']));
    return rows.map(row=>row.join(',')).join('\r\n')+'\r\n';
  }
  const api={parse,solve,csv,optimum,greedy,audit};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.Offcut=api;
})(typeof globalThis!=='undefined'?globalThis:this);
