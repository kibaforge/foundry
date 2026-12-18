/* A fixed-step yard simulation, independent of drawing and wall-clock frame rate.
   One parcel represents a batch of observed work, never a task-completion claim. */
(() => {
  "use strict";
  const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
  const dt=1/60, dock=576;
  const gates={orbit:[278,6],glacier:[445,33],ember:[385,17]};
  function createBot(id,x,index){
    return {id,x:x+index*75*(x<dock?1:-1),y:index?83:185,vx:0,vy:0,ax:0,ay:0,
      mode:index?"patrol":"pickup",load:false,theta:0,omega:0,rope:41,ticket:0,settling:0,elapsed:0}
  }
  function enter(b,mode){b.mode=mode;b.elapsed=0}
  function drive(b,x,y,wind,gravity){
    // Limited thrust and speed. Empty vehicles return in the higher lane.
    const limit=b.load?140:184;
    b.ax=clamp(9*(x-b.x)-5.9*b.vx,-limit,limit);
    b.ay=clamp(10*(y-b.y)-6.4*b.vy,-152,152);
    b.vx=clamp(b.vx+b.ax*dt,-118,118);
    b.vy=clamp(b.vy+b.ay*dt,-78,78);
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(!b.load)return;
    // Suspended mass in an accelerating reference frame. Angles are in radians.
    const cos=Math.cos(b.theta),sin=Math.sin(b.theta);
    const damping=b.mode==="landing"?2.7:1.15;
    // The landing bay shelters the rope as it enters the guide rails.
    const exposed=b.mode==="landing"?clamp(Math.abs(dock-b.x)/90,.19,1):1;
    const torque=(wind*exposed-b.ax)*cos-(gravity-b.ay)*sin;
    b.omega+=(torque/b.rope-damping*b.omega)*dt;
    b.theta+=b.omega*dt
  }
  class Yard {
    constructor(demo=false){
      this.demo=demo;this.clock=0;this.bank=0;this.lines=[];this.ticket=0;this.owner=null;
      this.wind=0;this.gravity=320;this.heat=0;this.voltage=1;this.belt=[];this.particles=[];this.delivered=0;
      this.focus=null;this.seed=37;this.transfers=0;
      this.port=new FoundryPort();this.frames=0;this.conveyor=0
    }
    random(){return (this.seed=Math.imul(this.seed,1664525)+1013904223>>>0)/4294967296}
    release(b){
      if(this.owner===b)this.owner=null;
      b.ticket=0
    }
    pulse(line,count=1){
      // Coalesce bursts rather than accumulating an unbounded backlog.
      line.stock=Math.min(5,line.stock+count)
    }
    sync(jobs){
      const retained=new Map(this.lines.map(l=>[l.job.id,l]));
      this.lines=jobs.map((job,i)=>{
        const source=jobs.length===1?260:i?1028:124;
        let line=retained.get(job.id);
        if(!line){
          line={job,source,stock:0,bots:[],energy:0,arrival:this.clock+2.8+i*1.7};
          if(job.state==="on")this.pulse(line,job.count)
        }else if(job.state==="on"){
          const before=line.job;
          if(before.state!=="on"||job.work!==before.work||job.step>before.step)this.pulse(line,job.step>before.step?2:1)
        }
        line.job=job;line.source=source;line.index=i;line.dir=source<dock?1:-1;
        const count=job.state==="on"?clamp(job.count,1,4):["wait","error","queue"].includes(job.state)?1:0;
        while(line.bots.length<count)line.bots.push(createBot(job.id+"-"+line.bots.length,source,line.bots.length));
        line.bots.length=count;
        for(const b of line.bots){
          if(job.state!=="on"){
            this.release(b);
            if(b.mode!=="hold")enter(b,"hold")
          }else if(b.mode==="hold")enter(b,b.load?"haul":"patrol")
        }
        return line
      });
      if(this.owner&&!this.lines.some(l=>l.bots.includes(this.owner)))this.owner=null;
      this.belt=this.belt.filter(item=>this.lines.includes(item.line))
    }
    advance(seconds,site="orbit"){
      this.bank+=Math.max(0,seconds);
      while(this.bank+1e-9>=dt){this.step(site);this.bank-=dt}
    }
    step(site){
      this.clock+=dt;
      if(++this.frames%3===0)this.port.advance(this,site);
      this.voltage=.38+.62*this.port.charge;
      const [g,w]=gates[site]||gates.orbit;
      this.gravity+=(g-this.gravity)*dt;
      const gust=1+.55*Math.cos(this.clock*.57)+.26*Math.sin(this.clock*2.4);
      this.wind+=(w*gust*.54+this.port.air.prevailing-this.wind)*dt;
      this.heat*=Math.exp(-dt*.24);
      let first=null;
      for(const line of this.lines){
        line.energy*=Math.exp(-dt*.21);
        if(this.demo&&line.job.state==="on"&&this.clock>=line.arrival){
          line.arrival+=3+this.random()*4;this.pulse(line)
        }
        for(const b of line.bots)if(b.ticket&&(!first||b.ticket<first.ticket))first=b;
      }
      if(!this.owner&&first){this.owner=first;enter(first,"landing")}
      for(const line of this.lines){
        const {source,dir,bots}=line;
        // One loading berth per line. An inbound bot must clear it first.
        let occupied=bots.some(b=>b.mode==="pickup"||b.mode==="lift"||b.load&&Math.abs(b.x-source)<102);
        for(const [i,b] of bots.entries()){
          b.elapsed+=dt;
          const sling=this.port.ship.lift?.post;
          const blocked=sling&&(sling.x-b.x)*dir>0&&(sling.x-dock)*dir<0;
          let x=source,y=185;
          const near=(tx,ty,r=4)=>Math.abs(b.x-tx)<r&&Math.abs(b.y-ty)<r;
          const sway=3*Math.sin(this.clock*2.1+i);
          const queueIndex=bots.filter(v=>v.ticket&&v.ticket<b.ticket).length;
          switch(b.mode){
            case "patrol":
              x=source+dir*(46+i*80+25*Math.sin(this.clock*.62+i));y=95+13*(i%2)+sway;
              if(!occupied&&line.stock){enter(b,"pickup");occupied=true}
              break;
            case "pickup":
              // Approach above the laden lane. Only descend over the pad.
              if(Math.abs(b.x-source)>26)y=76;
              if(near(source,185)&&b.elapsed>.24){
                if(!line.stock){enter(b,"patrol");break}
                line.stock--;b.load=true;b.theta=b.omega=0;b.settling=0;enter(b,"lift")
              }
              break;
            case "lift":
              y=141;if(b.y<148)enter(b,"haul");
              break;
            case "haul":
              x=dock-dir*128;y=152+sway;
              if(blocked){
                x=sling.x-dir*102;
                if(Math.abs(b.x-x)<16)this.focus={id:line.job.id,kind:"queue",at:this.clock}
              }else if(Math.abs(b.x-dock)<187){
                b.ticket=++this.ticket;enter(b,"queue");
                if(this.owner)this.focus={id:line.job.id,kind:"queue",at:this.clock}
              }
              break;
            case "queue":
              x=dock-dir*(126+queueIndex*93);y=148+queueIndex*14+sway;
              break;
            case "landing":{
              x=dock;y=Math.abs(x-b.x)>40?155:189;
              const stable=near(dock,189,2)&&Math.hypot(b.vx,b.vy)<6&&Math.abs(b.theta)<.13&&Math.abs(b.omega)<.21;
              b.settling=stable?b.settling+dt:0;
              if(b.settling>.16&&!this.belt.some(p=>Math.abs(p.x-dock)<19)){
                this.unload(b,line);enter(b,"clear")
              }
              break
            }
            case "clear":
              x=dock;y=85;
              if(b.y<118){this.release(b);enter(b,"return")}
              break;
            case "return":
              x=source;y=70+sway;
              if(Math.abs(b.x-source)<26)enter(b,"patrol");
              break;
            case "hold":
              x=source+dir*115;y=186+sway;
              break
          }
          // Keep loaded shuttles in order even during a sudden surge.
          if(b.mode==="haul"||b.mode==="queue"){
            for(const ahead of bots){
              if(ahead===b||!ahead.load||ahead.mode==="lift")continue;
              if((ahead.x-b.x)*dir>0&&(x-ahead.x)*dir>-91)x=ahead.x-dir*91
            }
          }
          const air=this.port.air.sample(b.x,b.y+34);
          drive(b,x,y,this.wind+.66*(air.wind-this.port.air.prevailing),this.gravity+.41*air.lift)
        }
      }
      const speed=(46+this.heat*14)*this.voltage;
      if(this.belt.length||this.lines.some(l=>l.job.state==="on"))this.conveyor+=speed*dt;
      for(const p of this.belt){
        p.x-=p.line.dir*speed*dt;
        if(Math.abs(p.x-dock)>199){
          p.used=true;p.line.energy=Math.min(1,p.line.energy+.82);this.delivered++;
          this.sparks(p.x,326,16)
        }
      }
      this.belt=this.belt.filter(p=>!p.used);
      for(const a of this.particles){
        a.x+=a.vx*dt;a.y+=a.vy*dt;a.t-=dt;
        a.vy+=this.gravity*.59*dt;a.vx+=(this.wind-a.vx)*dt*.36
      }
      this.particles=this.particles.filter(a=>a.t>0&&a.y<339)
    }
    unload(b,line){
      b.load=false;this.transfers++;this.heat=Math.min(1,this.heat+.65);
      this.port.air.inject(dock,244,.99,.48,0,-66);
      this.port.puff(dock,250,7,.76);
      this.focus={id:line.job.id,kind:"handoff",at:this.clock};
      this.belt.push({x:dock,line});this.sparks(dock,258,25)
    }
    sparks(x,y,n){
      for(let i=0;i<n;i++)this.particles.push({x,y,vx:(this.random()-.5)*143,vy:-this.random()*85,t:.28+this.random()*.62})
    }
  }
  globalThis.FoundryYard=Yard;
})();
