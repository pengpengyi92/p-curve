"use strict";
// Display native observations only. Line segments are guides, not extra quotes.
const esc = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = (x,d=3) => x == null ? "—" : Number(x).toFixed(d);
const pct = n => n == null ? "—" : fmt(n)+"%";
const bp = n => n == null ? "—" : (n>0?"+":"")+fmt(n,1)+" bp";
const label = x => x<1 ? +(x*12).toFixed(2)+"M" : +x.toFixed(3)+"Y";
const byTerm = (a,b)=>a-b;

function saveFile(name, blob) {
  const link = document.createElement("a");
  link.download=name;
  link.href=URL.createObjectURL(blob);
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),15000);
}

function terms(lines) {
  return [...new Set(lines.flatMap(m=>m.nodes.map(n=>n.years)))].sort(byTerm);
}

function drawChart(box, series, axis, limit) {
  const w=box.clientWidth, h=box.clientHeight;
  if (!w || !h) return;
  const lines=series.map(m=>({...m,nodes:m.nodes.filter(n=>n.years<=limit)}));
  const xs=terms(lines);
  const vals=lines.flatMap(m=>m.nodes.map(n=>n.yield_pct)).filter(v=>v!=null);
  if(!vals.length) {box.innerHTML='<p class="text">No published nodes in this range.</p>';return;}
  const styles=getComputedStyle(document.documentElement);
  const css=name=>styles.getPropertyValue("--"+name).trim();
  const muted=css("sub"),rule=css("rule"),paper=css("base");
  const color=m=>m.color.startsWith("var")?styles.getPropertyValue(m.color.slice(4,-1)).trim():m.color;
  const left=47, right=w-17, top=21, end=h-31;
  const tx=x=>axis==="Linear"?x:Math.sqrt(x);
  const X=t=>left+(right-left)*tx(t)/tx(limit);
  const diff=Math.max(0.02,Math.max(...vals)-Math.min(...vals));
  const rough=diff/Math.max(3,Math.min(8,Math.floor(h/44)));
  const power=10**Math.floor(Math.log10(rough));
  const step=[1,2,2.5,5,10].find(n=>n*power>=rough)*power;
  const lo=Math.floor((Math.min(...vals)-step*.24)/step)*step;
  const hi=Math.ceil((Math.max(...vals)+step*.24)/step)*step;
  const Y=v=>end-(end-top)*(v-lo)/(hi-lo);
  const stroke=(a,b,c,d,dash="")=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${rule}" stroke-dasharray="${dash||'none'}"/>`;
  const text=(x,y,t,anchor="middle")=>`<text fill="${muted}" x="${x}" y="${y}" text-anchor="${anchor}">${esc(t)}</text>`;
  let parts=`<rect width="100%" height="100%" fill="${paper}"/>`;
  for(let j=0;j<=Math.round((hi-lo)/step);j++){
    const v=lo+j*step, y=Y(v);
    parts+=stroke(left,y,right,y)+text(left-8,y+4,fmt(v,step<.01?3:2),"end");
  }
  const ticks=[.25,.5,1,2,3,5,7,10,15,20,25,30,40,50,60,80,100].filter(x=>x<limit);
  let last=0;
  for(const x of [...ticks,limit]){
    const xx=X(x);
    if(x!==limit&&(xx-last<39||right-xx<38))continue;
    parts+=stroke(xx,top,xx,end,"3 4")+text(xx,h-9,label(x));
    last=xx;
  }
  parts+=text(4,11,"Yield %","start");
  for(const m of lines){
    let connected=false, path="", dots="";
    for(const n of m.nodes){
      if(n.yield_pct==null){connected=false;continue;}
      const x=X(n.years),y=Y(n.yield_pct),c=color(m);
      path+=(connected?"L":"M")+x+","+y+" ";
      connected=true;
      const marker=m.nodes.length<45||Number.isInteger(n.years);
      if(marker) dots+=m.isolated
        ? `<path d="M${x},${y-5}l5,5 -5,5 -5,-5Z" fill="${c}" stroke="${paper}"/>`
        : `<circle cx="${x}" cy="${y}" r="${m.nodes.length>45?2.5:3.5}" fill="${c}" stroke="${paper}" stroke-width="1.3"/>`;
    }
    if(!m.isolated)parts+=`<path fill="none" stroke="${color(m)}" stroke-width="2.4" stroke-linejoin="round" d="${path}"/>`;
    parts+=dots;
  }
  box.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" role="img" tabindex="0" aria-label="Yield percent by maturity, ${esc(axis)} axis" font-family="Consolas,monospace" font-size="11" viewBox="0 0 ${w} ${h}">${parts}<g class="guide"/></svg><div class="tip" hidden></div>`;
  const svg=box.firstElementChild, tip=box.lastElementChild, guide=svg.querySelector(".guide");
  let pos=0;
  function show(t){
    const x=X(t);
    guide.innerHTML=`<line x1="${x}" x2="${x}" y1="${top}" y2="${end}" stroke="${muted}" stroke-dasharray="3 3"/>`;
    tip.innerHTML="<b>"+label(t)+"</b>"+lines.map(m=>{
      const n=m.nodes.find(n=>n.years===t);
      if(n?.yield_pct!=null)guide.innerHTML+=`<circle cx="${x}" cy="${Y(n.yield_pct)}" r="5" fill="${paper}" stroke="${color(m)}" stroke-width="2"/>`;
      return `<div class="pair"><span style="color:${color(m)}">${esc(m.tag)}</span>${pct(n?.yield_pct)}</div>`;
    }).join("");
    tip.hidden=false;
    tip.style.left=Math.max(0,x+tip.offsetWidth+12>w?x-tip.offsetWidth-12:x+12)+"px";
    tip.style.top=top+"px";
  }
  svg.onpointermove=e=>{
    const px=e.clientX-svg.getBoundingClientRect().left;
    pos=xs.reduce((a,t,i)=>Math.abs(X(t)-px)<Math.abs(X(xs[a])-px)?i:a,0);
    show(xs[pos]);
  };
  svg.onpointerleave=svg.onblur=()=>{tip.hidden=true;guide.innerHTML=""};
  svg.onkeydown=e=>{
    if(["ArrowLeft","ArrowRight"].includes(e.key)){
      e.preventDefault();
      pos=Math.max(0,Math.min(xs.length-1,pos+(e.key==="ArrowRight"?1:-1)));
      show(xs[pos]);
    }
    if(e.key==="Escape")svg.onblur();
  };
  box.exportChart=kind=>{
    const width=Math.max(740,w), offset=52+lines.length*20;
    const legend=lines.map((m,i)=>`<text x="18" y="${50+i*20}" font-size="13" fill="${color(m)}">${esc(m.name+" | "+m.kind+" | "+m.market_date+" | "+m.source)}</text>`).join("");
    const height=offset+h+38;
    const xml=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Arial,sans-serif" fill="${css('ink')}"><rect width="100%" height="100%" fill="${paper}"/><text x="18" y="25">P-Curve Research IDE | ${esc(axis)} maturity axis</text>${legend}<g transform="translate(${(width-w)/2} ${offset})" font-family="monospace" font-size="11">${parts}</g><text x="18" y="${height-11}" font-size="12">Author: pengyi · Visual guides only · Different dates and conventions · See source records for rights</text></svg>`;
    const file=new Blob([xml],{type:"image/svg+xml;charset=utf-8"});
    if(kind==="svg")return saveFile("p-curve.svg",file);
    const img=new Image();
    img.onload=()=>{
      const canvas=document.createElement("canvas");
      canvas.width=width*2;canvas.height=height*2;
      const ctx=canvas.getContext("2d");
      ctx.scale(2,2);ctx.drawImage(img,0,0);
      URL.revokeObjectURL(img.src);
      canvas.toBlob(blob=>saveFile("p-curve.png",blob));
    };
    img.src=URL.createObjectURL(file);
  };
}
