/* A controlled run, independent of the live feed. The identity and transfer
   times are read from the simulated carriers, never supplied by the player. */
(() => {
  "use strict";
  const duration=180*20, pulse=130;
  function start(windy){
    const yard=new FoundryYard(true);
    yard.sync(["A","B"].map(id=>({id,count:1,state:"on"})));
    const id=yard.port.ship.pack[0].id;
    return {yard,windy,id,tick:0,wait:0,stops:[],carrier:null}
  }
  function advance(run,tick,record=false){
    const {yard,id}=run,p=yard.port;
    while(run.tick<tick){
      if(run.windy&&run.tick===pulse)p.impulseAt(576,184,100);
      yard.advance(.05,"orbit");run.tick++;
      if(!record)continue;
      if(p.rail.alert||p.ship.alert)run.wait++;
      const courier=p.motes.find(b=>b.pack[0]?.id===id);
      if(courier&&run.carrier===null){
        run.carrier=courier.id;run.stops.push({stage:"courier",tick:run.tick})
      }
      for(let i=p.events.length-1;i>=0&&p.events[i].at===p.t;i--){
        const e=p.events[i];
        if(e.packet!==id||!["landed","delivery","used"].includes(e.kind))continue;
        const stage=e.kind==="used"?"used":e.trail.at(-1);
        run.stops.push({stage,tick:run.tick})
      }
    }
    return run
  }
  function measurement(windy){
    const run=advance(start(windy),duration,true);
    const {routes,counters}=run.yard.port;
    const {stops,wait,id,carrier}=run;
    return {id,stops,wait,carrier,routes,counters}
  }
  globalThis.FoundryExperiment={start,advance,measurement,pulse,duration}
})();
