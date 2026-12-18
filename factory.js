/* Port machinery. Logical pixels keep all the moving parts on the same grid. */
(() => {
  "use strict";
  const W=1152,H=384, floor=337, stations=[124,376,776,1028];
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const canvas=document.querySelector("#mill");
  const lens=window.director;
  const front=canvas.getContext("2d",{alpha:false});
  const pet=document.querySelector("#cat");
  const shortNames={orbit:"Orbital docks",glacier:"Ice station",ember:"Ember range"};
  function resize(){
    const size=canvas.getBoundingClientRect();
    if(!size.width||!size.height)return;
    lens.height=Math.max(325,Math.min(840,Math.round(W*size.height/size.width)));
    canvas.width=W*1.5;canvas.height=Math.round(lens.height*1.5)
  }
  resize();
  let c=front, seed=38, time=0, lines=[], active=0, motion=true;
  const dark="#08111c", deep="#101e2c", steel="#203547", mid="#375269", high="#65859a",
    sky="#9ec2cb", amber="#f59936", sun="#ffe29e", oxide="#a84725", gold="#fcb648",
    mint="#61ffdb", aqua="#2fc8c9", white="#eef7e9", red="#ff6046";
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function r(x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
  function line(x,y,X,Y,col,size=1){
    const n=Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y)))||1;
    for(let i=0;i<=n;i++) r(x+(X-x)*i/n,y+(Y-y)*i/n,size,size,col);
  }
  function ellipse(x,y,w,h,col){
    for(let j=-h;j<=h;j++){
      const a=Math.round(Math.sqrt(1-j*j/(h*h))*w);r(x-a,y+j,2*a+1,1,col)
    }
  }
  function block(x,y,w,h,color=steel,top=high,side=deep){
    r(x-1,y-1,w+2,h+2,dark);r(x,y,w,h,color);r(x,y,w,1,top);
    r(x+w-3,y+1,3,h-1,side);r(x,y+h-2,w,2,side);
  }
  function pipe(x,y,n,vertical=false,color=mid){
    let i=0;for(const k of [dark,high,color,color,deep,dark]){
      if(vertical)r(x+i,y,1,n,k);else r(x,y+i,n,1,k);i++
    }
    for(let a=9;a<n-3;a+=22){
      if(vertical)block(x-1,y+a,8,3);else block(x+a,y-1,3,8)
    }
  }
  function stripes(x,y,w,col=gold){
    r(x,y,w,5,dark);
    for(let a=1;a<w-6;a+=8)line(x+a,y+3,x+a+3,y,col,2)
  }
  function windows(x,y,n,rows=1){
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const col=rnd()<.27?mid:rnd()<.24?"#e97431":sun;
      r(x+i*5,y+j*6,3,4,dark); r(x+i*5,y+j*6,3,2,col)
    }
  }
  function cable(x,y,X,Y,dip){
    for(let i=0;i<=X-x;i++){
      const t=i/(X-x);r(x+i,y+(Y-y)*t+4*t*(1-t)*dip,1,1,deep)
    }
  }
  function rail(x,y,w){
    r(x,y,w,1,high);r(x,y+1,w,1,dark);r(x,y+5,w,1,mid);
    for(let i=0;i<w;i+=10)r(x+i,y,1,11,deep)
  }
  const bulbs=[];
  function mast(x,y,h){
    line(x-4,y,x,y-h,deep,2);line(x+4,y,x,y-h,deep,2);
    r(x,y-h-10,1,h+10,dark);
    for(let j=0;j<h-3;j+=5)line(x-3,y-j,x+3,y-j-4,steel)
    r(x-3,y-h+1,8,2,mid);r(x-1,y-h-5,3,6,oxide); bulbs.push([x,y-h-11]);
  }
  function cache(draw){
    const sheet=document.createElement("canvas");sheet.width=W; sheet.height=H;
    c=sheet.getContext("2d");draw();c=front;return sheet
  }
  const haze=cache(()=>{
    for(const [x,dir] of [[0,1],[W,-1]]){
      for(let i=0;i<24;i++){
        const w=9+rnd()*22, y=233+rnd()*40+i*2.35;
        const xx=x+dir*i*15-w/2;
        r(xx,y,w,337-y,"#162738");r(xx+1,y+1,w-2,3,mid);
        r(xx+3,y-5,5,5,steel);r(xx+8,y-12,1,14,deep);
        windows(xx+2,y+7,Math.floor(w/5)-1,3);
        if(i%5===1)mast(xx+3,y,25)
      }
    }
    for(const [x,h] of [[15,102],[259,52],[875,51],[1136,104]]){
      mast(x,310,h);r(x-6,315-h,15,2,deep);r(x-4,317-h,2,5,mid);r(x+5,317-h,2,5,mid)
    }
    for(const dy of [0,4,9]){
      cable(16,210+dy,259,264+dy,40);cable(875,264+dy,1137,209+dy,39);
    }
    r(0,313,W,25,"#10202e");
    for(let x=-12;x<W;x+=33){
      line(x,315,x+27,334,mid,3);line(x+27,315,x,334,mid,3);r(x,315,2,24,steel)
    }
    r(0,312,W,2,high);r(0,315,W,1,dark);r(0,311,W,1,amber);
    rail(0,302,W);
  });
  function housing(x,y,w,h){
    block(x,y,w,h,steel,sky);
    block(x+3,y+3,w-6,h-5,mid,high);
    for(let i=7;i<w-7;i+=11){r(x+i,y+6,6,h-13,steel);r(x+i+1,y+7,2,h-16,deep)}
    pipe(x-3,y+4,h-5,true); pipe(x+w-4,y+5,h-5,true);
    r(x,y+h-7,w,2,dark);r(x+3,y+h-5,w-6,2,oxide);
  }
  // Each production line has a different mechanical silhouette.
  function station(x,i){
    const y=floor;
    block(x-53,y-10,106,15);stripes(x-48,y-9,98);
    block(x-39,y-18,78,10,mid);r(x-34,y-14,67,3,dark);
    if(i===0){ // induction furnace
      for(const offset of [-31,17]){
        block(x+offset,y-67,14,49);pipe(x+offset+2,y-65,46,true);
        block(x+offset-1,y-73,16,9,oxide,gold);stripes(x+offset-1,y-65,16)
      }
      housing(x-27,y-55,54,37);block(x-23,y-60,46,7,oxide,gold);
      block(x-17,y-49,34,28,oxide,amber);block(x-14,y-46,28,22,dark,steel);
      for(let j=0;j<3;j++)r(x-22,y-41+j*6,4,2,gold);
      rail(x-44,y-29,14);rail(x+30,y-29,14)
    }else if(i===1){ // turbine room
      block(x-38,y-54,21,37);windows(x-35,y-50,3,2);
      mast(x-31,y-55,13);block(x+14,y-49,22,32,mid);windows(x+17,y-45,3);
      pipe(x+29,y-40,22,true);pipe(x-42,y-26,84);
      housing(x-23,y-63,46,45);stripes(x-20,y-61,40);
      for(const [n,col] of [[20,dark],[19,high],[17,steel],[15,dark]])ellipse(x,y-37,n,n,col)
    }else if(i===2){ // vertical cells
      pipe(x-38,y-46,73);
      for(let k=-1;k<=1;k++){
        const xx=x+k*23, yy=y-68+Math.abs(k)*10;
        block(xx-9,yy,18,y-yy-18,mid,sky);
        block(xx-6,yy+6,12,y-yy-28,dark,steel);
        block(xx-10,yy-2,20,7,oxide,gold);pipe(xx-9,y-24,19);
        r(xx-6,yy+1,10,1,amber)
      }
      rail(x-39,y-28,80);
    }else{ // dispatch gantry
      housing(x-33,y-56,66,38);block(x-37,y-64,74,10,oxide,gold);
      stripes(x-32,y-61,46);windows(x+17,y-60,3);
      block(x-24,y-51,48,32,dark,high);r(x-18,y-46,36,27,deep);
      for(let j=0;j<3;j++)r(x-21,y-49+j*3,42,2,mid);
      block(x-32,y-71,24,6);pipe(x+30,y-69,49,true);
      mast(x+21,y-65,12);
    }
    for(const k of [-1,1]){
      const xx=x+k*41;
      block(xx-6,y-21,12,12,mid); r(xx-3,y-18,5,5,dark);r(xx-2,y-17,3,2,high)
    }
  }
  const deck=cache(()=>{
    r(0,floor,W,H-floor,dark);
    for(let x=0;x<W;x+=50){
      block(x,floor+7,48,22,deep,mid,dark);
      line(x+3,floor+10,x+18,floor+25,steel,3);line(x+46,floor+10,x+31,floor+25,steel,3);
      block(x+14,floor+11,22,12,steel,mid);
      for(let a=0;a<4;a++)r(x+16+a*4,floor+14,2,6,dark);
      r(x+39,floor+12,4,2,rnd()>.4?amber:mid);
      if(x%150===0)stripes(x+4,floor+22,42,oxide)
    }
    for(let x=0;x<W;x+=175)pipe(x,floor+30,168);
    pipe(0,floor+37,W);r(0,floor-1,W,2,high);r(0,floor+3,W,3,steel);
    for(let x=0;x<W;x+=75){rail(x,floor-12,42);r(x+2,floor+6,8,2,amber)}
    stations.forEach(station);
    for(const x of [8,221,461,686,923,1136]){
      block(x-7,floor-8,15,12); r(x,floor-36,2,28,steel);r(x+2,floor-35,1,29,high);
      block(x-5,floor-37,13,4);r(x-3,floor-35,9,2,sun)
    }
    for(const x of [42,286,478,668,862,1103]){
      block(x-8,floor-10,16,10,mid);block(x-4,floor-15,8,6,oxide,amber)
    }
    block(537,floor-9,78,12);stripes(541,floor-7,70);
    block(547,floor-14,58,6,steel,high);
    r(0,H-4,W,4,dark)
  });
  const lights=new Map();
  function glow(x,y,size,color,intensity=.65){
    if(!lights.has(color)){
      const l=document.createElement("canvas");l.width=l.height=96;
      const ctx=l.getContext("2d"),g=ctx.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,color);g.addColorStop(.28,color+"77");g.addColorStop(1,color+"00");
      ctx.fillStyle=g;ctx.fillRect(0,0,96,96);lights.set(color,l)
    }
    c.globalAlpha=intensity;c.globalCompositeOperation="lighter";
    c.drawImage(lights.get(color),x-size,y-size,size*2,size*2);
    c.globalAlpha=1;c.globalCompositeOperation="source-over"
  }
  function crate(x,y,col){
    block(x-7,y-11,14,11,steel,high);r(x-5,y-10,10,7,deep);
    r(x-5,y-9,10,2,col);r(x-3,y-10,2,9,mid);r(x+2,y-10,2,9,mid);
    r(x-1,y-5,2,2,sun)
  }
  const palletColors=[gold,"#78caff",mint,"#ff9575"];
  function cell(x,y,p,size=1){
    const col=palletColors[p.id%4];
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(size,size);
    block(-9,-8,18,13,deep,high);r(-7,-6,14,9,col);r(-5,-5,10,7,steel);
    r(-6,-5,1,7,white);r(5,-5,1,7,dark);
    for(let j=0;j<3;j++)if(p.id&(1<<j))r(-4+j*3,-4,2,5,col);
    r(-9,3,18,2,mid);r(-7,4,3,1,sun);r(4,4,3,1,sun);c.restore()
  }
  function cargo(t){
    const port=yard.port,v=port.rail,dx=v.x-198;
    for(let i=0;i<5;i++){
      const x=dx+i*57;
      block(x,305,55,5,steel,mid);
      if(i===3){
        block(x+2,300,51,5,mid,high);
        for(const k of [-23,20])block(v.x+k,282,4,18,oxide,amber);
        stripes(x+5,301,44);
        for(const [j,p] of v.pack.entries())cell(v.x+(j%2?10:-10),294-14*Math.floor(j/2),p,1.05)
      }else{
        block(x+2,289,51,16,i===4?oxide:steel,i===4?gold:high);
        if(i===4){
          windows(x+8,293,8);block(x+49,296,6,9,amber,sun);
          const light=v.alert?gold:v.v<.1?mint:sun;
          glow(x+55,301,14,light,.67);r(x+52,297,3,4,light);
          const strength=clamp(v.heat*4,0,1);
          if(strength>.02)glow(x+20,306,32,amber,strength);
          c.globalAlpha=.095;
          c.fillStyle=light;c.beginPath();c.moveTo(x+55,299);c.lineTo(x+178,283);c.lineTo(x+178,314);c.fill();
          c.globalAlpha=1
        }else{
          for(let a=0;a<11;a++)r(x+6+a*4,292,2,10,deep);
          r(x+5,298,43,1,oxide)
        }
      }
      for(const j of [5,42]){
        ellipse(x+j,309,3,3,dark);
        r(x+j+Math.sin(v.roll*.24)*2,309+Math.cos(v.roll*.24)*2,1,1,high)
      }
    }
    for(const s of port.posts){
      const {x,y}=s;
      const col=v.station===s&&v.alert?gold:s.busy?mint:sky;
      for(const k of [-1,1]){
        const a=x+k*32;
        block(a-2,y+8,5,79,deep,mid);
        line(a,y+51,a-k*32,y+13,steel,3);line(a,y+51,a-k*32,y+13,high);
        block(a-4,y-7,9,16,steel,high);r(a-2,y-5,5,5,col);
        if(s.busy||v.alert)glow(a,y-3,17,col,.62+.24*Math.sin(4*t))
      }
      block(x-37,y+6,74,9,steel,high);stripes(x-32,y+9,64,amber);
      for(const [i,p] of s.pack.entries())cell(x-20+i%3*20,y-13*Math.floor(i/3),p,.96);
      r(x-19,y+16,38,2,deep);
      for(let k=0;k<7;k++)r(x-17+k*5,y+16,3,2,k<s.pack.length?col:mid);
      if(s.busy)glow(x,y+8,35,col,.36)
    }
    for(const carrier of port.traffic)hoist(carrier)
  }
  function suspension(v){
    const {post,f,out}=v.lift;
    const air=v===yard.port.ship;
    const slot=post.pack.length;
    const px=post.x-20+slot%3*20,py=post.y-13*Math.floor(slot/3);
    const railSlot=out?0:v.pack.length;
    const rx=v.x+(railSlot%2?10:-10),ry=294-14*Math.floor(railSlot/2);
    const [a,b]=air?lens.anchor(v.x,lens.flight()[1]+(lens.hull==="glacier"?43:24),.40,.82):[px,py];
    const bottom=air?py:ry;
    const u=air?f:1-f;
    const x=a+((air?px:rx)-a)*u+Math.sin(v.sway)*(bottom-b)*u,y=b+(bottom-b)*u;
    return {a,b,x,y}
  }
  function hoist(v){
    if(!v.lift)return;
    const {p}=v.lift,{a,b,x,y}=suspension(v);
    for(const k of [-1,1]){
      line(a+k*10,b,x+k*9,y-6,dark,2);line(a+k*10,b,x+k*9,y-6,high);
      block(x+k*10-2,y-9,4,11,oxide,gold)
    }
    block(a-13,b-2,27,5,steel,high);stripes(a-12,b,24);
    c.save();c.translate(x,y);c.rotate(-v.sway*.68);
    cell(0,0,p,1.22);glow(0,0,23,palletColors[p.id%4],.35);c.restore()
  }
  function findFreight(id){
    const port=yard.port;
    for(const v of port.traffic)if(v.lift?.p.id===id){
      const {x,y}=suspension(v);return lens.point(x,y,.82)
    }
    for(const s of [...port.sites,...port.traffic,...port.motes]){
      const i=s.pack.findIndex(cell=>cell.id===id);
      if(i<0)continue;
      if(s===port.ship)return lens.point(s.x,lens.flight()[1]+17,.40);
      if(s===port.rail)return lens.point(s.x+(i%2?10:-10),294-14*Math.floor(i/2),.82);
      if(s.rail)return lens.point(s.x-20+i%3*20,s.y-13*Math.floor(i/3),.82);
      return lens.point(s.x,s.y+8,.82)
    }
    return null
  }
  function current(t){
    const port=yard.port;
    // Vane and streamers sample the same local flow as a passing courier.
    for(const [x,y] of [[259,255],[878,245]]){
      const a=port.air.sample(x,y);
      const pull=Math.tanh(a.wind*.056);
      line(x,y+16,x,y-20,mid,2);r(x-1,y-21,3,3,gold);
      let px=x,py=y-18;
      for(let i=0;i<7;i++){
        const tx=px+pull*3.7+Math.sin(t*6+i)*.52;
        const ty=py+(1-Math.abs(pull))*2.35+Math.sin(t*7+i*1.45)*.9+a.lift*.013;
        line(px,py,tx,ty,i%2?white:amber,4.5-i*.42);
        px=tx;py=ty
      }
    }
    // Service craft make their own routes. A light travels with the item.
    for(const b of port.motes){
      const {x,y,pack}=b,lit=pack.length,paint=lit?palletColors[pack[0].id%4]:sky;
      for(let i=1;i<b.streak.length;i++){
        c.globalAlpha=(lit?.43:.16)*i/b.streak.length;
        line(...b.streak[i-1],...b.streak[i],paint,lit?1.6:1)
      }
      c.globalAlpha=1;
      c.save();c.translate(x,y);c.rotate(.003*b.vx);
      for(const k of [-1,1]){
        r(k*7-3,-3,6,2,deep);r(k*7-2,-1,4,3,mid);r(k*7-1,2,2,2,paint)
      }
      block(-5,-4,10,7,steel,high);r(-3,-3,6,2,paint);
      r(Math.sign(b.vx)*4-1,-1,2,2,white);
      if(lit){
        line(-4,2,-3,6,dark);line(4,2,3,6,dark);cell(0,8,pack[0],.58);
        glow(0,7,14,paint,.57)
      }
      c.restore()
    }
    for(const p of port.particles){
      const f=p.age/p.life,k=p.size+f*11;
      c.globalAlpha=(1-f)*.44*Math.min(1,p.force*1.55);
      ellipse(p.x,p.y,k,k*.74,f<.3?"#fff4cf":"#b5d6e1")
    }
    c.globalAlpha=1;
    // Condensate only forms where hot, wet exhaust has actually cooled.
    for(let j=0;j<108;j++){
      const x=(j*263+port.air.prevailing*.2+1152)%1152,y=29+(j*179+t*132)%252;
      const a=port.air.sample(x,y);
      if(a.rain<.018)continue;
      c.globalAlpha=clamp(a.rain*2.7,0,.63);
      line(x,y,x+a.wind*.052,y+4,sky)
    }
    c.globalAlpha=1;
    for(let i=0;i<port.sites.length;i++){
      const s=port.sites[i];
      if(s.rail)continue;
      const col=s.light>.09?sun:s.power>.4?mint:amber;
      if(s.light>.05)glow(s.x,s.y,19,col,s.light*.95);
      for(let j=0;j<s.pack.length;j++)r(s.x-11+j*4,s.y+13,3,2,col)
    }
  }
  function joint(x,y,n){
    ellipse(x,y,n+1,n+1,dark);ellipse(x,y,n,n,mid);
    ellipse(x,y,n-2,n-2,deep);r(x-1,y-2,3,3,high)
  }
  function limb(x,y,X,Y,w){
    for(const [n,col,dy] of [[w+3,dark,0],[w,oxide,0],[w-2,amber,-1],[2,sun,-2]]){
      line(x-n/2,y-n/2+dy,X-n/2,Y-n/2+dy,col,n)
    }
  }
  function arm(x,sign,t,on){
    const k=on?(1-Math.cos(t*1.75))/2:.36;
    const xx=x+sign*(13-9*k),yy=287+9*k;
    const tx=x+sign*(26+13*k),ty=307+10*Math.cos(t*3.5)*(on?1:0);
    line(x,323,xx+sign*5,yy+15,dark,5);line(x+1,323,xx+sign*5+1,yy+15,sky,2);
    limb(x,323,xx,yy,8);limb(xx,yy,tx,ty,6);joint(x,323,7);joint(xx,yy,5);joint(tx,ty,4);
    r(tx-2,ty+4,5,5,steel);r(tx-1,ty+9,3,2,on?sun:mid);
    if(on&&ty>313){
      glow(tx,ty+10,20,amber,.55);
      for(let j=0;j<9;j++){
        const f=(t*3+j*.13)%1;
        r(tx+Math.cos(j*3.7)*f*16,ty+10-(6+j)*f+18*f*f,1+j%2,1,j%2?sun:amber)
      }
    }
  }
  function animateLine(i,t){
    const engine=yard.port.machines[i];
    t=engine.phase;
    const x=stations[i], status=lines[i], on=status==="on", wait=status==="wait";
    const col=on?mint:wait?gold:mid;
    if(engine.heat>.28)glow(x,312,40,amber,clamp((engine.heat-.28)*.54,0,.55));
    if(i===0){
      for(let j=0;j<6;j++){
        const h=on?9+Math.round(5*Math.sin(7*t-j*4)+4*engine.heat):6;
        r(x-11+4*j,310-h,3,h,on?amber:wait?oxide:steel);
        if(on)r(x-11+4*j,304,3,6,sun)
      }
      if(on)glow(x,305,43,amber,.6+.1*Math.sin(7*t))
    }else if(i===1){
      for(let a=0;a<8;a++){
        const angle=(on?t*1.8:0)+a*Math.PI/4;
        line(x+Math.cos(angle)*5-1,299+Math.sin(angle)*5,x+Math.cos(angle+.32)*12-1,299+Math.sin(angle+.32)*12,on?aqua:mid,3)
      }
      joint(x,300,5);r(x-1,299,3,3,col);
      if(on)glow(x,300,23,aqua,.42)
    }else if(i===2){
      for(let j=-1;j<=1;j++){
        const h=on?18+Math.round(6*Math.sin(t*2+j*2)):5;
        for(let z=0;z<h;z+=3)r(x+j*23-4,308-z,8,2,z>h-4?col:on?aqua:mid);
        if(on)glow(x+j*23,302,20,aqua,.48)
      }
    }else{
      r(x-16,298,32,2,col);
      if(on){crate(x+Math.sin(t*2)*10,318,amber);glow(x,298,24,aqua,.46)}
    }
    r(x-20,322,40,3,deep);
    for(let j=0;j<9;j++)r(x-18+j*4,322,3,2,on&&((j+Math.floor(t*6))%9)<3?white:col);
    const dx=i%2?-1:1; arm(x+dx*62,dx,t+i,on);
    if(on||wait){
      glow(x,324,19,col,.5);
      const y=255;
      r(x-1,y,2,7,col);glow(x,y,9,col,wait?.4+Math.sin(t*3)*.3:.44);
    }
  }

  // A small shift supervisor. Local vibration startles it. Quiet periods
  // slow the tail and let it doze. It looks toward the nearest moving body.
  const cat=[
    ".o........o.",".oo......oo.",".ooo....ooo.",".oaooooooao.",
    ".oonoooonoo.","oonnoooonnoo","okgkoooo kgko".replace(" ",""),
    "okgkwwwwkgko",".oowwppwwoo.",".oowwkkwwoo.","..ooowwooo..",
    "...owwwwo...","..oowwwwoo..","..nowwwwon..","..oowwwwoo..",
    "..oonwwnoo..",".oowwoowwoo.",".wwww..wwww."
  ];
  const fur={o:"#f59e45",a:"#fecea2",n:"#a5482c",k:dark,g:"#c0ffb7",w:"#fff1cc",p:"#ea8470"};
  function supervisor(t){
    const port=yard.port,train=port.rail;
    const rumble=clamp(1-Math.abs(train.x-567)/211,0,1)*train.v/53;
    const wake=clamp(rumble+yard.heat+port.impulse,0,1);
    const nearest=yard.lines.flatMap(l=>l.bots).reduce((a,b)=>Math.abs(b.x-576)<Math.abs(a.x-576)?b:a,train);
    const look=clamp(Math.round((nearest.x-576)/72),-1,1);
    const x=564,y=286+Math.round(Math.sin(t*2)*.55-1.8*wake);
    const blink=t%6.7<.19||wake<.06&&t%18>14.5;
    let px=x+20,py=318;
    for(let j=0;j<13;j++){
      const xx=x+22+j*1.3+Math.sin(t*1.7+j*.2+wake*2)*j*.33, yy=319-(15+9*wake)*(j/12)**2;
      line(px-1,py-1,xx-1,yy-1,dark,6);line(px,py,xx,yy,j>9?fur.w:j%4===1?fur.n:fur.o,4);px=xx;py=yy
    }
    for(let pass=0;pass<2;pass++)cat.forEach((s,j)=>[...s].forEach((v,i)=>{

      if(!fur[v])return;
      const yy=j>10?287:y;
      const px=x+2*i+(j<11?look:0),py=yy+2*j+(j<3&&wake>.68?2:0);
      if(!pass)r(px-1,py-1,4,4,dark);
      else r(px,py,2,2,blink&&j===6&&(v==="g"||v==="k")?fur.o:fur[v])
    }));
    r(571,308,11,2,aqua);r(575,310,3,3,sun);
  }
  function skyTraffic(t){
    for(const b of yard.port.birds){
      const {x,y}=b,f=Math.sin(t*3.7+b.phase)*2.7;
      line(x-4,y-f,x,y,steel);line(x,y,x+4,y-f,steel)
    }
    const x=((t*23+970)%1400)-90,y=142+Math.sin(t*.7)*4+18*Math.sin(t*.23);
    for(const j of [-1,1]){
      block(x+12*j-4,y-4,9,5,mid,sky);r(x+12*j-2,y+1,5,2,mint);
      glow(x+12*j,y+3,7,aqua,.6);line(x+j*9,y,x+j*6,y+4,deep,2);
      r(x+12*j-7,y-6,14,1,deep);r(x+12*j,y-7,2,4,dark)
    }
    block(x-8,y-4,17,8,oxide,gold);r(x-5,y-2,10,3,deep);r(x+2,y-2,3,2,mint);
    if(active){r(x-4,y+5,1,4,deep);r(x+4,y+5,1,4,deep);crate(x,y+19,amber)}
  }
  /* Passenger lift and orbital freight. Rails and lighting live in the far plane. */
  function cableCars(t){
    const step=198,y0=91;
    for(let i=0;i<2;i++){
      const low=y0+27*i;
      cable(0,low,W,low-16,75);
      for(let n=0;n<7;n++){
        const x=n*step+(yard.port.shaft*(i?-18:18))%step-(i?0:step), v=x/W;
        const y=low-16*v+300*v*(1-v);
        if(x<-16||x>W+20)continue;
        r(x-4,y-1,9,3,dark);r(x-1,y,2,13,deep);
        block(x-12,y+11,24,15,oxide,amber);
        r(x-10,y+14,20,7,deep);r(x-7,y+15,6,4,sun);r(x+2,y+15,6,4,gold);
        r(x-8,y+26,16,2,deep);glow(x,y+16,12,amber,.27)
      }
    }
  }

  const vessel=cache(()=>{
    c.translate(126,58);
    // Fuselage ribs, observation bridge, gantry and outriggers.
    for(let k=0;k<20;k++){
      r(-94+k,-k,178-k,2,k>16?high:mid);
      r(-86+k*2,k,178-k*4,2,k<10?steel:deep)
    }
    block(-46,-26,86,9,mid,sky);block(-18,-37,23,13);
    r(-16,-35,19,5,aqua);r(-7,-50,1,13,sky);r(-8,-52,3,3,red);
    block(-68,-17,121,13,steel,sky);windows(-63,-13,21);
    for(let k=0;k<9;k++){block(-56+12*k,0,10,14,mid,high);r(-54+12*k,2,2,8,deep)}
    for(let k=0;k<22;k++){
      r(55+k*2,-18+k*.45,13,2,sky);r(56+k*2,-16+k*.45,12,3,mid)
    }
    block(57,-7,48,7,deep,high);r(67,-6,32,2,mint);
    for(let y of [-22,14]){
      block(-103,y-5,35,14,oxide,gold);block(-109,y-3,12,10,mid);
      r(-109,y-2,3,8,aqua);r(-98,y-3,2,9,amber);
      for(let j=0;j<4;j++)r(-91+j*4,y-2,2,6,steel)
    }
    block(-25,18,65,6,deep,high);stripes(-23,19,61,amber);
    for(let x of [-79,30,85])r(x,0,4,2,red)
  });
  function freighter(t){
    const [x,y]=lens.flight(t);
    c.drawImage(vessel,0,0,243,111,x-126,y-58,243,111);
    for(let dy of [-20,16]){
      const h=25+5*Math.cos(t*13);
      r(x-109-h,y+dy-3,h,6,aqua);r(x-108-h*.7,y+dy-1,h*.7,3,white);
      glow(x-111,y+dy,29,aqua,.72)
    }
    for(let k=0;k<3;k++){
      const dx=x-54-k*27,dy=y+48+(k%2)*10+Math.sin(t+k)*4;
      r(dx,dy,12,4,deep);r(dx+2,dy-2,6,3,sky);r(dx-9,dy+1,9,2,aqua);glow(dx,dy,9,mint,.45)
    }
  }
  // Airship hull shaded in bands, with suspended gondola, tail fins and two drive pods.
  const ship=cache(()=>{
    c.translate(110,54);
    for(const dir of [-1,1])for(let i=0;i<42;i++){
      r(-93+i,dir*(34-i*.61)-4,1,9,i%14<4?sun:oxide);
      if(i<25)r(-94+i,dir*(29-i*.61)-5,1,10,i>8?amber:mid)
    }
    ellipse(-3,0,89,29,dark);
    for(let j=-27;j<=27;j++){
      const f=Math.sqrt(1-(j/28)**2), a=Math.floor(85*f);
      const col=j<-22?sun:j<-15?gold:j<-2?"#df702f":j<7?"#af4827":j<12?"#753729":j<19?steel:deep;
      r(-a,j,a*2,1,col);
      for(const k of [-.78,-.66,-.32,.24,.61,.78]){
        r(a*k,j,2,1,j<0?"#663933":dark);r(a*k+2,j,1,1,j<0?amber:mid)
      }
      if(j<8)r(a-3,j,3,1,sun)
    }
    r(-83,5,167,1,dark);r(-78,7,154,1,high);
    for(let j=-64;j<71;j+=8)r(j,10,4,2,j%3?sun:mint);
    // The port's custom livery.
    for(let k=0;k<6;k++)r(-6-k,-17+k,18,1,deep);
    r(-11,-12,5,12,deep);r(-4,-9,11,4,deep);r(-4,-5,4,7,deep);
    for(const k of [-36,36]){line(k,22,k*.73,33,dark,2);line(k,22,k,34,dark)}
    block(-38,30,77,10,mid,sky);windows(-33,32,14);block(-22,40,47,4,oxide,gold);
    for(const x of [-60,44]){
      block(x-10,14,29,12,steel,high);block(x-5,16,14,7,oxide,amber);
      r(x-11,15,3,10,aqua);r(x+11,17,5,4,dark)
    }
    block(79,-4,9,8,mid,sky);r(86,-2,3,4,sun);
  });
  function airship(t){
    const [x,y]=lens.flight(t);
    c.drawImage(ship,0,0,207,105,x-110,y-54,207,105);
    for(const k of [-60,44]){
      const l=14+Math.sin(t*13)*5;
      r(x+k-12-l,y+18,l,4,aqua);r(x+k-17,y+19,7,2,white);
      glow(x+k-13,y+20,15,aqua,.65);
      const h=Math.round(12*Math.sin(t*15));line(x+k-15,y+20-h,x+k-15,y+20+h,mid,2)
    }
    glow(x+87,y,13,gold,.53);
    if(Math.sin(t*4)>0){r(x-92,y-36,3,2,red);glow(x-90,y-35,7,red)}
  }
  let ignition=-90;
  const optical=(v)=>Math.max(0,Math.min(1,v));
  // Light from the engine reaches the haze, the steelwork and the near lens.
  // Each rail lamp has an independent delay and a local reserve.
  function exposure(s,near){
    if(s<0||s>10.4)return;
    const f=Math.max(0,s-2),x=674+1.5*f*f*f,y=309-20*f*f;
    const power=optical(s/1.48)*optical((6.8-s)/1.95);
    const thrust=power*(.94+.035*Math.sin(39*s)+.025*Math.cos(51*s));
    if(!near){
      const reach=148+219*power;
      if(thrust>.025){
        glow(x,y,reach,amber,.54*thrust);
        glow(x,y-3,119,sun,.63*thrust)
      }
      // Cones soften with height and track the airborne heat source.
      for(const px of [8,262,881,1146]){
        const onset=optical((s-.22-Math.abs(px-674)/680)*1.45)*optical((7.3-s)/1.72);
        if(!onset)continue;
        const apex=286,aim=x+(px-576)*.15+Math.sin(s*1.2+px)*51;
        const reach=Math.min(34,y-87);
        const cone=c.createLinearGradient(0,apex,0,reach);
        cone.addColorStop(0,"#ffc874");cone.addColorStop(.5,"#ffdcaa66");cone.addColorStop(1,"#ffeac900");
        c.save();c.globalCompositeOperation="lighter";c.globalAlpha=.29*onset;c.fillStyle=cone;
        c.beginPath();c.moveTo(px-3,apex);c.lineTo(aim-64,reach);c.lineTo(aim+64,reach);c.lineTo(px+3,apex);c.fill();c.restore()
      }
      return
    }
    const shipWind=yard.port.air.prevailing;
    for(let j=0;j<48;j++){
      const x0=j*24+12,at=s-Math.abs(x0-674)/330;
      if(at<0)continue;
      const a=optical(at*6)*optical((5-at)*.76);
      const ripple=Math.exp(-((at-1.96)**2)*4.8);
      const level=a*(.3+.7*ripple);
      if(level<.01)continue;
      const light=j%4?gold:sun;
      c.globalAlpha=level;
      r(x0-10,339,19,2,light);r(x0,345,3,7,light);c.globalAlpha=1;
      glow(x0,326,66,amber,level*.37);
      if(ripple>.02){
        const u=at-1.4;
        for(let i=0;i<5;i++){
          const d=u*(19+i*9);
          c.globalAlpha=ripple;
          r(x0+Math.cos(i*2.7+j)*14+shipWind*u,334-d+u*u*14,1+i%2,2+i%3,i%2?gold:sun)
        }
        c.globalAlpha=1
      }
    }
    if(thrust<=0)return;
    const flash=thrust*(.24+.66*Math.exp(-((s-2.25)**2)*2.3));
    c.save();c.translate(x,y+9);c.scale(1,.031);
    glow(0,0,416,amber,flash);glow(0,0,235,white,flash*.64);c.restore();
    glow(x,y+9,83,sun,thrust*.62)
  }
  function bloom(t,s){
    // Fragments inherit local wind. Different drag and mass separate a hot
    // core from a slower shell that opens into smaller secondary showers.
    const rise=clamp((lens.height-385)*.46,0,169);
    const wind=yard.port.air.prevailing;
    for(const [a,b,when,col,strength] of [
      [718,108-rise,4.96,amber,1.5],[370,139-rise*.86,5.57,mint,1.17],
      [904,127-rise*.82,6.03,gold,1.14],[547,109-rise*.72,6.62,sky,1.11],
      [235,147-rise*.62,7.08,amber,.83]
    ]){
      const v=s-when;if(v<0||v>2.88)continue;
      const onset=optical(v*8);
      glow(a,b,280*strength,col,.39*onset*Math.exp(-2.1*v));
      glow(a,b,96*strength,white,.91*onset*Math.exp(-5*v));
      for(let j=0;j<96;j++){
        const ang=j*2.39996+.14*Math.sin(j),shell=j%3===0;
        const drag=shell?1.21:1.67;
        const mag=strength*(shell?118:43+(j*73%81)),vx=Math.cos(ang)*mag,vy=Math.sin(ang)*mag;
        const life=(shell?2.7:1.34+(j*17%13)*.085);
        if(v>life)continue;
        const fx=dt=>(1-Math.exp(-dt*drag))/drag;
        const gravity=17.2;
        const d=fx(v),u=Math.max(0,v-.072),tail=fx(u);
        const px=a+vx*d+wind*(v-d),py=b+vy*d+gravity*v*v;
        const bright=optical((life-v)*1.6)*onset;
        c.globalAlpha=bright*(.72+.24*Math.cos(t*8+j));
        line(px,py,a+vx*tail+wind*(u-tail),b+vy*tail+gravity*u*u,shell?sun:col,shell?2.25:1.46);
        if(shell&&j%6===0&&v>.88){
          const time=v-.88,radius=fx(time)*25;
          for(let q=0;q<5;q++){
            const theta=ang+q*1.2566;
            r(px+Math.cos(theta)*radius,py+Math.sin(theta)*radius,1.6,2,col)
          }
        }
        if(shell&&j%6===0)glow(px,py,9,col,bright*.62)
      }
      c.globalAlpha=1
    }
  }
  function launch(t){
    const s=t-ignition;
    if(s<0||s>10)return;
    const f=Math.max(s-2,0),x=674+1.5*f*f*f,y=309-Math.pow(f,2)*20;
    const rise=Math.min(1,s*1.5);
    if(s<10){
      for(let j=1;j<=64;j++){
        const v=Math.max(0,f-j*.031),a=674+1.5*v*v*v,b=309-v*v*20;
        c.globalAlpha=(1-j/65)*Math.min(1,f+.12)*optical(10-s);
        ellipse(a+Math.sin(j+s*6)*j*.13,b,2+Math.round(j*.16),3+Math.round(j*.2),j<6?sun:j<16?amber:"#e2b79a")
      }
      c.globalAlpha=1;
      for(let j=0;j<60;j++){
        const v=(s*.57+j*.091)%1,a=674+(j%2?1:-1)*v*(50+j%8*4),b=309-(6+j%21)*v+4*Math.sin(j);
        c.globalAlpha=(1-v)*Math.max(0,Math.min(1,4-s))*rise;

        ellipse(a,b,3+Math.round(11*v),2+Math.round(8*v),j%3?sky:"#efc7a8")
      }
      c.globalAlpha=1;
      c.save();c.translate(x,y+54*(1-rise));c.rotate(f*.1);
      block(-7,-39,15,36,white,sun,high);
      for(let k=0;k<9;k++){r(-k,-54+2*k,1+k*2,2,k<6?red:oxide);r(-9-k,-16+2*k,19+2*k,2,oxide)}
      r(-4,-16,9,16,white);ellipse(0,-30,4,4,deep);ellipse(0,-30,2,2,aqua);
      r(-6,1,13,4,dark);r(-4,5,9,12+5*Math.cos(t*17),sun);glow(0,8,32,amber,.93);c.restore()
    }
    bloom(t,s)
  }
  // Each project gets a pair of stations. Drones ferry parts between them.
  // A stalled line parks its drone and raises a large amber distress beacon.
  let jobs=[];
  function drone(x,y,col,t,signal,scale=1){
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale);
    for(const dir of [-1,1]){
      const a=dir*35;
      line(dir*20,0,a,3,deep,5);
      block(a-7,-4,14,11,mid,sky);block(a-9,-9,18,7,steel,high);
      r(a-6,-7,12,2,col);r(a-6,6,12,3,dark);
      if(!signal){
        for(let j=-4;j<5;j+=3){
          const h=9+Math.sin(17*t+j+dir)*4;
          r(a+j,9,2,h,col);r(a+j,9,2,h*.6,white)
        }
        glow(a,12,19,col,.65)
      }
      line(dir*15,8,dir*24,18,deep,5);joint(dir*24,18,4);
      r(dir*24-5,22,11,3,dark);r(dir*24-4,22,8,1,high)
    }
    // Powder-coated shell, rotating joints and a hard hat in the line color.
    const paint=col===mint?"#259e9b":col===gold?oxide:col===red?"#993648":"#477fbd";
    block(-20,-20,40,36,paint,sky);
    block(-25,-16,50,28,paint,white);r(-24,-14,4,23,high);
    block(-21,-12,42,21,dark,high);
    r(-18,-10,35,3,deep);r(-20,-3,2,8,steel);r(18,-10,2,10,deep);
    r(-18,-20,36,6,col);r(-14,-23,28,6,col);r(-9,-25,18,3,white);
    r(-5,-24,10,8,steel);r(-2,-24,3,6,col);r(-23,-16,46,2,white);
    for(const d of [-1,1]){
      r(d*23-1,-8,3,11,deep);r(d*23-1,-7,3,5,gold);
      r(d*16-3,10,7,3,high);r(d*16-1,10,3,3,sun);
      r(d*35-9,-11,18,2,col);r(d*35-5,-13,10,2,white)
    }
    block(-11,13,22,6,deep,mid);stripes(-9,14,20,amber);
    r(-2,-32,3,8,dark);r(-4,-34,7,5,col);
    const blink=t%5<.2;
    if(signal){
      r(-2,-9,5,9,col);r(-2,3,5,4,col);
      const pulse=.55+.39*Math.sin(t*3);
      glow(0,-28,47,col,pulse);
      for(let i=0;i<3;i++){
        const v=(t*.58+i/3)%1;
        c.globalAlpha=1-v;c.beginPath();c.arc(0,-24,11+43*v,Math.PI*1.16,Math.PI*1.84);
        c.strokeStyle=col;c.lineWidth=3;c.stroke()
      }
      c.globalAlpha=1
    }else{
      for(const d of [-1,1]){
        const k=d*9-3+Math.round(2*Math.cos(t));
        r(k,blink?0:-6,6,blink?2:10,col);glow(k+3,-1,12,col,.51);
        if(!blink)r(k+1,-5,3,3,white)
      }
    }
    c.restore()
  }
  let portraits=[];
  function paintPortraits(t){
    if(!portraits.length)return;
    for(const card of portraits){
      const {kind,variation}=card.dataset;
      const col=kind==="wait"?gold:kind==="error"?red:kind==="rest"?high:variation==="1"?"#78caff":mint;
      c=card.getContext("2d");c.clearRect(0,0,124,112);
      const wait=kind==="wait"||kind==="error",sleep=kind==="rest";
      glow(61,58,51,col,.21);
      if(sleep)r(20,100,84,4,mid);
      drone(62,wait?76:sleep?72:55+Math.sin(t*2+Number(variation))*4,col,sleep?0:t+Number(variation),wait,1.16);
      if(!wait&&!sleep){c.save();c.translate(62,97);c.scale(1.46,1.46);crate(0,5,col);c.restore()}
      c=front
    }
  }
  const demo=new URLSearchParams(location.search).has("demo");
  let yard=new FoundryYard(demo),previousTime=0;
  lens.yard=yard;
  function advance(t){
    if(t<previousTime){
      yard=new FoundryYard(demo);lens.yard=yard;yard.sync(jobs);previousTime=0
    }
    const elapsed=t-previousTime;
    yard.advance(preview?elapsed:Math.min(.2,elapsed),lens.location);previousTime=t
  }
  function platform(x,col,lit){
    for(const d of [-1,1]){
      block(x+d*23-2,264,5,59,steel,high);
      line(x+d*23,285,x+d*9,266,mid,3);
      r(x+d*23-1,262,3,4,lit?col:high)
    }
    block(x-29,258,58,10,mid,sky);
    stripes(x-25,262,49,lit?col:high);
    if(lit){r(x-18,256,36,2,col);glow(x,257,24,col,.26)}
  }
  function output(line,t){
    const {job,index,bots,source,stock,energy}=line;
    const blocked=job.state==="wait"||job.state==="error";
    const col=blocked?(job.state==="wait"?gold:red):index?"#78caff":mint;
    if(!bots.length)return;
    platform(source,col,stock>0&&!blocked);
    for(let k=0;k<stock;k++)crate(source+line.dir*(2+k*16),258,col);
    if(energy>.05){
      const x=index?776:376;
      glow(x,305,61,col,energy*.8);
      // Residual heat vents into the same moving air that acts on the load.
      for(let j=0;j<13;j++){
        const age=(t*1.2+j/13)%1;
        c.globalAlpha=energy*(1-age)*.5;
        ellipse(x+(index?31:-31)+yard.wind*age+Math.sin(t+j)*3,276-63*age,3+Math.round(age*9),3+Math.round(age*8),sky)
      }
      c.globalAlpha=1
    }
    for(const [n,b] of bots.entries()){
      const x=b.x,y=b.y;
      if(b.load){
        const dx=Math.sin(b.theta)*b.rope,dy=Math.cos(b.theta)*b.rope;
        c.save();c.translate(x,y+17);c.rotate(-b.theta);
        for(const side of [-1,1]){
          lineCable(side*10,0,side*7,b.rope-6,col)
        }
        c.translate(0,b.rope);c.scale(1.73,1.73);crate(0,5,col);c.restore();
        glow(x+dx,y+17+dy,23,col,.29)
      }
      c.save();c.translate(Math.round(x),Math.round(y));c.rotate(-b.ax*.00105);
      drone(0,0,b.mode==="queue"?gold:col,t+n+.33*index,blocked,blocked?1.26:b.load?1.04:.9);
      c.restore()
    }
  }
  function lineCable(a,b,x,y,col){
    line(a-1,b,x-1,y,dark,3);line(a,b,x,y,col);
    r(x-2,y-4,5,4,amber)
  }
  function transfer(t){
    if(!jobs.length)return;
    const color=yard.owner?(yard.owner.mode==="clear"?gold:mint):mid;
    platform(576,color,!!yard.owner);
    for(const a of yard.particles){
      c.globalAlpha=Math.min(1,a.t*3);
      r(a.x,a.y,2,3,a.t<.2?amber:sun)
    }
    c.globalAlpha=1;
    if(yard.heat>.04)glow(576,266,36,gold,yard.heat*.55)
  }
  function draw(t,alpha=null){
    advance(t);
    const model=yard.port;
    const fraction=(yard.frames%3+yard.bank*60)/3;
    yard.port=model.sample(alpha??clamp(fraction,0,1));
    try{paint(t)}finally{yard.port=model}
  }
  function paint(t){
    const fixed=!motion&&!preview;
    lens.start(c,t,jobs,t-ignition,fixed,preview);
    lens.plane(1);exposure(t-ignition,false);
    lens.plane(.40);
    if(lens.location==="ember")cableCars(t);
    if(lens.hull==="glacier")airship(t);
    else freighter(t);
    lens.plane(.61);c.drawImage(haze,0,0);
    lens.plane(.82);cargo(t);current(t);
    lens.plane(1);transfer(t);
    for(const line of yard.lines)output(line,t);
    c.drawImage(deck,0,0);
    for(const [x,y] of bulbs){
      const b=Math.sin(t*2.7+x)>0;
      r(x,y,2,2,b?red:oxide);if(b)glow(x,y,6,red)
    }
    for(let i=0;i<4;i++)animateLine(i,t);
    for(const item of yard.belt)crate(item.x,336,item.line.index?sky:mint);
    for(let x=0;x<W;x+=13)r(x+(active?yard.conveyor%13:0),338,6,2,mid);
    for(const x of [8,221,461,686,923,1136])glow(x,303,21,gold,.48);
    supervisor(t);
    launch(t);exposure(t-ignition,true);
    const [x,y]=lens.point(576,305);
    pet.style.left=(100*x)+"%";pet.style.top=(100*y)+"%";
    pet.style.transform="translate(-50%,-50%) scale("+lens.z+")";
    lens.plane(.53);skyTraffic(t);
    lens.plane(1);lens.weather(true);
    const place=document.getElementById("place");
    if(place&&place.textContent!==shortNames[lens.location])place.textContent=shortNames[lens.location];
    for(let i=0;i<46;i++){
      const k=(t*.2+i*.37)%1, x=(i*139+Math.sin(i+t)*6+12*k)%W;
      c.globalAlpha=.65*Math.sin(Math.PI*k);r(x,338-62*k,1,2,i%3?gold:sun)
    }
    c.globalAlpha=1;
    paintPortraits(t)
  }
  let frame=0,last=0,due=0,preview=false;
  function loop(n){
    if(document.hidden||!motion)return;
    // Lock to whole refreshes. Retain fractional time on high-refresh panels.
    if(n+1.5>=due){
      const step=1000/30;
      time+=clamp((n-last)/1000,0,.18);last=n;
      due=Math.max(due+step,n+step*.58);
      draw(time)
    }
    frame=requestAnimationFrame(loop)
  }
  function run(){
    cancelAnimationFrame(frame);
    last=performance.now();due=last+1000/30;draw(time);
    if(motion&&!document.hidden)frame=requestAnimationFrame(loop)
  }
  window.mill={
    findFreight,
    inspect(world,alpha=1){
      preview=true;motion=false;cancelAnimationFrame(frame);
      yard=world;lens.yard=world;jobs=world.lines.map(l=>l.job);
      active=jobs.length;lines=["on","on","on","on"];
      time=previousTime=world.clock;draw(time,alpha)
    },
    moving(){return motion},
    yard(){return yard},

    launch(){if(time-ignition>10){ignition=time;yard.port.impulseAt(674,259,44)}},
    gust(){yard.port.impulseAt(576,184,100)},
    set(states,move,workers=[]){
      lens.changed(jobs,workers,time);
      jobs=workers;yard.sync(jobs);lines=states;active=states.filter(x=>x==="on"||x==="wait").length;
      if(motion!==move){motion=move;run()}else if(!motion)draw(time)
    },
    frame(t){preview=true;motion=false;time=t;run()},
    portraits(list){portraits=Array.from(list);paintPortraits(time)},
    render(){draw(time)}
  };
  new ResizeObserver(()=>{resize();draw(time)}).observe(canvas);
  lens.ready.then(()=>draw(time));
  document.addEventListener("visibilitychange",run);run();
})();
