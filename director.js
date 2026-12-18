/* A virtual camera for a 1,152-unit stage. Every shot resolves to an optical
   center and focal length. Near objects travel farther than the horizon. */
(() => {
  "use strict";
  const W=1152, floor=384;
  const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(n,h));
  const ease=t=>(t=clamp(t),t*t*t*(10+t*(-15+6*t)));
  const mix=(a,b,k)=>a+(b-a)*k;
  const blend=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
  const wide=[1,576,215];
  const worlds=["orbit","glacier","ember"];
  const art=worlds.map(name=>{
    const backdrop=document.getElementById("replaySky");
    if(backdrop)return backdrop;
    const image=new Image();image.decoding="async";image.src="assets/"+name+".png";return image
  });
  const ready=Promise.all(art.map(im=>im.decode().catch(()=>null)));
  let seed=67279;
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const particles=Array.from({length:240},()=>[rng()*W,rng(),rng(),rng()*7]);
  const score=["establish","left","port","airship","right","establish","supervisor","rail","right","left","port","establish"];
  const flight=()=>{
    const ship=api.yard.port.ship;
    return [ship.x,Math.max(-38,119-api.height*.235,floor-api.height+123)+ship.bob]
  };
  const robot=i=>{
    const bots=api.yard?.lines[i]?.bots||[];
    const b=bots.find(bot=>bot.mode==="landing")||bots.find(bot=>bot.load)||bots[0];
    return b?[b.x,b.y]:[i?898:254,195]
  };
  function subject(i,jobs,t){
    const j=jobs[i];
    if(!j||j.state==="rest")return [1.45,i?848:304,243];
    const [x,y]=robot(i);
    return [j.state==="wait"||j.state==="error"?1.84:1.7,x,y+20]
  }
  function compose(name,t,jobs,q){
    switch(name){
      case "left": return subject(0,jobs,t);
      case "right":return subject(jobs.length>1?1:0,jobs,t);
      case "rail":{
        const train=api.yard.port.rail;
        return [1.54,clamp(train.x+17,346,806),262]
      }
      case "port":return [1.18,500+132*q,145];
      case "supervisor":return [1.87,575,296];
      case "airship":{
        const [x,y]=flight(t);
        return [1.46,clamp(x+60,345,820),y+35]
      }
      default:return wide
    }
  }
  function normal(t,jobs){
    const duration=12,k=Math.floor(t/duration),q=t/duration-k;
    const key=n=>score[(n+score.length)%score.length];
    const shot=n=>key(n)==="airship"&&(flight()[0]<32||flight()[0]>1130)?"port":key(n);
    return blend(compose(shot(k-1),t,jobs,1),compose(shot(k),t,jobs,q),ease(q/.46))
  }
  function padShot(age,t,jobs){
    // Start on the launchpad, track the burn and pull wide before the first burst.
    const thrust=clamp((age-2)/3.15);
    const lift=ease(thrust);
    const aim=[1.76-.25*lift,674+lift*50,245-168*lift];
    const pad=blend(normal(t,jobs),aim,ease(age/1.85));
    return blend(blend(pad,wide,ease((age-3.05)/2.5)),normal(t,jobs),ease((age-9)/4.8))
  }
  let cue=null,observed=null,cut=-20;
  const velocity=[0,0,0];
  function dolly(old,target,dt){
    // Critically damped tracking keeps velocity continuous when a new subject
    // wins the shot. Clamp a distant target before solving the spring.
    const frequency=5.6,decay=Math.exp(-frequency*dt);
    return old.map((current,i)=>{
      const range=[.28,106,64][i];
      const offset=clamp(current-target[i],-range,range);
      const k=velocity[i]+frequency*offset;
      velocity[i]=(velocity[i]-frequency*k*dt)*decay;
      return current-offset+(offset+k*dt)*decay
    })
  }
  function track(t,jobs,launch){
    if(launch>=0&&launch<13.8)return padShot(launch,t,jobs);
    let base=normal(t,jobs);
    if(cue){
      const s=t-cue.at;
      if(s<11){
        if(cue.subject){
          const {port}=api.yard;
          const {x,y}=cue.subject;
          const rail=port.rail;
          const train=rail.pack.length&&Math.abs(rail.x-x)<370;
          const target=train?blend([1.47,x,149],[1.82,rail.x,251],ease((s-2)/4)):[1.48,x,y-105];
          return blend(base,target,ease(s/3.1)*(1-ease((s-6.8)/4.2)))
        }
        const i=jobs.findIndex(j=>j.id===cue.id);
        if(i>=0)return blend(base,cue.dock?[1.61,576,254]:subject(i,jobs,t),ease(s/2.65)*(1-ease((s-5.8)/5.2)))
      }else cue=null
    }
    return base
  }
  const api={
    ready,flight,robot,auto:true,place:"auto",location:"orbit",height:648,
    ctx:null,t:0,current:wide,override:null,clip:null,inspect:null,
    configure(auto,place){
      this.auto=auto;this.place=worlds.includes(place)?place:"auto"
    },
    changed(previous,next,t){
      // Only compare projects on the same page. Paging isn't a work event.
      const before=new Map(previous.map(j=>[j.id,j]));
      let best=null;
      for(const j of next){
        const old=before.get(j.id);
        if(!old)continue;
        if(old.state!==j.state&&j.state==="wait"){best=j;break}
        if(old.step<j.step||old.count<j.count)best=j
      }
      if(best)cue={at:t,id:best.id}
    },
    start(c,t,jobs,age,fixed,staticFrame){
      const h=this.height,dt=clamp(t-this.t,0,.24);
      const story=this.yard.port.cue;
      if(story&&story!==observed&&story.weight>=4&&this.yard.port.t-story.at<.6&&t-cut>26&&(!cue||t-cue.at>12)){
        cue={at:t,subject:story};cut=t;observed=story
      }
      const event=this.yard?.focus;
      if(event&&this.yard.clock-event.at<.4&&(!cue||t-cue.at>18)){
        cue={at:t,id:event.id,dock:event.kind==="queue"||event.kind==="handoff"}
      }
      this.ctx=c;this.t=t;
      let lens=this.auto&&!fixed?track(t,jobs,age):wide;
      const focused=jobs.findIndex(j=>j.id===this.inspect);
      if(this.auto&&!fixed&&focused>=0&&(age<0||age>10)){
        const [,x,y]=subject(focused,jobs,t);
        // The inspection drawer occupies the right side of the screen.
        lens=[2.15,x+113,y+10]
      }
      if(this.override)lens=this.override;
      if(this.clip)lens=compose(this.clip,t,jobs,(t%12)/12);
      if(staticFrame||fixed){velocity.fill(0);this.current=lens}
      else this.current=dolly(this.current,lens,dt);
      const [zoom,x,y]=this.current;
      const z=1+(zoom-1)*(h<435?.68:1);
      this.z=z;
      this.dx=clamp(W/2-z*x,W*(1-z),0);
      const lowerEdge=Math.min((floor-h)*(1-z),floor-11-337*z);
      this.dy=clamp(floor-h*.44-z*y,floor*(1-z),lowerEdge);
      const f=t/106,k=Math.floor(f)%3,blendTime=ease(((f%1)-.953)/.047);
      const index=this.place==="auto"?k:worlds.indexOf(this.place);
      const next=(index+1)%3;
      const fade=this.place==="auto"?blendTime:0;
      this.location=worlds[fade>.5?next:index];
      this.weatherMix=Math.abs(2*fade-1);
      // A change of shift must not replace a ship in the middle of a lift.
      const carrier=this.yard.port.ship;
      if(staticFrame||this.hull==null||this.trip!==carrier.laps){
        this.hull=this.location;this.trip=carrier.laps
      }
      this.plane(0);
      const top=floor-h;
      c.fillStyle="#071321";c.fillRect(0,top,W,h);
      const bg=(img,alpha)=>{
        if(!img.naturalWidth)return;
        const bw=W*(1.015+(z-1)*.17);
        const bh=Math.max(h*.94,bw*.402);
        const x0=-W*.0075+this.dx*.17;
        const y0=top+h*.013+(this.dy+this.z*floor-floor)*.018;
        c.globalAlpha=alpha;
        c.imageSmoothingEnabled=true;
        c.drawImage(img,x0,y0,bw,bh);
        c.imageSmoothingEnabled=false;c.globalAlpha=1
      };
      bg(art[index],1);if(fade>0)bg(art[next],fade);
      // Fade into the exposed sky and service deck, with no hard panorama boundary.
      const g=c.createLinearGradient(0,top,0,floor);
      g.addColorStop(0,"#040d19");g.addColorStop(.042,"#040d19");g.addColorStop(.18,"#06112200");
      g.addColorStop(.82,"#06112200");g.addColorStop(.965,"#061122");g.addColorStop(1,"#061122");
      c.fillStyle=g;c.fillRect(0,top,W,h);
      this.plane(.19);
      this.weather(false)
    },
    plane(depth){
      const c=this.ctx,ratio=c.canvas.width/W;
      const k=ratio*(1+(this.z-1)*depth);
      c.setTransform(k,0,0,k,ratio*this.dx*depth,ratio*(this.height-floor+this.dy*depth));
      c.globalAlpha=1;c.globalCompositeOperation="source-over";c.imageSmoothingEnabled=false
    },
    point(x,y,layer=1){
      const z=1+(this.z-1)*layer;
      return [(z*x+this.dx*layer)/W,(z*y+this.dy*layer+this.height-floor)/this.height]
    },
    // Express an anchor in a different camera plane so the hoist stays
    // attached to the ship while the rail and sky move in parallax.
    anchor(x,y,from,to){
      const k=1+(this.z-1)*to,j=1+(this.z-1)*from;
      return [(j*x+this.dx*(from-to))/k,(j*y+this.dy*(from-to))/k]
    },
    weather(close){
      const c=this.ctx,t=this.t,h=this.height;
      const snow=this.location==="glacier",ember=this.location==="ember";
      if(!snow&&!ember&&close)return;
      c.fillStyle=snow?"#e1faff":ember?"#ffd278":"#c1fff5";
      let i=0;
      for(const [x,y,b,a] of particles){
        if((i++%5===0)!==close)continue;
        if(snow||ember){
          const v=(y+t*(.028+b*.041)*(close?1.8:1))%1;
          const px=(x+W+t*(snow?7:2)+Math.sin(t*(.7+b)+a)*14+(this.yard?.wind||0)*v+this.yard.port.air.burst*v*.72)%W;
          const py=floor-(ember?v:1-v)*h;
          c.globalAlpha=(close?.86:.55)*Math.sin(Math.PI*v)*this.weatherMix;
          const size=close?2.5:b+.8;
          c.fillRect(px,py,size,ember?size*2:size)
        }else{
          c.globalAlpha=(.45+.42*Math.sin(a+t*1.6))*(1-y)*this.weatherMix;
          c.fillRect(x,floor-h+y*h*.6,b*1.8+.45,b*1.8+.45)
        }
      }
      c.globalAlpha=1
    }
  };
  window.director=api
})();
