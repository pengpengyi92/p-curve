"use strict";
const $=selector=>document.querySelector(selector);
const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const btn=(id,title,img,content="",attrs="")=>`<button type="button" data-action="${id}" aria-label="${esc(title)}" title="${esc(title)}" class="${content?"":"iconbtn"}" ${attrs}>${img?icon(img):""}${content}</button>`;
const option=(v,t,on)=>`<option value="${esc(v)}" ${on?"selected":""}>${esc(t)}</option>`;
const link=(u,t)=>`<a href="${esc(u)}" target="_blank" rel="noreferrer">${esc(t)} ${icon("ExternalLink")}</a>`;
const pair=(k,v)=>`<div class="pair"><dt>${k}</dt><dd>${v}</dd></div>`;
const table=(head,rows,cls="")=>`<div class="scroll"><table class="${cls}"><thead><tr>${head.map(h=>"<th>"+h+"</th>").join("")}</tr></thead><tbody>${rows.map(row=>"<tr>"+row.map(cell=>"<td>"+cell+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
const actions=()=>btn("svg","Export SVG","FileCode")+btn("png","Export PNG","Camera");
const pages={workspace:"Workspace",global:"Global Curves",history:"History",analytics:"Analytics",sources:"Data Sources",playground:"Playground",research:"Research"};
const markets={
  ust:["US Treasury","UST","Par","US Treasury","var(--us)"],
  ca:["Canada","CA","Zero","Bank of Canada","#57a9ff"],
  uk:["UK Gilts","UK","Par","Bank of England","#eb81bb"],
  euro_area_aaa:["Euro AAA","AAA","Zero","ECB","var(--eu)"],
  euro_area_all:["Euro All","EUR","Zero","ECB","#c6a360"],
  jgb:["Japan","JGB","Constant maturity","MOF Japan","var(--jp)"],
  sg:["Singapore","SG","Benchmark","MAS","#58bff1"],
  hk:["Hong Kong","HK","Tender","HK Government","#cd87f1"],
  kr:["South Korea","KR","Auction","MOEF Korea","#86bf61"],
  au:["Australia","AU","Nominal","RBA","#cf9679"],
  nz:["New Zealand","NZ","Tender","NZ Treasury","#58b5b7"],
  cgb:["China","CGB","Auction","MOF China","#ec6873"],
  mx:["Mexico","MX","Auction averages","Banxico","#8c9ed6"],
  br:["Brazil","BR","Retail","Tesouro","#ba9650"]
};
const groups={"Americas":["ust","ca"],Europe:["uk","euro_area_aaa","euro_area_all"],Asia:["jgb","sg","hk","kr"],Oceania:["au","nz"],"Emerging Markets":["cgb","mx","br"]};
const ids=Object.keys(markets);
const archive=window.CURVE_DATA;
const library=Object.fromEntries(ids.map(id=>[id,archive.records.filter(m=>m.id===id).map(m=>{
  const [name,code,kind,source,color]=markets[id];
  return {...m,name,code,kind,source,color,tag:code,isolated:["Tender","Auction","Auction averages","Retail"].includes(kind)};
}).sort((a,b)=>b.market_date.localeCompare(a.market_date)||b.retrieved_at.localeCompare(a.retrieved_at))]));
const storage="p-curve.ide.v3";
function load(key,initial){
  try{return JSON.parse(localStorage.getItem(storage+key))??initial;}catch{return initial;}
}
function save(key,val){
  try{localStorage.setItem(storage+key,JSON.stringify(val));return true;}catch{return false;}
}
const compact=matchMedia("(max-width:1020px)");
const shell=$("#shell"),main=$("#main");
const defaults=["ust","jgb","euro_area_aaa"];
let chosen=new Set(defaults),hidden=new Set(),focus="ust",indices={},previous=1;
let tab=0,fold=false,axis="Root",range=0,series=[],activeLimit=0,scenario=0;
let mode,observer,closed=new Set(),noteTimer;
function flash(t){$("#message").textContent=t;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$("#message").textContent="",4500);}
const current=id=>library[id][indices[id]||0];
const focused=()=>current(focus);
const dates=(id,idx)=>library[id].map((m,i)=>option(i,m.market_date,i===idx)).join("");
const shown=()=>[...chosen].filter(id=>!hidden.has(id)).map(current);
const tenor=(m,t)=>m.nodes.find(n=>n.years===t)?.yield_pct;
function slope(m,a,b){
  const x=tenor(m,a),y=tenor(m,b);
  return !m.isolated&&x!=null&&y!=null?(y-x)*100:null;
}
function active(id) {
  focus=id;
  chosen.add(id);
  hidden.delete(id);
  previous=indices[id]?0:1;
}
function toggle(id) {
  if(!chosen.has(id))active(id);
  else {
    if(chosen.size===1)return flash("Keep one curve selected");
    chosen.delete(id);hidden.delete(id);
    if(focus===id||!shown().length)active([...chosen][0]);
  }
}
function setSide(side,open){
  if(compact.matches&&open)shell.classList.add(side==="left"?"hide-right":"hide-left");
  shell.classList.toggle("hide-"+side,!open);
  if(open&&side==="right")inspector();
}
function layout(){
  for(const side of ["left","right"])setSide(side,!compact.matches);
}
function explorer(){
  const q=$("#search").value.toLowerCase().trim();
  $("#curves").innerHTML=Object.entries(groups).map(([region,list])=>{
    const keys=list.filter(id=>[...markets[id],current(id).currency,region].join(" ").toLowerCase().includes(q));
    if(!keys.length)return "";
    return `<details data-region="${region}" ${q||!closed.has(region)?"open":""}><summary>${icon("ChevronRight")}${region}<small>${keys.length}</small></summary>${keys.map(id=>{
      const m=current(id);
      return `<div class="market ${id===focus?"focus":""} ${chosen.has(id)?"on":""}" style="--tone:${m.color}">
        <button class="pick" data-action="pick:${id}" title="${esc(m.curve_type)}"><span class="code">${m.code}</span><span class="label">${m.name}<small>${m.currency} · ${m.kind}</small></span></button>
        <button class="box" data-action="toggle:${id}" aria-label="Compare ${m.name}" aria-pressed="${chosen.has(id)}"><span>${chosen.has(id)?icon("Check"):""}</span></button></div>`;
    }).join("")}</details>`;
  }).join("")||'<p class="text">No markets found.</p>';
  document.querySelectorAll("#curves details").forEach(el=>el.ontoggle=()=>{
    if(!q&&el.isConnected)el.open?closed.delete(el.dataset.region):closed.add(el.dataset.region);
  });
}
function inspector(){
  const m=focused(),y=tenor(m,10);
  const ts=m.nodes.filter(n=>n.yield_pct!=null);
  $("#right").innerHTML=`<div class="strip"><h2>Curve Inspector</h2>${btn("right","Collapse inspector","PanelRight")}</div>
    <div class="inspect"><select aria-label="Inspect market" id="market">${ids.map(id=>option(id,current(id).name,id===focus)).join("")}</select>
      <div class="metric"><strong style="color:${m.color}">${pct(y)}</strong><small>10Y yield</small></div>
      <div class="rates"><div><small>2s10s</small><b>${bp(slope(m,2,10))}</b></div><div><small>5s30s</small><b>${bp(slope(m,5,30))}</b></div></div>
    </div>
    <div class="inspect">
      <h2>Observation</h2><dl>
      ${pair("Currency",m.currency)}${pair("Curve type",m.kind)}
      ${pair(m.points?"Latest point":"Market date",`<select id="obs" aria-label="Observation date">${dates(focus,indices[focus]||0)}</select>`)}
      ${pair("Retrieved",esc(m.retrieved_at.replace("T"," ").replace("+00:00"," UTC")))}
      ${m.provenance?pair("As of "+esc(m.provenance.as_of),esc(m.provenance.status)):""}
      ${pair("Units","% per annum")}
      ${pair("Source",link(m.source_url,m.source))}
      ${pair("Rights",link(m.rights.source_url,"Display cleared"))}
      </dl><p class="note">${esc(m.curve_type)}</p>
    </div>
    <div class="inspect"><div class="pair"><h2>Available tenors</h2><small>${ts.length}</small></div>
      ${ts.length>35?`<p class="note">${ts[0].tenor} to ${ts.at(-1).tenor} · Native grid</p>`:`<div class="nodes">${ts.map(n=>`<span title="${pct(n.yield_pct)}">${esc(n.tenor)}</span>`).join("")}</div>`}
      <div class="actions"><a href="#history" class="command">${icon("History")} History</a><a href="#sources" class="command">${icon("Database")} Source</a></div>
      ${focus==="ust"?'<div class="actions">'+btn("json","Export selected UST JSON","Download","JSON")+btn("csv","Export selected UST CSV","Download","CSV")+'</div>':""}
    </div>`;
}
const group=(values,type,sel)=>'<div class="segment">'+values.map(([k,v])=>`<button class="${sel===k?"chosen":""}" aria-pressed="${sel===k}" data-action="${type}:${k}">${v}</button>`).join("")+"</div>";
const dot=m=>`<i class="dot" style="--tone:${m.color}"></i>`;
function metadata(m){
  const p=m.provenance;
  const details=p?`<p>${esc(p.status)} · As of ${esc(p.as_of)} · Publication time unknown · ${esc(p.compounding)}</p>
    <p class="note">SHA-256 (response) ${esc(p.response_sha256)} · ${link("../../"+m.path.replace("snapshot.json","provenance.json"),"Provenance")}</p>`:"";
  return `<article class="text"><h3>${m.name} · ${m.market_date}</h3><p>${esc(m.curve_type)} · ${m.currency} · % per annum</p><p>${esc(m.asof)}</p><p>${link(m.source_url,m.source)} · ${link(m.rights.source_url,"Rights")} · ${link("../../"+m.path,"Snapshot")}</p><p>${esc(m.rights.reason)}</p><p class="note">Retrieved ${m.retrieved_at} · SHA-256 (archive) ${m.hash}</p>${details}</article>`;
}
const tabs=["Data Explorer","Source Metadata","Data Validation","Collection Logs"];
function dock(){
  const buttons=tabs.map((title,i)=>`<button data-action="tab:${i}" class="${tab===i?"active":""}">${icon(["Table2","Database","ShieldCheck","History"][i])}${title}</button>`).join("");
  $("#dock").innerHTML=`<div class="tabs">${buttons}${btn("fold",fold?"Expand table":"Collapse table",fold?"ChevronUp":"ChevronDown")}</div>`;
  if(fold)return;
  let body;
  if(tab===0){
    const rows=terms(series).filter(t=>t<=activeLimit).map(t=>{
      return [label(t),fmt(t,4),...series.map(m=>{
        const n=m.nodes.find(n=>n.years===t),p=n&&m.points?.[n.tenor];
        return n?`<span data-tenor="${t}" data-market="${m.id}" title="${esc(n.tenor)}">${pct(n.yield_pct)}</span>${p?" "+link(p.source_url,p.market_date):""}`:"—";
      })];
    });
    body=table(["Maturity","Years",...series.map(m=>dot(m)+" "+m.code+" · "+m.market_date)],rows);
  }else if(tab===1)body='<div class="scroll">'+series.map(metadata).join("")+"</div>";
  else if(tab===2)body=table(["Market","Native nodes","Missing","Dates","Display rights"],series.map(m=>[m.name,m.nodes.length,m.nodes.filter(n=>n.yield_pct==null).length,m.points?"Per point":"Single","Approved"]));
  else body=table(["Record","Retrieved","Market date","Check"],archive.records.map(m=>[link("../../"+m.path,m.id),esc(m.retrieved_at),m.market_date,esc(m.provenance?.status||"Validated")]));
  $("#dock").insertAdjacentHTML("beforeend",body);
}
function plot(lines,limit,scale){
  const el=$("#plot");
  const fn=()=>{el.exportChart=null;drawChart(el,lines,scale,limit);};
  fn();observer=new ResizeObserver(fn);observer.observe(el);
}
function workspace(){
  series=shown();
  const max=Math.max(...terms(series));
  activeLimit=range||max;
  main.innerHTML=`<div class="board ${fold?"fold":""}">
    <section class="plot">
      <div class="chart-head"><h1>Sovereign yield curves</h1><div class="line">
        <select aria-label="Curve date" id="quickdate">${library[focus].map((m,i)=>option(i,m.code+" · "+m.market_date,i===(indices[focus]||0))).join("")}</select>
        ${actions()}${btn("full","Toggle focus layout","Maximize2")}</div>
      </div>
      <div class="bar">
      ${group([[2,"2Y"],[5,"5Y"],[10,"10Y"],[30,"30Y"],[0,"All"]],"range",range)}
      <div class="group">${group([["Linear","Linear"],["Root","√ Time"]],"axis",axis)}${btn("in","Zoom in","ZoomIn")}${btn("out","Zoom out","ZoomOut")}${btn("reset","Reset chart","RotateCcw")}</div></div>
      <div class="legend">${[...chosen].map(id=>{
        const m=current(id);
        return `<button class="${hidden.has(id)?"off":""}" data-action="visible:${id}" title="${m.name} · ${m.market_date} · ${m.kind}">${dot(m)} ${m.code}<small>${m.kind} · ${m.market_date.slice(5)}</small>${icon(hidden.has(id)?"EyeOff":"Eye")}</button>`;
      }).join("")}</div>
      <div class="plotbox" id="plot"></div><p class="note">Maturity in years · Different dates and conventions. Lines are visual guides; diamonds are standalone quotes.</p>
    </section>
    <div class="grip" id="split-bottom" aria-hidden="true"></div>
    <section class="dock" id="dock"></section></div>`;
  plot(series,activeLimit,axis);dock();
}
function title(name,tools=""){
  return `<div class="chart-head"><h1>${name}</h1><div class="actions">${tools}</div></div>`;
}
function monitor(){
  main.innerHTML=`<section class="module">${title("Global curves",'<a class="command" href="#workspace">Compare selected '+icon("ChartSpline")+'</a>')}
    <p class="note">Latest archived observations · Dates are not synchronized. Slope only for same-date curves with both tenors.</p>
    ${table(["Market","Type","Date","2Y","10Y","30Y","2s10s"],ids.map(id=>{
      const m=library[id][0];
      return [btn("toggle:"+id,m.name,chosen.has(id)?"Check":"Plus",m.name),m.kind,(m.points?"Mixed / ":"")+m.market_date,...[2,10,30].map(t=>pct(tenor(m,t))),bp(slope(m,2,10))];
    }))}
  </section>`;
}
const marketSelect=()=>`<select aria-label="Market" id="history-market">${ids.map(id=>option(id,current(id).name,id===focus)).join("")}</select>`;
function historyView(){
  const all=library[focus],m=focused();
  const before=all[previous];
  const select=`<div class="line">${marketSelect()}<select id="later" aria-label="Target date">${dates(focus,indices[focus]||0)}</select></div>`;
  if(all.length<2||m.isolated){
    main.innerHTML=`<section class="module">${title("Curve history",select)}<p>Fewer than two comparable dates for ${m.name}.</p>${metadata(m)}<a href="#workspace">View observations</a></section>`;return;
  }
  const ref={...before,color:"var(--eu)",tag:before.market_date};
  const target={...m,color:"var(--us)",tag:m.market_date};
  const xs=terms([ref,target]);
  const rows=xs.map(t=>{
    const a=tenor(ref,t),b=tenor(target,t);
    return [label(t),pct(a),pct(b),bp(a==null||b==null?null:(b-a)*100)];
  });
  const heat=terms(all);
  const values=all.flatMap(l=>l.nodes.map(n=>n.yield_pct).filter(x=>x!=null));
  const min=Math.min(...values),span=Math.max(.0001,Math.max(...values)-min);
  const grid=all.slice().reverse().map(l=>[l.market_date,...heat.map(t=>{
    const r=tenor(l,t);
    return r==null?"—":`<span style="display:block;padding:6px;background:rgba(19,180,162,${.05+.38*(r-min)/span})">${fmt(r)}</span>`;
  })]);
  main.innerHTML=`<section class="module">${title("Curve history",select)}
    <div class="bar"><div class="line">${dot(ref)} Base <select aria-label="Base date" id="before">${dates(focus,previous)}</select> ${dot(target)} Target ${m.market_date}</div><div class="actions">${actions()}</div></div>
    <div id="plot" class="plotbox"></div>
    <h2>Yield history · %</h2>
    ${all.length>=3?table(["Date",...heat.map(label)],grid,"heat"):'<p class="note">Heatmap requires three observations.</p>'}
    <p class="note">${all.length>=3?"Deeper color = higher yield within this market. ":""}Change = target − base, on matched tenors only.</p>
    ${table(["Maturity",ref.market_date,target.market_date,"Change"],rows)}</section>`;
  plot([ref,target],Math.max(...xs),axis);
}
function analytics(){
  const models=archive.scenarios;
  const s=models[scenario];
  const lines=[{...s,tag:s.name,color:"var(--us)",kind:"Continuous zero",source:"P-Curve math",market_date:"Synthetic"}];
  if(s.shift)lines.unshift({...lines[0],nodes:models.find(x=>x.model===s.model&&!x.shift).nodes,tag:"Base",name:s.model+" base",color:"var(--eu)"});
  main.innerHTML=`<section class="module">${title("Synthetic analytics",actions())}
    <div class="line"><select id="scenario" aria-label="Synthetic scenario">${models.map((r,i)=>option(i,r.name,i===scenario)).join("")}</select><span class="chip">Synthetic only</span></div>
    <p class="note">${s.model} · Given β in decimal rates: ${s.beta.join(", ")}. τ in years: ${s.tau.join(", ")}. Parallel shift: ${s.shift} bp.</p>
    <div class="line">${lines.map(l=>dot(l)+l.tag).join(" ")}</div>
    <div id="plot" class="plotbox"></div>
    <div class="line"><h3>PV ${fmt(s.pv,6)}</h3><span>·</span><h3>Parallel DV01 ${fmt(s.dv01,6)}</h3></div>
    <p class="note">Fixed cash flows: ${s.flows.map(([t,c])=>label(t)+" "+c).join(" · ")}. Continuous zeros, linear between nodes. Risk in currency per bp using ±1 bp. Forwards run from the previous node (first from time zero).</p>
    ${table(["Years","Zero","Discount factor","Forward","Key DV01"],s.nodes.map(n=>[n.years,pct(n.yield_pct),fmt(n.df,7),pct(n.forward_pct),fmt(n.key,7)]))}
    <p class="note">Precomputed by the Python core. No calibration, market discounting or trading.</p></section>`;
  plot(lines,30,axis);
}
function sources(){
  main.innerHTML=`<section class="module">${title("Data sources",marketSelect())}
    <p class="note">Reviewed archive display is separate from collection rights. Only Treasury daily par supports opt-in Python collection and data export. Other adapters: HOLD.</p>
    ${library[focus].map(metadata).join("")}
    ${table(["Source","Archived dates","Collection","Raw export"],ids.map(id=>[btn("source:"+id,current(id).name,null,current(id).name),library[id].length,id==="ust"?"Opt-in":"HOLD",id==="ust"?"CC0":"Off"]))}
    ${link("../DATA_LICENSES.md","Source-specific terms")}
    </section>`;
}
function research(){
  const refs=shown().map(m=>`${m.name} · ${m.market_date} · ${m.kind} · ${m.source} · ${m.path} · ${m.source_url}`).join("\n");
  const draft=load(".note",{});
  main.innerHTML=`<section class="module">${title("Research notebook",btn("markdown","Save Markdown","Download","Markdown"))}
    <p class="note">Local only · Non-sensitive notes · No cloud sync</p>
    <div class="sheet">
      <label>Research question<input id="question" maxlength="240" value="${esc(draft.question||"")}"></label>
      <label>Notes and methodology<textarea id="notes" maxlength="30000">${esc(draft.notes||"")}</textarea></label>
      <label>Snapshot references<textarea id="refs" maxlength="20000">${esc(draft.refs??refs)}</textarea></label>
      <div class="line">${btn("attach","Use visible curves","Plus","Use visible curves")}<a class="command" href="#workspace">Chart &amp; exports</a></div>
      <small id="saved"></small>
    </div></section>`;
  const persist=()=>{
    const fields=Object.fromEntries(["question","notes","refs"].map(k=>[k,$("#"+k).value]));
    $("#saved").textContent=save(".note",fields)?"Saved on this device":"Storage unavailable · export before leaving";
    return fields;
  };
  $(".sheet").oninput=persist;
  $('[data-action="attach"]').onclick=()=>{$("#refs").value=refs;persist();};
  $('[data-action="markdown"]').onclick=()=>{
    const d=persist();
    saveFile("research.md",new Blob(["# "+d.question+"\n\n"+d.notes+"\n\n## References\n"+d.refs],{type:"text/markdown"}));
  };
}
function exportUST(kind){
  const m=focused();
  if(m.id!=="ust"||m.rights.status!=="APPROVED_PUBLIC_DISPLAY")return;
  const data=archive.records.find(r=>r.id==="ust"&&r.hash===m.hash);
  const text=kind==="json"?JSON.stringify(data,null,2):"date,tenor,years,yield_pct,source,rights\n"+data.nodes.map(n=>[data.market_date,n.tenor,n.years,n.yield_pct,data.source_url,data.rights.source_url].join(",")).join("\n");
  saveFile("UST-"+m.market_date+"."+kind,new Blob([text],{type:kind==="json"?"application/json":"text/csv"}));
}
function render(){
  observer?.disconnect();
  $("#routes").innerHTML=Object.entries(pages).map(([key,name])=>`<a href="#${key}" class="${key===mode?"active":""}" ${key===mode?'aria-current="page"':""}>${name}</a>`).join("");
  $("#tools").innerHTML=btn("left","Curve Explorer","PanelLeft")+btn("right","Curve Inspector","PanelRight")+btn("theme","Switch theme",document.documentElement.classList.contains("light")?"Moon":"Sun");
  $("#count").textContent=shown().length+" visible · "+ids.length+" series · "+archive.records.length+" observations";
  explorer();inspector();
  const views={workspace,global:monitor,history:historyView,analytics,sources,research,playground:()=>{
    main.innerHTML='<div class="strip"><h2>Curve Playground</h2>'+link("../playground/index.html","Open standalone")+'</div><iframe title="Curve Playground" src="../playground/index.html"></iframe>';
  }};
  views[mode]();
}
function route(){
  mode=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):"workspace";
  if(compact.matches)layout();
  main.scrollTop=0;
  render();
  $("#routes a.active").scrollIntoView({block:"nearest",inline:"nearest"});
}
function openWorkspace(){
  if(compact.matches)layout();
  if(mode!=="workspace")location.hash="workspace";else render();
}
$("#left-close").innerHTML=btn("left","Collapse explorer","PanelLeft");
$("#search").oninput=explorer;
document.addEventListener("click",e=>{
  const button=e.target.closest("[data-action]");
  if(!button){
    if(compact.matches&&e.target.closest("main"))layout();
    return;
  }
  const [cmd,arg]=button.dataset.action.split(":");
  if(cmd==="left"||cmd==="right")return setSide(cmd,shell.classList.contains("hide-"+cmd));
  if(cmd==="full"){
    const open=shell.classList.contains("hide-left")&&shell.classList.contains("hide-right");
    if(compact.matches){fold=!fold;return render();}
    setSide("left",open);setSide("right",open);return;
  }
  if(cmd==="theme"){
    const light=document.documentElement.classList.toggle("light");
    save(".light",light);
    button.innerHTML=icon(light?"Moon":"Sun");
    if($("#plot"))render();
    return;
  }
  if(cmd==="svg"||cmd==="png"){
    if($("#plot")?.exportChart)$("#plot").exportChart(cmd);else flash("No chart in range");
    return;
  }
  if(cmd==="json"||cmd==="csv")return exportUST(cmd);
  if(cmd==="pick"){active(arg);range=0;return openWorkspace();}
  if(cmd==="source"){active(arg);main.scrollTop=0;}
  if(cmd==="toggle")toggle(arg);
  if(cmd==="visible"){
    if(hidden.has(arg))hidden.delete(arg);
    else if(shown().length>1)hidden.add(arg);else return flash("Keep one curve visible");
  }
  if(cmd==="tab"){tab=Number(arg);fold=false;}
  if(cmd==="fold")fold=!fold;
  if(cmd==="axis")axis=arg;
  if(cmd==="range")range=Number(arg);
  if(cmd==="in")range=Math.max(.25,activeLimit/2);
  if(cmd==="out")range=Math.min(100,activeLimit*2);
  if(cmd==="reset"){range=0;axis="Root";}
  if(["attach","markdown"].includes(cmd))return;
  render();
});
document.addEventListener("change",e=>{
  const {id,value}=e.target;
  if(id==="search")return;
  if(id==="market"||id==="history-market")active(value);
  else if(["obs","quickdate","later"].includes(id)){
    indices[focus]=Number(value);
    if(previous===indices[focus])previous=indices[focus]===0?1:0;
  }else if(id==="before"){
    previous=Number(value);
    if(previous===(indices[focus]||0))indices[focus]=previous===0?1:0;
  }else if(id==="scenario")scenario=Number(value);
  else return;
  render();
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&compact.matches)layout();});
document.addEventListener("pointerdown",e=>{
  if(!e.target.classList.contains("grip"))return;
  const target=e.target,side=target.id.slice(6);
  target.setPointerCapture(e.pointerId);
  target.onpointermove=ev=>{
    const width=side==="left"?ev.clientX:innerWidth-ev.clientX;
    if(side==="bottom"){
      const r=$(".board").getBoundingClientRect();
      shell.style.setProperty("--bottom",Math.min(r.height-390,Math.max(90,r.bottom-ev.clientY))+"px");
    }else shell.style.setProperty("--"+side,Math.min(innerWidth*.26,Math.max(190,width))+"px");
  };
  target.onlostpointercapture=()=>{target.onpointermove=null;};
});
if(load(".light",false))document.documentElement.classList.add("light");
compact.addEventListener("change",layout);
window.addEventListener("hashchange",route);
layout();route();
