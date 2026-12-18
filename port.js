/* Small shared rules for the side-view harbor. State, fixed steps and conserved
   freight live here. No renderer, wall clock, project metadata or network. */
(() => {
  "use strict";
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const w=72,h=24,cell=16,top=-48,step=1/20;
  const at=(x,y)=>clamp(Math.floor(x/cell),1,w-2)+w*clamp(Math.floor((y-top)/cell),1,h-2);
  const array=()=>new Float32Array(w*h);
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const channel=()=>({now:array(),next:array()});
  class Air {
    constructor(){
      this.supply=channel();this.demand=channel();
      this.heat=channel();this.mist=channel();this.u=channel();this.v=channel();
      this.home=array();this.away=array();this.rain=array();this.flow=0;this.wet=0;
      this.mean=0;this.condensed=0;this.burst=0;this.prevailing=0
    }
    // Each cell receives a signal only from immediate neighbors. Trails lower
    // local travel cost but never constitute a source of goods or demand.
    signal(field,trail){
      const {now:a,next:b}=field;
      for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
        const n=j*w+i;
        b[n]=Math.max(a[n]*.83,
          Math.max(a[n-1],a[n+1],a[n-w],a[n+w])*(.938+.037*trail[n]),
          Math.max(a[n-w-1],a[n-w+1],a[n+w-1],a[n+w+1])*(.914+.046*trail[n]))
      }
      field.now=b;field.next=a
    }
    inject(x,y,heat,mist,dx=0,dy=0){
      const k=at(x,y);
      this.heat.now[k]+=heat;this.mist.now[k]+=mist;
      this.u.now[k]+=dx;this.v.now[k]+=dy
    }
    advance(t,site){
      const base=site==="glacier"?17:site==="ember"?9:3;
      this.prevailing+=(base*(.7+Math.sin(t*.31)+.51*Math.sin(t*.89))+this.burst-this.prevailing)*.13;
      this.burst*=.954;
      const heat=this.heat,mist=this.mist,u=this.u,v=this.v;
      const threshold=site==="glacier"?.079:site==="ember"?.22:.123;
      let wet=0,mean=0;
      for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
        const n=j*w+i;
        // Backtrace the parcel and bilinearly sample the preceding air mass.
        const x=clamp(i-(u.now[n]+this.prevailing)*step/cell,.01,w-1.01);
        const y=clamp(j-v.now[n]*step/cell,.01,h-1.01);
        const l=x|0,k=y|0,m=k*w+l,ax=x-l,ay=y-k;
        const a=(1-ax)*(1-ay),b=ax*(1-ay),c=(1-ax)*ay,d=ax*ay;
        const sample=f=>a*f[m]+b*f[m+1]+c*f[m+w]+d*f[m+w+1];
        const temp=Math.min(3,sample(heat.now)*.975),vapor=sample(mist.now)*.993;
        const drops=Math.max(0,vapor-threshold-.19*temp)*.17;
        heat.next[n]=temp;
        mist.next[n]=vapor-drops;
        u.next[n]=clamp(sample(u.now)*.942+(heat.now[n-1]-heat.now[n+1])*2,-90,90);
        v.next[n]=clamp(sample(v.now)*.94-temp*5.9+drops*35,-88,75);
        this.rain[n]=Math.min(1,(this.rain[n]*.64+this.rain[n-w]*.32)+drops*3);
        // The vertical update is deliberately top to bottom so water drains.
        this.home[n]*=.994;this.away[n]*=.994;
        wet+=this.rain[n];mean+=temp;this.condensed+=drops
      }
      this.wet=wet;this.mean=mean;
      for(const a of [heat,mist,u,v]){const f=a.now;a.now=a.next;a.next=f}
      this.signal(this.supply,this.home);this.signal(this.demand,this.away)
    }
    sample(x,y){
      const n=at(x,y);
      return {wind:this.u.now[n]+this.prevailing,lift:this.v.now[n],temp:this.heat.now[n],rain:this.rain[n]}
    }
  }

  class Port {
    constructor(seed=91,count=10){
      this.seed=seed;this.t=0;this.tick=0;this.air=new Air();
      this.counters={made:0,spent:0,lifts:0,handoffs:0,missed:0,reversed:0,discharges:0};
      this.events=[];this.routes={};this.motes=[];this.birds=[];
      this.sites=[];this.traffic=[];this.cue=null;
      this.charge=1;this.shaft=0;this.impulse=0;
      this.load=[0,0];this.particles=[];this.spin=.75;
      const buffer=(id,x,y,n,capacity=7)=>{
        const s={id,x,y,capacity,pack:[],target:1,heat:0,pressure:0,light:0,
          lock:0,work:0,speed:0,phase:0,shaft:0,vent:0,power:1,enabled:true};
        for(let i=0;i<n;i++)this.create(s);
        return s
      };
      // Position, initial inventory, mechanical draw and local generation.
      // No edges or destinations are provided to the autonomous workers.
      for(const [id,x,y,n,use,gen] of [
        ["kiln",124,245,2,.021,0],["wheel",376,248,4,.004,.118],
        ["west",461,234,3,.003,0],["lift",576,230,1,.018,0],
        ["cells",776,249,1,.025,.058],["east",872,234,0,.008,0],
        ["works",1028,248,1,.033,0]
      ])this.sites.push(Object.assign(buffer(id,x,y,n),{use,gen,acc:this.random(),work:this.random()*.7,rail:id==="east"||id==="west"}));
      this.posts=this.sites.filter(s=>s.rail);
      this.machines=[this.sites[0],this.sites[1],this.sites[4],this.sites[6]];
      const carrier=(id,x,y,n,speed)=>Object.assign(buffer(id,x,y,n,5),{
        speed,v:speed,roll:0,braking:0,target:.55,station:null,wait:0,lift:null,
        visited:-1,transfers:0,cable:0,sway:0,omega:0,bob:0,alert:0,laps:0
      });
      this.rail=carrier("rail",62,290,0,53);
      this.ship=carrier("ship",302,15,5,34);
      this.traffic.push(this.rail,this.ship);
      for(let i=0;i<count;i++){
        const x=50+this.random()*1040,y=118+this.random()*100;
        this.motes.push({id:i,x,y,vx:(this.random()-.5)*26,vy:0,battery:.62+.38*this.random(),
          pack:[],age:0,bias:this.random()*6.28,streak:[],visits:0,last:null,spin:this.random()*5,turn:0})
      }
      for(let i=0;i<11;i++)this.birds.push({x:319+this.random()*107,y:106+this.random()*43,
        vx:15+this.random()*10,vy:this.random()*9-4,phase:this.random()*6.28});
    }
    random(){return (this.seed=Math.imul(1664525,this.seed)+1013904223>>>0)/4294967296}
    create(s){
      if(s.pack.length>=s.capacity)return;
      const id=++this.counters.made;
      s.pack.push({id,origin:s.id,trail:[s.id],birth:this.tick})
    }
    trace(packet,site){
      packet.trail.push(site.id);
      if(packet.trail.length>10)packet.trail.shift()
    }
    event(kind,x,y,weight=1,item=null){
      const record={kind,x,y,weight,at:this.t,packet:item?.id,trail:item?.trail.slice()};
      if(!this.cue||this.t-this.cue.at>7||weight>this.cue.weight)this.cue=record;
      this.events.push(record);if(this.events.length>56)this.events.shift()
    }
    impulseAt(x,y,force=80){
      const a=this.air;
      a.burst=clamp(a.burst+force,-105,105);this.impulse=clamp(Math.abs(force)*.009,0,1);
      for(let i=-3;i<=3;i++)a.inject(x+i*16,y,.6,.32,i*17,-64);
    }
    machine(s,load){
      const n=at(s.x,s.y);
      s.light*=.90;s.lock=Math.max(0,s.lock-1);
      const drive=s.enabled?(s.pack.length?.92:.19):0;
      s.power+=(drive-s.power)*.085;
      const wind=Math.abs(this.air.u.now[n]+this.air.prevailing);
      const harvest=s.enabled?s.gen*(1.42+Math.min(1.15,wind*.042))*(1-s.heat*.34):0;
      s.acc+=step*harvest;
      if(s.acc>=1&&s.pack.length<s.capacity){this.create(s);s.acc-=1;s.light=1}
      s.acc=Math.min(s.acc,1);
      s.target=s.enabled?clamp(1+load*.62-s.gen*7,0,2.3):0;
      s.work+=s.enabled?s.use*step*(1.78+load*1.81)*(.55+.45*s.power):0;
      if(s.work>=1&&s.pack.length){
        const p=s.pack.shift();this.counters.spent++;s.work-=1;s.heat+=.18;s.light=1;
        this.event("used",s.x,s.y,1,p)
      }
      s.work=Math.min(s.work,1);
      s.speed+=((s.enabled?.16+.84*s.power:0)*(.36+.57*load)-s.speed)*.075;
      s.phase+=step*s.speed;
      const cooling=(.14+.003*wind+.4*this.air.rain[n])*s.heat;
      s.heat=clamp(s.heat+step*(s.speed*.078+harvest*.22-cooling),0,1.6);
      s.pressure+=step*(.095*s.heat+.035*load);
      if(s.pressure>.78){s.vent=1;s.pressure*=.16;this.counters.discharges++;this.event("vent",s.x,s.y,2)}
      s.vent*=.91;
      if(s.vent>.012){
        this.air.inject(s.x-18,s.y+10,.23*s.vent,.44*s.vent,-12*s.vent,-37*s.vent);
        this.puff(s.x-18,s.y+10,1,s.vent)
      }
    }
    puff(x,y,n,force){
      for(let j=0;j<n&&this.particles.length<130;j++)this.particles.push({
        x:x+this.random()*7-3,y,vx:(this.random()-.5)*30,vy:-13-this.random()*28,
        life:1.3+this.random()*2,age:0,size:2+this.random()*3,force
      })
    }
    disperse(){
      for(const p of this.particles){
        const a=this.air.sample(p.x,p.y);p.age+=step;
        p.vx+=(a.wind-p.vx)*.09;p.vy+=(a.lift-9-p.vy)*.082;
        p.x+=p.vx*step;p.y+=p.vy*step
      }
      this.particles=this.particles.filter(p=>p.age<p.life)
    }
    // A free pickup slot advertises a surplus. A hungry motor advertises a
    // deficit. Sensing is short range, regardless of map dimensions.
    broadcast(s){
      if(!s.enabled||s.lock||s.busy)return;
      const n=at(s.x,s.y),excess=s.pack.length-s.target;
      if(excess>=.95)this.air.supply.now[n]=Math.min(1.45,.76+excess*.12);
      if(excess<-.45)this.air.demand.now[n]=Math.min(1.65,.67-.32*excess+.1*s.work)
    }

    courier(b){
      const air=this.air,n=at(b.x,b.y),full=b.pack.length>0;
      const field=full?air.demand.now:air.supply.now;
      const back=full?air.home:air.away;
      const heading=Math.atan2(b.vy,b.vx);
      let bx=0,by=0,score=-Infinity;
      // Sample one ring of nearby cells. Inertia keeps a weak or ambiguous
      // gradient from turning all couriers into a synchronized procession.
      for(let k=0;k<12;k++){
        const angle=k*Math.PI/6,dx=Math.cos(angle),dy=Math.sin(angle);
        const q=at(b.x+dx*28,b.y+dy*28);
        const signal=field[q];
        const scent=signal*(1+.13*(full?air.away[q]:air.home[q]));
        const value=scent+.019*Math.cos(angle-heading)-.16*air.heat.now[q]+.004*Math.sin(k+b.bias);
        if(value>score){score=value;bx=dx;by=dy}
      }
      if(score<.07){
        const scan=b.bias+this.t*.38;
        bx=Math.cos(scan);by=Math.sin(scan)*.64+(190-b.y)*.008
      }
      // A pad is only identifiable inside visual range.
      let near=null,radius=52;
      for(const s of this.sites){
        if(s.busy||s.lock||!s.enabled||s.id===b.last&&b.age<4)continue;
        const excess=s.pack.length-s.target;
        if(full?excess>=-.45:excess<.95)continue;
        const d=distance(b,s);
        if(d<radius){near=s;radius=d}
      }
      if(near){
        bx=(near.x-b.x)/Math.max(13,radius);by=(near.y-b.y)/Math.max(13,radius);
        if(radius<12){
          if(full){
            const p=b.pack.pop();
            this.trace(p,near);near.pack.push(p);
            this.event("delivery",near.x,near.y,2,p);
            this.counters.handoffs++;
            const route=b.last+">"+near.id;
            this.routes[route]=(this.routes[route]||0)+1;
            b.visits++;b.battery=Math.min(1,b.battery+.28)
          }else{
            const p=near.pack.shift();b.pack.push(p);
            this.trace(p,{id:"courier"});b.battery=1
          }
          b.last=near.id;near.lock=9;near.light=1;
          b.age=0;b.vy=-38;by=-1;
          air.supply.now[at(near.x,near.y)]=0;
          air.demand.now[at(near.x,near.y)]=0
        }
      }
      if(b.last&&b.age<8)back[n]=Math.min(1,back[n]+.08*Math.exp(-b.age*.21));
      let sx=0,sy=0;
      for(const o of this.motes)if(o!==b){
        const dx=b.x-o.x,dy=b.y-o.y,d=Math.hypot(dx,dy);
        if(d>28)continue;
        const push=Math.max(0,28-d)*3/Math.max(d,.1);
        sx+=dx*push;sy+=dy*push
      }
      const speed=(full?51:67)*(.53+.47*b.battery);
      // Rotor wash, slings and other bodies compete for the same space.
      for(const o of this.neighbors){
        const dx=b.x-o.x,dy=b.y-o.y;
        const d=Math.hypot(dx,dy*1.32);
        if(d>=68)continue;
        const push=(68-d)*1.45/Math.max(1,d);
        sx+=push*dx;sy+=push*dy
      }
      if(this.ship.lift&&b.y<this.ship.lift.post.y){
        const dx=b.x-this.ship.x;
        if(Math.abs(dx)<41)sx+=Math.sign(dx||1)*(41-Math.abs(dx))*2
      }
      const wind=air.prevailing+air.u.now[n];
      const flutter=Math.sin(this.t*1.9+b.bias);
      b.vx+=(bx*speed+sx+wind*.57+flutter*4-b.vx)*.17;
      b.vy+=(by*speed+sy+air.v.now[n]*.62-7*flutter-b.vy)*.17;
      b.battery=clamp(b.battery+(.005-Math.hypot(b.vx,b.vy)*.00037)*step,.05,1);
      if(b.x<30)b.vx+=7;if(b.x>1122)b.vx-=7;
      if(b.y<49)b.vy+=9;if(b.y>256)b.vy-=12;
      b.x=clamp(b.x+b.vx*step,14,1138);b.y=clamp(b.y+b.vy*step,27,270);
      b.age+=step;
      if(this.tick%2===0){
        b.streak.push([b.x,b.y]);if(b.streak.length>9)b.streak.shift()
      }
    }
    flock(){
      for(const b of this.birds){
        const n=at(b.x,b.y);
        let fx=0,fy=0,k=0;
        for(const other of this.birds){
          if(other===b)continue;
          const dx=other.x-b.x,dy=other.y-b.y,d=Math.hypot(dx,dy);
          if(d>82)continue;
          const repel=Math.max(0,18-d)*3/Math.max(1,d);
          fx+=(other.vx-b.vx)*.92+dx*(.32-repel);
          fy+=(other.vy-b.vy)*.92+dy*(.32-repel);k++
        }
        const spread=Math.max(1,k);
        const dx=b.x-this.ship.x,dy=b.y-this.ship.y;
        const wake=clamp(1-Math.hypot(dx*.65,dy)/121,0,1);
        b.vx+=step*(fx/spread+(19-b.vx)*.34+this.air.prevailing*.28+dx*wake*.75);
        b.vy+=step*(fy/spread+(123-b.y)*.27+this.air.v.now[n]*.57+
          dy*wake*1.3+Math.sin(this.t*1.4+b.phase)*8);
        b.vx=clamp(b.vx,-18,57);b.vy=clamp(b.vy,-47,47);
        b.x+=b.vx*step;b.y=clamp(b.y+b.vy*step,20,225);
        if(b.x>1192)b.x=-22;if(b.x<-45)b.x=1182
      }
    }
    // Both kinds of carrier use the same exchange. A lift can run either way.
    // A post has one working envelope. A second carrier waits or moves on.
    imbalance(v,s){
      return v.pack.length-v.target-(s.pack.length-s.target)
    }
    begin(v,s){
      if(v===this.ship&&this.neighbors.some(b=>b.load&&Math.abs(b.x-s.x)<72))return false;
      const delta=this.imbalance(v,s);
      const [src,dst]=delta>0?[v,s]:[s,v];
      if(Math.abs(delta)<1.01||!src.pack.length||dst.pack.length>=dst.capacity||s.busy)return false;
      s.busy=true;
      const p=src===s?src.pack.pop():src.pack.shift();
      v.lift={p,post:s,out:src===v,f:src===v?0:1,speed:0};
      v.sway=0;v.omega=0;v.transfers++;
      if(src===s)this.counters.reversed++;
      this.event("hoist",s.x,s.y,4,p);
      return true
    }
    moveLoad(v){
      const lift=v.lift,post=lift.post,ship=v===this.ship;
      const span=ship?Math.max(80,post.y-v.y-34):v.y-post.y;
      const dir=lift.out?1:-1;
      const wind=this.air.sample(post.x,post.y-63).wind;
      const reach=clamp((lift.out?1-lift.f:lift.f)*span/47,.13,1);
      // Guide rails catch the line in the last few metres.
      const length=16+span*lift.f;
      v.omega+=step*((wind*reach-v.braking)*Math.cos(v.sway)/length-
        320*Math.sin(v.sway)/length-(1.48+2*(1-reach))*v.omega);
      v.sway=clamp(v.sway+step*v.omega,-.46,.46);
      const clear=Math.abs(v.sway)*length<7||reach>.24;
      if(clear){
        lift.speed+=((ship?78:43)*(.52+.48*this.charge)-lift.speed)*.18;
        lift.f=clamp(lift.f+dir*lift.speed*step/span,0,1)
      }
      if(lift.f!==(lift.out?1:0)||Math.abs(v.omega)>.25)return;
      const dst=lift.out?post:v;
      dst.pack.push(lift.p);this.trace(lift.p,dst);dst.light=1;
      this.event("landed",post.x,post.y,3,lift.p);
      this.counters.lifts++;post.busy=false;post.lock=7;v.lift=null;v.wait=0
    }
    drive(v){
      const ship=v===this.ship;
      const wind=this.air.prevailing;
      const grip=1-this.air.rain[at(v.x,241)]*.51;
      const thrust=(ship?19:42)*(.65+this.charge*.35)/(1+v.pack.length*.11);
      const brake=thrust*(ship?.89:grip);
      const desired=ship?clamp(v.speed+wind*.44,14,52):v.speed*(.74+this.charge*.26);
      v.alert=Math.max(0,v.alert-step);
      if(!v.station){
        const look=24+v.v*v.v/(2*brake);
        for(const s of this.posts){
          if(!s.enabled||s.x<=v.visited||s.x<v.x-.25||s.x-v.x>look)continue;
          const neighbors=this.traffic.filter(u=>u!==v&&u.station===s);
          const incoming=neighbors.reduce((n,u)=>n+Math.sign(this.imbalance(u,s)),0);
          const delta=this.imbalance(v,s)-incoming;
          if(Math.abs(delta)>=1.01&&(delta<0||v.pack.length)){v.station=s;break}
          if(s.x-v.x<4)v.visited=s.x
        }
      }
      const s=v.station;
      const left=s?s.x-v.x:Infinity;
      const target=s?Math.min(desired,Math.sqrt(Math.max(0,2*brake*left))):desired;
      v.braking=clamp((target-v.v)/step,-brake,thrust);
      v.v=Math.max(0,v.v+step*v.braking);
      v.x+=step*v.v;v.roll+=step*v.v;
      if(ship){
        v.bob+=(Math.sin(this.t*.56)*4+Math.cos(this.t*.28)*6+wind*.06-v.bob)*.054;
        v.y=15+v.bob;
        if(v.x>0&&v.x<1152)this.air.inject(v.x-89,v.y+.6,.027,.022,-2,1)
      }else if(v.braking<-3){
        const heat=-v.braking*v.v*.00011;
        v.heat+=step*heat;
        this.air.inject(v.x+65,v.y,heat,.035,-1,-6)
      }
      v.heat*=.986;
      if(!ship&&v.heat>.022&&this.tick%2===0)this.puff(v.x+65,v.y-4,1,Math.min(1,v.heat*6));
      if(s&&left<=.36){
        v.x=s.x;v.v=0;v.braking=0;
        if(v.lift)this.moveLoad(v);
        else{
          v.wait+=step;
          if(s.busy){v.alert=.26;if(this.tick%9===0)this.event("waiting",s.x,s.y,3)}
          if(!s.busy&&!s.lock&&s.enabled&&v.transfers<2&&v.wait>.27&&this.begin(v,s))return;
          if(v.wait>(s.busy||s.lock?4.8:v.transfers?.6:1.6)||!s.enabled){
            if(!v.transfers)this.counters.missed++;
            v.visited=s.x;v.station=null;v.wait=0;v.transfers=0
          }
        }
      }
      if(v.x>(ship?1320:1420)){
        v.x=ship?-158:-113;v.visited=-1;v.laps++;
        if(ship)while(v.pack.length<v.capacity)this.create(v)
      }
    }

    // State advances at 20 Hz. Keep the previous physical sample for the
    // presentation layer, including suspended freight and articulated motion.
    remember(v){
      v.lastX=v.x;v.lastY=v.y;
      if(v.lift)v.lift.was=v.lift.f;
      if(v.bob!==undefined)v.lastBob=v.bob
    }
    sample(alpha=1){
      if(alpha>=1||!this.tick)return this;
      const frame=Object.create(this);
      const mix=(a,b)=>a==null||Math.abs(a-b)>290?b:a+(b-a)*alpha;
      const body=v=>{
        const a=Object.create(v);
        a.x=mix(v.lastX,v.x);a.y=mix(v.lastY,v.y);
        if(v.bob!==undefined)a.bob=mix(v.lastBob,v.bob);
        if(v.lift)a.lift={...v.lift,f:mix(v.lift.was,v.lift.f)};
        return a
      };
      frame.rail=body(this.rail);frame.ship=body(this.ship);
      frame.traffic=[frame.rail,frame.ship];
      frame.motes=this.motes.map(body);frame.birds=this.birds.map(body);
      return frame
    }
    advance(yard,site){
      for(const v of this.traffic)this.remember(v);
      for(const v of this.motes)this.remember(v);
      for(const v of this.birds)this.remember(v);
      this.tick++;this.t=this.tick*step;
      this.air.advance(this.t,site);
      this.impulse*=.96;
      const lines=yard?.lines||[];
      this.neighbors=lines.flatMap(l=>l.bots);
      let motors=0;
      for(let i=0;i<2;i++){
        const l=lines[i]||(i===1&&lines.length===1?lines[0]:null);
        const active=l?.job.state==="on";
        const draw=active?.63+.12*l.bots.length+.06*l.stock+.25*l.energy:.04;
        this.load[i]+=(draw-this.load[i])*.08;
        if(!l||l!==lines[i])continue;
        for(const b of l.bots){
          const force=b.mode==="hold"?.15:b.load?1.35:1;
          motors+=force;
          this.air.inject(b.x,b.y+20,.038*force,.006,-b.vx*.011,19*force)
        }
      }
      const total=(this.load[0]+this.load[1])*.5;
      let available=0;
      for(const s of this.sites){
        this.machine(s,s.id==="lift"?total+(yard?.heat||0)*.7:this.load[+(s.x>576)]);
        this.broadcast(s);available+=s.power
      }
      for(const v of this.traffic)this.drive(v);
      const current=clamp(.36+available*.103-motors*.022-((this.rail.lift||this.ship.lift) ? .055 : 0),.36,1);
      this.charge+=(current-this.charge)*.035;
      this.shaft+=step*this.charge;this.spin+=(this.charge-this.spin)*.05;
      for(const b of this.motes)this.courier(b);
      this.flock();this.disperse()
      this.neighbors=null
    }
    inventory(){
      const items=[...this.sites,...this.traffic,...this.motes].flatMap(s=>s.pack);
      for(const v of this.traffic)if(v.lift)items.push(v.lift.p);
      return items
    }
  }
  globalThis.FoundryPort=Port
})();
