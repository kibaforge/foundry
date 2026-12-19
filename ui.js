(() => {
"use strict";
const $=id=>document.getElementById(id);
const paths={
  alert:"m12 2 10 18H2zM12 9v4m0 3v.3",
  hold:"M6 4h12M6 20h12M7 4v5l5 3-5 3v5m10-16v5l-5 3 5 3v5",
  offline:"M3 3l18 18M8 6q7-3 14 2M2 8l2-1m2 5q2-2 5-2m5 1 2 1m-9 4 3-1 3 1m-3 4h.1",
  edit:"M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4M13 20h8",
  plan:"m3 6 2 2 3-4m-5 9 2 2 3-4m3-5h10M11 13h10M3 20h18",
  save:"M4 3h13l4 4v14H3V3zm3 0v7h10V3M8 21v-6h8v6",
  commit:"M2 12h5m10 0h5M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0",
  command:"m5 6 6 6-6 6m8 0h7",done:"m4 12 5 5L20 6",stop:"M6 6h12v12H6z",
  start:"M6 4v16l14-8z",pause:"M8 5v14m8-14v14",close:"M5 5l14 14M19 5 5 19",
  cpu:"M5 5h14v14H5zM9 9h6v6H9zm0-7v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  ram:"M2 6h20v11H2zm4 3v4m4-4v4m4-4v4m4-4v4M5 17v2m5-2v2m4-2v2m5-2v2",
  disk:"M3 13h18v7H3zM3 13l3-9h12l3 9M6 16.5h.5m3 0h.5",
  monitor:"M3 4h18v13H3zM8 21h8m-4-4v4m-4-11 3 3 5-6",
  cube:"m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M8 5l9 5",
  loader:"M5 16V9h14v7M3 17h18v4H3zM8 9V4h8v5m-4 0v4M8 17v4m8-4v4",
  bot:"M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2m7 0V3m-2 0h4M8 12v3m8-3v3M1 12v3m22-3v3",
  circle:"M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0",time:"M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m9-5v5l4 2"
};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[n]||paths.circle)+'"/></svg>';
document.querySelectorAll("[data-icon]").forEach(n=>n.innerHTML=icon(n.dataset.icon));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const params=new URLSearchParams(location.search), demo=params.has("demo");
const host=demo?"":params.get("host"), opened=Date.now(), title=document.title;
const launchTitle=/^[a-f0-9]{16}$/.test(host||"")?title+" · "+host:"";
if(launchTitle)document.title=launchTitle;
if(demo&&params.has("tour")){
  const indicator=document.createElement("div");
  indicator.className="demoLabel";indicator.textContent="DEMO";$("app").appendChild(indicator)
}
const pref=(k,d)=>{try{return JSON.parse(localStorage.getItem("foundry."+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("foundry."+k,JSON.stringify(v))}catch{}};
const $dlg=$("drawer");
let wallPage=0,wallNext=0,wallRows=[];
let autoCam=demo||pref("camera",true), place=demo?"auto":pref("location","auto");
const sites=["auto","orbit","glacier","ember"], placeNames=["Automatic","Orbital docks","Ice station","Ember range"];
if(!sites.includes(place))place="auto";
function configureLens(){
  director.configure(autoCam,place);
}
configureLens();
document.body.classList.toggle("wall",!params.has("detail"));
let data=null, stale=false, quiet=!demo&&pref("private",false), move=pref("move",!matchMedia("(prefers-reduced-motion:reduce)").matches),
    mode="overview", page=0, panel="", pin="", flip=0, idle=0, newFeed=null;
const now=()=>demo&&data?data.generated:Date.now();
const fmt=(t,secs=false)=>new Date(t).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",...(secs?{second:"2-digit"}:{})});
function ago(t){
  if(!t)return "Idle";
  const s=Math.max(0,(now()-t)/1000);
  return s<50?"Just now":s<3600?Math.max(1,Math.floor(s/60))+"m ago":s<86400?Math.floor(s/3600)+"h ago":Math.floor(s/86400)+"d ago"
}
function duration(ms){
  const s=Math.max(0,Math.floor(ms/1000));
  return s<3600?Math.floor(s/60)+"m "+String(s%60).padStart(2,"0")+"s":Math.floor(s/3600)+"h "+Math.floor(s/60)%60+"m"
}
const number=(n,s)=>n+" "+(n===1?s:s==="repository"?"repositories":s+"s");
const point='<i class="point"></i>';
const projs=()=>data?.projects||[], workers=p=>p.workers||[];
const display=p=>quiet?"Project "+String([...projs()].sort((a,b)=>a.key.localeCompare(b.key)).indexOf(p)+1).padStart(2,"0"):esc(p.name);
const by=name=>projs().find(p=>p.name===name);
const online=()=>!!data?.source.online&&!stale;
const color=p=>!online()?"rest":p.waiting?"wait":p.running?"on":p.queued?"queue":p.recent[0]?.state==="failed"?"error":"rest";
function status(p){
  if(!online())return "Last known";
  if(p.waiting)return p.running?p.waiting+" waiting · "+p.running+" working":"Needs input";
  if(p.running)return number(p.running,"agent")+" working";
  if(p.queued)return p.queued+" queued";
  if(p.recent[0]?.state==="failed")return "Run failed";
  if(p.recent.length)return p.recent[0].phase;
  if(p.commits)return number(p.commits,"commit")+" today";
  return "Idle"
}
const state=(cls,text)=>`<span class="state ${cls}">${point}${esc(text)}</span>`;
const done=w=>w.steps.filter(s=>s.state==="completed"||s.state==="done").length;
function progress(w,cls){
  const count=w.steps.length, n=done(w);
  if(!count)return "";
  let ticks=w.steps.map(s=>'<i class="'+(/^(completed|done)$/.test(s.state)?"complete":/^(in_progress|running|active)$/.test(s.state)?"current":"")+'"></i>').join("");
  if(count>22)ticks=`<i class="complete" style="flex:${n}"></i><i style="flex:${count-n}"></i>`;
  return `<span class="statusLine ${cls}"><span class="steps">${ticks}</span><span class="fraction">${n}/${count} steps</span></span>`
}
function summary(w,p){
  if(!w)return !quiet&&p.branch?"Git · "+p.branch:p.threads?number(p.threads,"thread")+" in T3 Code":"Local repository";
  if(w.state==="waiting")return w.phase+(!quiet&&w.title?" · "+w.title:"");
  if(!quiet&&w.state==="running"&&w.current)return w.current;
  if(!quiet&&w.title)return w.title;
  if(w.state==="completed")return w.provider+" run completed";
  if(!quiet&&w.changes.length)return "Edited "+w.changes[0];
  return w.provider+" · "+w.phase
}
function row(p,index){
  const w=p.workers[0]||p.recent[0], cls=color(p), title=summary(w,p);
  const chars=Array.from(title);
  const brief=chars.length>48?chars.slice(0,46).join("").replace(/\s+\S{0,8}$/u,"")+"…":title;
  const sub=w?[w.provider,number(w.commands,"command"),number(w.edits,"edit")].filter(Boolean).join(" · "):
    p.commits?number(p.commits,"commit")+" today":p.repos?number(p.repos,"repository"):"T3 Code";
  const age=w&&!w.end&&online()?`<span data-time="${w.start}">${duration(now()-w.start)}</span>`:ago(p.last);
  return `<button class="row ${cls}" data-project="${p.key}">
    <span class="portrait"><canvas width="124" height="112" aria-hidden="true" data-variation="${index}" data-kind="${cls}"></canvas></span>
    <span class="ident"><b class="name">${display(p)}</b>${state(cls,status(p))}</span>
    <span class="age">${age}</span>
    <span class="desc" title="${esc(title)}">${esc(brief)}</span>
    <span class="progress">${w&&progress(w,cls)||'<span class="sub">'+esc(sub)+'</span>'}</span>
    </button>`
}
const eventColors={commit:"wait",edit:"queue",plan:"on",done:"on",stop:"error",start:"on",command:"rest",save:"queue"};
function activity(e){
  const p=by(e.project), text=quiet?({edit:"File changed",commit:"Commit recorded"}[e.kind]||e.text):e.text;
  return `<button class="activity ${eventColors[e.kind]||"rest"}" data-project="${p?.key||""}">
  <span class="eventIcon">${icon(e.kind)}</span><span class="actBody"><b>${esc(text)}</b><small>${p?display(p):"T3 Code"}</small></span><time class="evtTime">${fmt(e.at,true)}</time></button>`
}
function blank(head,txt){return `<div class="empty"><b>${head}</b>${txt}</div>`}
function replace(id,html){
  const el=$(id);
  if(el._html!==html){
    const focus=el.contains(document.activeElement)?document.activeElement.dataset.project:null;
    el.innerHTML=html;el._html=html;
    if(focus)Array.from(el.querySelectorAll("[data-project]")).find(b=>b.dataset.project===focus)?.focus({preventScroll:true})
  }
}
function projectList(){
  const ps=projs();
  if(mode==="all")return [...ps].sort((a,b)=>a.name.localeCompare(b.name));
  const active=ps.filter(p=>workers(p).length);
  return active.length>3?active:ps.slice(0,3)
}
function wallView(){
  if(!data)return;
  const up=online();
  const active=projs().filter(p=>p.workers.length);
  const recent=projs().filter(p=>p.recent.length||p.commits).slice(0,2);
  wallRows=active.length?active:recent.length?recent:projs().slice(0,2);
  if(wallPage*2>=wallRows.length)wallPage=0;
  const rows=wallRows.slice(wallPage*2,wallPage*2+2);
  const big=rows.map(p=>{
    const w=p.workers[0]||p.recent[0], cls=color(p), n=w?.steps.length||0;
    let bar="";
    if(up&&w?.end&&w.state==="completed")bar='<i class="complete"></i>';
    else if(up&&w&&!w.end&&n){
      bar=n>24?`<i class="complete" style="flex:${done(w)}"></i><i style="flex:${n-done(w)}"></i>`:
        w.steps.map(s=>'<i class="'+(/^(done|completed)$/.test(s.state)?"complete":/^(running|active|in_progress)$/.test(s.state)?"current":"")+'"></i>').join("")
    }else if(up&&w&&!w.end)bar='<i class="indeterminate"></i>';
    const name=display(p),size=quiet?4:Math.min(4.12,48/Math.max(1,p.name.length));
    const glyph=!up?"offline":p.waiting?"alert":p.running?"working":p.queued?"hold":w?.state==="failed"?"close":w?.state==="completed"?"done":p.commits?"commit":"pause";
    const symbol=glyph==="working"?'<span class="drive"><i></i><i></i><i></i></span>':icon(glyph);
    return `<button class="bigProject ${cls}" data-project="${p.key}" aria-label="${name} · ${status(p)}"><span class="bigTitle"><span style="font-size:min(${Math.max(2.3,size)}rem,7vw)">${name}</span><b>${symbol}</b></span><span class="steps">${bar||"<i></i>"}</span></button>`
  }).join("");
  replace("wallProjects",big)
}
function overview(){
  const list=projectList(),n=Math.max(1,Math.ceil(list.length/3));
  page=(page+n)%n;
  $("pages").hidden=n===1;$("page").textContent=(page+1)+" / "+n;
  $("projectCount").textContent=projs().length;
  replace("rows",list.slice(page*3,page*3+3).map(row).join("")||blank(data?"No projects to show":"Connecting to the local feed",data?"Open a project in T3 Code.":"Launch foundry with the desktop shortcut."));
  wallView();
  const wall=document.body.classList.contains("wall");
  const shown=wallRows.slice(wallPage*2,wallPage*2+2);
  const detail=list.slice(page*3,page*3+3);
  const focus=wall?shown:detail.filter(p=>p.workers.length).slice(0,2);
  const selected=focus.length?focus:detail.slice(0,2);
  const a=selected[0],b=selected[1]||a;
  window.mill.portraits(wall||document.body.classList.contains("scenic")?[]:document.querySelectorAll(".portrait canvas"));
  window.mill.set([a,a,b,b].map(p=>p?color(p):"rest"),move,online()?selected.map(p=>({
    state:color(p),count:p.running,id:p.key,step:p.workers.reduce((n,w)=>n+done(w),0),
    work:p.workers.map(w=>[w.id,w.actions,w.edits,w.commands].join(".")).join("|")+"-"+(data.events.find(e=>e.project===p.name)?.at||0)
  })):[]);
  document.body.classList.toggle("still",!move)
}
function sys(m){
  const pts=m.history.map((n,i)=>((45-m.history.length+i)*2)+","+(20-n*.19)).join(" ");
  const spark=`<svg viewBox="0 0 90 22" class="graph"><polyline points="${pts}"/></svg>`;
  const usage=m.ram?`<span class="meter"><i style="width:${100*m.used/m.ram}%"></i></span>`:"";
  const unit=(s,k,v,x="",more="")=>`<span class="metric ${more}">${icon(s)} ${k}<b>${v}</b>${x}</span>`;
  const awake=data.source.awake&&!stale;
  return unit("cpu","CPU",m.cpu==null?"–":Math.round(m.cpu)+"%",spark)+unit("ram","RAM",m.ram?m.used+" / "+m.ram+" GB":"–",usage)+
    unit("disk","Disk",m.free+" GB free")+unit("loader","Build processes",m.builds??"–")+
    unit("monitor","",demo?"Demo":awake?"Display awake":"Wake lock off","",awake?"good":"")
}
function render(){
  if(!data){overview();return}
  stale=now()-data.generated>Math.max(16000,data.source.interval*4000);
  if(launchTitle)document.title=stale||data.generated<opened||!data.source.awake?launchTitle:title+(online()?" · live":" · reconnecting");
  for(const key of ["running","waiting","done","commits"]){
    const ok=key==="commits"?data.source.git&&!stale:online();
    $(key).textContent=ok?data.totals[key]:"–";
    $(key).parentElement.classList.toggle("attention",key==="waiting"&&online()&&data.totals.waiting>0)
  }
  $("notice").textContent=stale?"Feed paused · Last update "+fmt(data.generated):!online()?"T3 unavailable · Retrying":data.machine.free<10?"Low disk space · "+data.machine.free+" GB free":"";
  $("notice").hidden=!$("notice").textContent;
  $("live").className=online()?"on":"wait";
  $("live").innerHTML=point+(demo?"Demo":online()?"Live":stale?"Paused":"Offline");
  overview();
  replace("stream",data.events.slice(0,1).map(activity).join("")||'<span class="sub">All quiet</span>');
  replace("system",sys(data.machine));
  if(panel)content();
  tick()
}

function runCard(w,p){
  const cls=w.state==="waiting"?"wait":w.state==="failed"?"error":w.end?"rest":"on";
  let steps=w.steps.map((s,i)=>{
    const complete=/^(completed|done)$/.test(s.state),current=/^(in_progress|active|running)$/.test(s.state);
    return `<div class="step ${complete?"complete":current?"active":""}">${icon(complete?"done":current?"start":"circle")}<span>${quiet?"Step "+(i+1):esc(s.text)}</span></div>`
  }).join("");
  return `<article>${state(cls,[w.provider,w.model,w.phase].filter(Boolean).join(" · "))}
  <h3>${esc(!quiet&&w.title||summary(w,p))}</h3>
  <div class="detailStats">${fmt(w.start)} ‒ ${w.end?fmt(w.end):"now"}<span>${number(w.commands,"command")}</span><span>${number(w.edits,"edit")}</span>${w.capped?"Latest 240 items":""}</div>
  ${progress(w,cls)}${steps}${!quiet&&w.changes.length?'<p class="note">Recent edits · '+esc(w.changes.join(" · "))+"</p>":""}</article>`
}
const heading=s=>'<div class="sectionTitle">'+s+'</div>';
function content(){
  const p=projs().find(p=>p.key===pin),m=data.machine;
  const events=data.events.filter(e=>panel==="project"?e.project===p?.name:panel==="commits"?e.kind==="commit":panel==="finished"?e.kind==="done":true);
  const list=events.map(activity).join("")||blank("No recent events","New activity will appear here.");
  let title="Project",html="";
  if(panel==="project"){
    html=p?`<h2>${display(p)}</h2><p class="sub">${[number(p.threads,"thread"),number(p.done,"completed run")+" today",number(p.commits,"commit")+" today",p.failed?p.failed+" failed":"",!quiet&&p.branch?esc(p.branch):""].filter(Boolean).join(" · ")}</p>`+
      p.workers.map(w=>runCard(w,p)).join("")+(p.recent.length?heading("Recent runs")+p.recent.map(w=>runCard(w,p)).join(""):"")+
      heading("Recent activity")+list:"This project is no longer in the feed."
  }else if(panel==="working"||panel==="waiting"){
    title=panel==="working"?"Working now":"Needs input";
    html=projs().map(p=>{
      const ws=p.workers.filter(w=>w.state===(panel==="working"?"running":"waiting"));
      return ws.length?heading(display(p))+ws.map(w=>runCard(w,p)).join(""):""
    }).join("")||blank(panel==="working"?"No active agents":"No open requests","This updates automatically.")
  }else if(panel==="settings"){
    title="Display";
    html="<h2>Control room</h2>"+[["distance","Wall / detail view","D"],["lens",autoCam?"Lock wide shot":"Enable camera director","C"],["world","Scenery · "+placeNames[sites.indexOf(place)],"V"],["private",quiet?"Show project text":"Hide project text","P"],["gust","Send a gust through the port","G"],["motion",move?"Pause animation":"Resume animation","Space"],["cinema","Toggle scenic mode","F"],["all","All projects","A"],["health","System & sources","I"],["log","Activity history","H"],["close","Return to floor","Esc"]].map(([key,label,hot])=>`<button class="pref" data-do="${key}">${label}<kbd>${hot}</kbd></button>`).join("")+
      '<p class="note">Select a station or project to inspect its runs. Use F11 for full screen and Alt + F4 to close the display and release its wake request.</p>'
  }else if(panel==="health"){
    title="System & sources";

    html=`<h2>${demo?"Demo data":online()?"Local feed connected":"Feed unavailable"}</h2>
    <p class="note">Last sample · ${fmt(data.generated,true)} · ${data.source.interval}s interval</p>

    ${heading("This computer")}${sys(m)}

    ${heading("Today")}<p class="note">Counts reset at local midnight. ${data.totals.queued} queued · ${data.totals.failed} runs failed. Runs and requests come from local T3 Code records. Progress bars count completed plan steps. Commits count first-parent history at local Git HEAD, refreshed every 90 seconds.</p>
    ${heading("Privacy")}<p class="note">No model calls or network service. Press P to hide names, plans and file titles on the display. The local feed is readable by your Windows account.</p>`
  }else{
    title=panel==="commits"?"Commits today":panel==="finished"?"Completed runs today":"Activity today";
    html=list
  }

  $("section").textContent=title;replace("detail",html)
}
function close(){panel="";pin="";director.inspect=null;$dlg.close()}
function open(section,key){
  if(!data)return;
  panel=section;pin=key;director.inspect=panel==="project"?key:null;content();$("detail").scrollTop=0;
  if(!$dlg.open)$dlg.showModal()
}
function act(key){
  if(key==="lens"||key==="world"){
    if(key==="lens"){autoCam=!autoCam;save("camera",autoCam)}
    else{place=sites[(sites.indexOf(place)+1)%sites.length];save("location",place)}
    configureLens();window.mill.render();if(panel)content();return
  }
  if(key==="distance"){close();document.body.classList.remove("scenic");document.body.classList.toggle("wall");overview();return}
  if(key==="close"){close();return}
  if(key==="private"){quiet=!quiet;save("private",quiet);render();return}
  if(key==="gust"){close();window.mill.gust();return}
  if(key==="motion"){move=!move;save("move",move);render();return}
  if(key==="cinema"){close();document.body.classList.toggle("scenic");overview();return}
  if(key==="pet"){$("purr").textContent="♥";clearTimeout(window.petTimer);window.petTimer=setTimeout(()=>$("purr").textContent="",1600);return}
  if(["prev","next","all","overview"].includes(key)){
    close();document.body.classList.remove("wall","scenic");if(key==="prev"||key==="next")page+=key==="prev"?-1:1;else{page=0;mode=key}
    flip=Date.now()+24000;overview();return
  }
  open(key)
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button");
  if(b?.dataset.project)open("project",b.dataset.project);
  else if(b?.dataset.do)act(b.dataset.do);
  else if(e.target===$dlg&&e.clientX<$dlg.getBoundingClientRect().left)close()
});
$dlg.addEventListener("cancel",e=>{e.preventDefault();close()});
document.addEventListener("keydown",e=>{

  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
  if(e.key.toLowerCase()==="g"&&!panel&&move){window.mill.gust();return}
  if(e.key==="Escape"){if(panel){e.preventDefault();close()}else if(document.body.classList.contains("scenic"))act("cinema");return}
  const k=({" ":"motion",d:"distance",c:"lens",v:"world",p:"private",f:"cinema",a:mode==="all"?"overview":"all",i:"health",h:"log","?":"settings",arrowright:"next",arrowleft:"prev"})[e.key.toLowerCase()];
  if(k&&!(e.key===" "&&e.target.matches("button"))){e.preventDefault();act(k)}
});
document.addEventListener("pointermove",()=>{idle=Date.now();document.body.classList.remove("nocursor")});
function tick(){
  const n=now(),d=new Date(n);
  $("clock").textContent=fmt(n,true);
  $("date").textContent=d.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
  if(data&&!stale&&n-data.generated>Math.max(16000,data.source.interval*4000)){render();return}
  if(!stale)document.querySelectorAll("[data-time]").forEach(el=>el.textContent=duration(n-Number(el.dataset.time)));
  if(!panel&&Date.now()-idle>8000)document.body.classList.add("nocursor");
  if(panel||document.hidden||demo)return;
  if(Date.now()>wallNext&&wallRows.length>2&&document.body.classList.contains("wall")){if(wallNext)wallPage++;wallNext=Date.now()+14000;overview()}
  if(!document.body.classList.contains("wall")&&Date.now()>flip&&mode==="overview"&&projectList().length>3){if(flip)page++;flip=Date.now()+14000;overview()}
}
window.foundryReceive=d=>{
  if(!d||!Array.isArray(d.projects)||!d.source)return;
  if(data?.generated===d.generated)return;
  if(online()&&d.source.online&&data.midnight===d.midnight&&d.totals.done>data.totals.done&&move)window.mill.launch();
  data=d;render()
};
function load(){
  if(newFeed||document.hidden)return;
  const tag=document.createElement("script");
  tag.src=demo?"demo.js":".runtime/feed.js?t="+Date.now();
  tag.onload=tag.onerror=()=>{newFeed=null;tag.remove();if(!data){$("notice").hidden=false;$("notice").textContent="No live feed · Start foundry from the launcher"}};
  newFeed=tag;document.head.appendChild(tag)
}
tick();overview();load();setInterval(tick,1000);
if(!demo){setInterval(load,4000);document.addEventListener("visibilitychange",load)}
})();
