/* A silent short film made from two real runs. Only the lens and editing
   follow a timeline. The film reads each handoff from the simulated world. */
(() => {
  "use strict";
  const root=document.getElementById("port-study");
  const canvas=root.querySelector("#movie"),ctx=canvas.getContext("2d");
  const source=root.querySelector("#mill"),words=root.querySelector(".caption");
  const labels=root.querySelector(".legends"),sim=FoundryExperiment;
  const [w,h]=[canvas.width,canvas.height];
  const clamp=(x,l,r)=>Math.min(r,Math.max(l,x));
  const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const mix=(a,b,k)=>a+(b-a)*k;
  const reset=()=>[sim.start(false),sim.start(true)];
  let runs=reset(),notes,edit=0,frame=0,last=-1,cut=-1,inView=true;
  director.configure(false,"orbit");
  director.override=[1,576,215];mill.inspect(runs[0].yard);
  const dissolve=document.createElement("canvas");
  dissolve.width=w;dissolve.height=h;
  const previous=dissolve.getContext("2d");
  let changing=false;
  const foil=(a,b)=>a.stops.find(e=>e.stage===b).tick/20;
  function script(){
    const [a,b]=notes;
    const early=foil(b,"works")<foil(a,"works");
    return [
      // Shot length, first and last simulated seconds, lens, caption.
      [4.5,1.3,5.8,"establish","Follow the blue cell."],
      [4.2,5.8,9.9,"quay","One gust sets the cable swinging."],
      [4.1,9.9,14,"quay","The crane waits for the load to settle."],
      [4.3,16,23.1,"rail","The train leaves when the berth clears."],
      [4.2,52.6,58.2,"east","Across the port, the workshop needs power."],
      [5.3,90.8,96.1,"sense","Each courier senses only what’s nearby."],
      [4.2,96.1,98.6,"pass","A different courier finds the cell."],
      [3.2,98.6,100.48,"pass",early?"The late shipment arrives first.":"The workshop receives its delivery."],
      [4.4,100.48,104.8,"out",""]
    ]
  }
  function paint(run,side,t,shot,phase){
    const tick=Math.ceil(t*20);
    sim.advance(run,tick);
    mill.inspect(run.yard,clamp(1+t*20-tick,0,1));
    const {port}=run.yard;
    const target=mill.findFreight(run.id);
    const split=["quay","east","sense","pass"].includes(shot);
    const width=split?w/2:w,left=side*width;
    const courier=port.motes[notes[side].carrier];
    let cx=576,cy=60,zoom=1;
    if(shot==="establish"){cx=mix(576,451,phase);cy=58;zoom=1+.33*phase}
    if(shot==="quay"){cx=461;cy=134;zoom=1.39}
    if(shot==="rail"){cx=port.rail.x;cy=226;zoom=1.92-.12*phase}
    if(shot==="east"){cx=872;cy=192;zoom=1.97}
    if(shot==="sense"){cx=clamp((courier.x+872)*.5,742,960);cy=216;zoom=1.72+.42*phase}
    if(shot==="pass"){
      const progress=ease((t-96.1)/3.16);
      const cell=target?target[0]*1152:1028;
      cx=mix((courier.x+cell)*.5,cell,progress)+8;
      cy=222;zoom=2.38+1.13*progress
    }
    if(shot==="out"){
      const pull=ease(phase/.7);
      cx=mix(1000,576,pull);cy=mix(210,60,pull);zoom=1.68-.68*pull
    }
    const cw=1152*width/w/zoom,ch=648/zoom;
    const x0=clamp(cx-cw/2,0,1152-cw),y0=clamp(cy-ch/2,-264,384-ch);
    const scale=h/ch;
    const point=([x,y])=>[left+(x*1152-x0)*scale,(y*648-264-y0)*scale];
    const local=(x,y)=>point(director.point(x,y,.82));
    ctx.save();ctx.beginPath();ctx.rect(left,0,width,h);ctx.clip();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(source,x0*1.5,(264+y0)*1.5,cw*1.5,ch*1.5,left,0,width,h);
    if(shot==="sense"){
      // Reveal a courier's actual local field, then let it fade into the air.
      const opacity=Math.sin(phase*Math.PI);
      const g=port.air,[mx,my]=local(courier.x,courier.y);
      for(let i=0;i<72*24;i++){
        const x=i%72*16+8,y=(i/72|0)*16-40;
        const dist=Math.hypot(x-courier.x,y-courier.y);
        if(dist>116)continue;
        const f=g.supply.now[i]-g.demand.now[i];
        const [u,v]=local(x,y);
        ctx.globalAlpha=opacity*Math.min(.86,Math.abs(f))*Math.min(1,(116-dist)*.025);
        ctx.fillStyle=f>0?"#ffbd68":"#79ffe6";
        ctx.fillRect(u-2,v-2,5,5)
      }
      ctx.globalAlpha=.83*opacity;ctx.strokeStyle="#9fffe8";ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(mx,my,52*scale,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1
    }
    if(shot!=="out"&&shot!=="establish"){
      const [x,y]=target?point(target):local(1028,248);
      const radius=21*scale+Math.cos(t*3)*2;
      const pulse=ctx.createRadialGradient(x,y,0,x,y,radius*1.4);
      pulse.addColorStop(0,"#fff2b152");pulse.addColorStop(1,"#ffb03d00");
      ctx.fillStyle=pulse;ctx.fillRect(x-radius*1.4,y-radius*1.4,radius*2.8,radius*2.8);
      ctx.lineWidth=5;
      for(let i=0;i<4;i++){
        const theta=i*Math.PI/2+t*.44;
        ctx.beginPath();ctx.arc(x,y,radius,theta,theta+1.04);
        ctx.lineWidth=9;ctx.strokeStyle="#071218c9";ctx.stroke();
        ctx.lineWidth=5;ctx.strokeStyle="#ffe194";ctx.stroke()
      }
    }
    ctx.restore()
  }
  let shots,leadIn=sim.start(false);
  function show(seconds){
    let q=seconds,index=0;
    while(index<shots.length-1&&q>=shots[index][0])q-=shots[index++][0];
    const [length,t0,t1,lens,caption]=shots[index];
    const t=mix(t0,t1,q/length);
    if(Math.ceil(t*20)<runs[0].tick){
      runs=reset();
      if(index===0&&leadIn.tick<=Math.ceil(t*20))runs[0]=leadIn;
      leadIn=sim.start(false)
    }
    const double=["quay","east","sense","pass"].includes(lens);
    if(cut!==index){
      changing=cut>=0&&index!==0&&shots[cut][3]!==lens;
      if(changing)previous.drawImage(canvas,0,0);
      cut=index;words.textContent=caption;labels.hidden=!double
    }
    words.style.opacity=caption?ease(q/.39)*ease((length-q)/.45):0;
    labels.style.opacity=changing?ease(q/.45):1;
    paint(runs[0],0,t,lens,ease(q/length));
    if(double){
      paint(runs[1],1,t,lens,ease(q/length));
      ctx.fillStyle="#f4cc93";ctx.fillRect(w/2-1,0,2,h)
    }
    if(changing&&q<.42){
      ctx.globalAlpha=1-ease(q/.42);ctx.drawImage(dissolve,0,0);ctx.globalAlpha=1
    }
    if(lens==="out"&&length-q<1.3){
      // The final wide shot rolls into the first with a live pre-roll.
      const first=1.3-(length-q);
      if(Math.ceil(first*20)<leadIn.tick)leadIn=sim.start(false);
      sim.advance(leadIn,Math.ceil(first*20));mill.inspect(leadIn.yard);
      ctx.globalAlpha=ease(first/1.3);ctx.drawImage(source,0,0,w,h);ctx.globalAlpha=1
    }
  }
  let duration=0;
  function play(now){
    if(document.hidden||!inView)return;
    if(last<0)last=now;
    if(now-last>=1000/30-1){
      edit=(edit+Math.min(.13,(now-last)/1000))%duration;
      last=now;show(edit)
    }
    frame=requestAnimationFrame(play)
  }
  function resume(){
    cancelAnimationFrame(frame);last=-1;
    if(inView&&!document.hidden&&shots)frame=requestAnimationFrame(play)
  }
  document.addEventListener("visibilitychange",resume);
  if(typeof IntersectionObserver!=="undefined")new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;resume()
  }).observe(canvas);
  notes=[sim.measurement(false),sim.measurement(true)];
  shots=script();duration=shots.reduce((n,s)=>n+s[0],0);
  show(0);
  director.ready.then(()=>{show(0);resume()});
})();
