"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../port.js");
require("../yard.js");

const workers=(count=1)=>["left","right"].map(id=>({id,count,state:"on",step:0,work:"a"}));
function make(count=1,demo=true){
  const y=new FoundryYard(demo);
  y.sync(workers(count));
  return y
}
function balance(p){
  const items=p.inventory();
  assert.equal(items.length,p.counters.made-p.counters.spent);
  assert.equal(new Set(items.map(x=>x.id)).size,items.length);
  assert.ok(items.every(x=>x.trail.length<=10));
  for(const b of [...p.sites,...p.traffic])assert.ok(b.pack.length<=b.capacity);
  for(const v of p.traffic)if(v.lift)assert.equal(v.lift.post.busy,true);
  for(const s of p.posts)assert.equal(p.traffic.filter(v=>v.lift?.post===s).length,s.busy?1:0);
  assert.ok(p.motes.every(b=>b.pack.length<=1&&b.x>=0&&b.x<=1152&&b.battery>0&&b.battery<=1))
}

test("render cadence cannot change a world at a fixed tick",()=>{
  const a=make(2),b=make(2);
  a.advance(27,"glacier");
  for(let i=0;i<27*24;i++)b.advance(1/24,"glacier");
  assert.equal(a.frames,b.frames);
  assert.deepEqual(a.port,b.port);
  assert.deepEqual(a.lines,b.lines)
});

test("a burst of real input is bounded and quiet input creates no extra parcels",()=>{
  const y=make(1,false);
  for(let i=0;i<50;i++)y.sync(workers().map(j=>({...j,work:i})));
  assert.deepEqual(y.lines.map(l=>l.stock),[5,5]);
  for(let i=0;i<90;i++){
    y.sync(workers().map(j=>({...j,work:49})));y.advance(1)
  }
  assert.equal(y.transfers,10);assert.equal(y.delivered,10);
  assert.ok(y.port.counters.lifts>0)
});

test("a parked project releases its berth and can finish after resuming",()=>{
  const y=make(1,false);
  for(let i=0;i<12*60&&!y.owner;i++)y.advance(1/60);
  assert.ok(y.owner);
  const first=y.owner;
  const held=workers().map(j=>({...j,state:"wait",count:0}));
  y.sync(held);y.advance(6);
  assert.equal(y.owner,null);assert.equal(first.mode,"hold");assert.equal(y.transfers,0);
  y.sync(workers());y.advance(45);
  assert.equal(y.delivered,4);
  y.sync([]);assert.equal(y.owner,null);assert.equal(y.belt.length,0)
});

test("wind displaces a suspended mass and the guide rails settle it",()=>{
  const a=make(),b=make();
  a.advance(1);b.advance(1);b.port.impulseAt(125,222,100);
  a.advance(.7);b.advance(.7);
  assert.ok(Math.abs(a.lines[0].bots[0].theta-b.lines[0].bots[0].theta)>.01);
  b.advance(30);assert.ok(b.delivered>0)
});

test("the same numbered cell can change carriers, then enter a local machine",()=>{
  const y=make(),p=y.port;
  let farthest=[],id=0,waiting=0,min=Infinity;
  for(let tick=0;tick<3600;tick++){
    y.advance(.05);
    if(tick%13===0)balance(p);
    if(p.rail.alert||p.ship.alert)waiting++;
    if(p.ship.lift)for(const b of y.lines.flatMap(l=>l.bots))if(b.load)min=Math.min(min,Math.abs(b.x-p.ship.x));
    for(const e of p.events.slice(-4)){
      if(!e.trail?.includes("ship")||!e.trail.includes("rail")||e.trail.length<=farthest.length)continue;
      farthest=e.trail;id=e.packet
    }
  }
  assert.ok(id>0&&farthest.includes("courier"),JSON.stringify(farthest));
  assert.ok(waiting>0&&min>60);
  assert.ok(p.rail.laps>=3&&p.ship.laps>=2&&y.transfers>=14);
  assert.ok(p.air.condensed>0&&p.counters.discharges>0)
});

test("one local disturbance changes the traffic pattern under the same inputs",()=>{
  const control=make(),gust=make(),cut=make();
  for(const y of [control,gust,cut])y.advance(6.5);
  gust.port.impulseAt(576,184,100);
  for(const y of [control,gust,cut])y.advance(53.5);
  cut.port.sites[1].enabled=false;
  for(const y of [control,gust,cut]){y.advance(120);balance(y.port)}
  assert.notDeepEqual(control.port.routes,gust.port.routes);
  assert.ok(cut.port.counters.made<control.port.counters.made);
  assert.ok(cut.port.routes["west>lift"]>0);
  assert.equal(cut.port.sites[1].enabled,false)
});

test("crowded berths remain bounded through gales, location changes and repeat deliveries",()=>{
  const y=make(4),p=y.port;
  for(let i=0;i<360;i++){
    if(i%19===0)p.impulseAt(576,182,i%2?-100:100);
    y.advance(1,["glacier","ember","orbit"][Math.floor(i/40)%3]);balance(p);
    assert.ok(p.particles.length<=130&&p.events.length<=56&&y.belt.length<6);
    assert.ok(p.charge>=.36&&p.charge<=1);
    for(const l of y.lines)for(const b of l.bots){
      assert.ok(Number.isFinite(b.x+b.y+b.theta+b.omega));
      if(b.ticket)assert.ok(b.elapsed<60)
    }
  }
  assert.ok(y.transfers>50&&p.counters.lifts>=6);
  assert.ok(p.rail.laps>3&&p.ship.laps>2)
});

test("the film measures the published handoffs in both runs",()=>{
  require("../experiment.js");
  const [normal,gust]=[false,true].map(FoundryExperiment.measurement);
  const stages=["west","rail","east","courier","works","used"];
  for(const run of [normal,gust]){
    assert.equal(run.id,13);assert.deepEqual(run.stops.map(s=>s.stage),stages)
  }
  // A guard against accidentally publishing stale timings after changing the model.
  assert.deepEqual(normal.stops.map(s=>s.tick),[176,217,1100,1941,2007,2008]);
  assert.deepEqual(gust.stops.map(s=>s.tick),[236,276,1155,1924,1993,1994]);
  assert.notEqual(normal.carrier,gust.carrier);
  assert.ok(gust.wait>normal.wait)
});

test("drawing between port ticks never advances the physical model or interpolates a wrap",()=>{
  const y=make();
  y.advance(8);
  const p=y.port,before=structuredClone(p),view=p.sample(.5);
  assert.equal(view.rail.x,(p.rail.x+p.rail.lastX)/2);
  assert.equal(view.ship.lift.post,view.posts[0]);
  assert.deepEqual(structuredClone(p),before);
  p.ship.lastX=1320;p.ship.x=-158;
  assert.equal(p.sample(.25).ship.x,-158)
});
