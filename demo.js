// Entirely fictional. Loaded only with ?demo. Never reads the live feed.
(() => {
  const generated=new Date(2026,5,16,18,42,16).getTime();
  const ago=s=>generated-s*1000;
  const names=["Orbital","Switchyard","Lantern","Glasshouse","Northstar","Beacon"];
  const plans=[
    ["Connect the map","Import routes","Build the terrain shader","Bake light maps","Render the orbital flight path","Check frame times","Package the build"],
    ["Read the sensor stream","Validate packet order","Replay a week of traffic","Test the new routing engine","Check failover"],
    ["Index field notes","Build a search API","Sync the offline search index","Check mobile search","Test offline mode","Release"],
    ["Inspect schema","Migrate weather records","Verify rollups"]
  ];
  const projects=names.map((name,i)=>{
    const steps=(plans[i]||[]).map((text,j)=>({text,state:j<[4,3,2,1][i]?"completed":j===[4,3,2,1][i]?"in_progress":"pending"}));
    const start=ago([1923,882,577,425][i]||5000);
    return {key:"af0"+i,name,threads:3+i,running:i<4?1:0,waiting:0,queued:0,failed:0,
      done:[5,4,2,1,3,1][i],commits:[3,2,1,1,1,1][i],last:ago(i*60),repos:1,branch:"main",recent:[],
      workers:i<4?[{id:"sample"+i,provider:i%2?"Claude":"Codex",model:"",phase:"Working",state:"running",
      title:["Orbital map","Route simulator","Search","Weather station"][i],edits:5+i,actions:20+i,commands:15,
      changes:[["orbit.ts"],["router.rs"],["index.ts"],["weather.sql"]][i],start,last:ago(3),end:0,steps,
      current:steps.find(s=>s.state==="in_progress").text}]:[]}
  });
  const events=[[3,0,"edit","Edited orbit.ts"],[27,1,"plan","Updated the work plan"],[45,2,"commit","Committed 93c2ea8"],
    [72,0,"done","Codex run completed"],[127,3,"edit","Edited weather.sql"],[226,1,"command","Command completed"],
    [460,2,"start","Codex started a run"]].map(([s,i,kind,text])=>({at:ago(s),project:names[i],kind,text}));
  window.foundryReceive({generated,midnight:new Date(2026,5,16).getTime(),projects,events,
    totals:{running:4,waiting:0,queued:0,done:16,failed:0,commits:9},
    source:{online:true,awake:false,git:true,interval:4},
    machine:{cpu:34,ram:32,used:18.6,free:418,disk:1024,builds:3,
      history:[16,18,21,25,24,18,27,35,23,29,34,19,35,28,41,52,46,45,36,48,54,78,44,31,33,28,39,49,41,47,29,25,28,38,28,24,22,19,26,38,36,62,53,43,34]}})
})();
