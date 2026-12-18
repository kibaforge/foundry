/* Port machinery. Logical pixels keep all the moving parts on the same grid. */
(() => {
  "use strict";
  const W=1152,H=384, floor=337, stations=[124,376,776,1028];
  const canvas=document.querySelector("#mill");
  canvas.width=W; canvas.height=H;
  const front=canvas.getContext("2d",{alpha:true});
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
  function cargo(t){
    const dx=((t*45+662)%1850)-360;
    for(let i=0;i<5;i++){
      const x=dx+i*57;
      block(x,305,55,5,steel,mid);block(x+2,289,51,16,i===4?oxide:steel,i===4?gold:high);
      if(i===4){windows(x+8,293,8);block(x+49,296,6,9,amber,sun);glow(x+55,301,12,sun)}
      else{for(let a=0;a<11;a++)r(x+6+a*4,292,2,10,deep);r(x+5,298,43,1,oxide)}
      for(let j of [5,42])ellipse(x+j,309,3,3,dark)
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
    const x=stations[i], status=lines[i], on=status==="on", wait=status==="wait";
    const col=on?mint:wait?gold:mid;
    if(i===0){
      for(let j=0;j<6;j++){
        const h=on?11+Math.round(6*Math.sin(7*t-j*4)):6;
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

  // A small shift supervisor. Ears twitch, eyes blink and the tail follows the drone.
  const cat=[
    ".o........o.",".oo......oo.",".ooo....ooo.",".oaooooooao.",
    ".oonoooonoo.","oonnoooonnoo","okgkoooo kgko".replace(" ",""),
    "okgkwwwwkgko",".oowwppwwoo.",".oowwkkwwoo.","..ooowwooo..",
    "...owwwwo...","..oowwwwoo..","..nowwwwon..","..oowwwwoo..",
    "..oonwwnoo..",".oowwoowwoo.",".wwww..wwww."
  ];
  const fur={o:"#f59e45",a:"#fecea2",n:"#a5482c",k:dark,g:"#c0ffb7",w:"#fff1cc",p:"#ea8470"};
  function supervisor(t){
    const x=564, y=286+Math.round(Math.sin(t*2)*.55);
    let px=x+20,py=318;
    for(let j=0;j<13;j++){
      const xx=x+22+j*1.3+Math.sin(t*1.7+j*.2)*j*.33, yy=319-15*(j/12)**2;
      line(px-1,py-1,xx-1,yy-1,dark,6);line(px,py,xx,yy,j>9?fur.w:j%4===1?fur.n:fur.o,4);px=xx;py=yy
    }
    for(let pass=0;pass<2;pass++)cat.forEach((s,j)=>[...s].forEach((v,i)=>{
      if(!fur[v])return;
      const yy=j>10?287:y;
      if(!pass)r(x+2*i-1,yy+2*j-1,4,4,dark);
      else r(x+2*i,yy+2*j,2,2,t%6.7<.19&&j===6&&(v==="g"||v==="k")?fur.o:fur[v])
    }));
    r(571,308,11,2,aqua);r(575,310,3,3,sun);
  }
  function skyTraffic(t){
    for(let j=0;j<7;j++){
      const x=(t*8+442+j*8)%1300-46,y=145+Math.sin(j*2)*5+j*2+Math.sin(t*.7+j)*3;
      const f=Math.sin(t*3+j*.5)*2;
      line(x-3,y-f,x,y,steel);line(x,y,x+3,y-f,steel)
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
  const stars=Array.from({length:145},()=>[rnd()*W,8+rnd()*184,rnd()*7]);
  const silk=cache(()=>{
    const g=c.createLinearGradient(0,0,0,100);
    g.addColorStop(0,"#2689dc00");g.addColorStop(.5,"#3be4ec2a");g.addColorStop(.89,"#43ffc47e");g.addColorStop(1,"#81dffd00");
    for(let i=0;i<W;i++){
      c.globalAlpha=.2+.48*rnd()+.27*Math.cos(i*.023);
      r(i,0,1,100,g)
    }
    c.globalAlpha=1
  });
  function nightSky(t){
    const n=Math.min(1,Math.max(0,.42-1.08*Math.cos(t*Math.PI/74)));
    if(n<.001)return;
    const dusk=c.createLinearGradient(0,0,0,88);
    dusk.addColorStop(0,"#03153a00");dusk.addColorStop(1,"#03153a");
    c.globalAlpha=n*.82;r(0,0,W,340,dusk);
    c.globalCompositeOperation="lighter";
    for(const [x,y,k] of stars){c.globalAlpha=n*(.5+.4*Math.cos(t*1.4+k));r(x,y,k>6.6?2:1,1,white)}
    for(let x=0;x<W;x+=4){
      const y=25+26*Math.cos(t*.32+x*.012)+16*Math.sin(x*.027-t*.27)+6*Math.sin(x*.061+t*.61);
      c.globalAlpha=n*(.55+.38*Math.sin(x*.009+t*.41));c.drawImage(silk,x,0,4,100,x,y,4,106);
      c.globalAlpha=n*.29;c.drawImage(silk,x,0,4,100,x,14+y*.72,4,66)
    }
    c.globalAlpha=1;c.globalCompositeOperation="source-over";
    if(t%13<1.4){
      const f=t%13/1.4,x=120+(Math.floor(t/13)*337)%640+f*312,y=38+105*f;
      c.globalAlpha=n*Math.sin(f*Math.PI);
      line(x,y,x-50,y-16,sky);r(x,y,3,2,white);glow(x,y,8,aqua,.85*n*Math.sin(f*Math.PI))
    }
    for(const x of [90,301,845,1074]){
      const X=x+120*Math.sin(t*.37+x),g=c.createLinearGradient(x,287,X,94);
      g.addColorStop(0,"#97dfffab");g.addColorStop(1,"#c7e7ff00");
      c.globalAlpha=.54*n;c.fillStyle=g;c.beginPath();c.moveTo(x,288);c.lineTo(X-44,88);c.lineTo(X+44,88);c.fill()
    }
    c.globalAlpha=1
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
    let u=(t+13)%74;
    if(u>42)return;
    const x=Math.round(-126+u*34),y=Math.round(123+Math.sin(t*.52)*5+13*Math.cos(t*.21));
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
  function launch(t){
    const s=t-ignition;
    if(s<0||s>10)return;
    const f=Math.max(s-2,0),x=674+1.5*f*f*f,y=309-Math.pow(f,2)*20;
    const rise=Math.min(1,s*1.5);
    if(s<6){
      for(let j=1;j<=64;j++){
        const v=Math.max(0,f-j*.031),a=674+1.5*v*v*v,b=309-v*v*20;
        c.globalAlpha=(1-j/65)*Math.min(1,f+.12);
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
    for(const [a,b,when,col] of [[746,120,5.05,gold],[407,137,5.7,mint],[897,158,6.1,red],[612,112,6.7,sky],[260,124,7.1,amber]]){
      const v=s-when;if(v<0||v>2.35)continue;
      const d=62*(1-Math.exp(-1.75*v));
      for(let j=0;j<87;j++){
        const ang=j*2.4,k=(.38+(j*17%49)/70),vx=Math.cos(ang)*k,vy=Math.sin(ang)*k;
        c.globalAlpha=Math.min(1,(2.35-v)*.73)*(.75+.24*Math.cos(t*13+j));
        line(a+vx*d,b+vy*d+9*v*v,a+vx*d*.91,b+vy*d*.91+8*v*v,col,2)
      }
      c.globalAlpha=1;glow(a,b,70,col,.7*Math.exp(-3*v))
    }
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
    block(-20,-20,40,36,mid,sky);
    block(-25,-16,50,28,steel,white);
    block(-21,-12,42,21,dark,high);
    r(-16,-18,32,4,col);r(-16,10,32,2,col);
    r(-10,14,21,5,deep);stripes(-9,14,20,col);
    r(-2,-28,3,8,dark);r(-4,-29,7,5,col);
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
        r(k,blink?0:-7,6,blink?2:11,col);glow(k+3,-1,12,col,.51)
      }
    }
    c.restore()
  }
  function output(job,i,t){
    const center=jobs.length===1?576:i?898:254;
    const col=i?"#78caff":mint, blocked=job.state==="wait";
    if(blocked||job.state==="error"){
      drone(center,235,blocked?gold:red,t,true,1.45);return
    }
    if(job.state!=="on")return;
    const u=(t*.105+i*.43)%1;
    const p=(Math.cos(u*Math.PI*2)+1)*.5;
    const x=center+(p-.5)*(jobs.length===1?395:234);
    const dock=Math.pow(Math.abs(2*p-1),16);
    const y=186+22*dock+6*Math.sin(t*2.1+i);
    const end=236+32*dock+4*Math.sin(t*2+i),w=12+5*Math.sin(t*3);
    const gradient=c.createLinearGradient(x,y+10,x,end+9);
    gradient.addColorStop(0,col+"bc");gradient.addColorStop(1,col+"16");
    c.beginPath();c.moveTo(x-6,y+16);c.lineTo(x-w,end+8);c.lineTo(x+w,end+8);c.lineTo(x+6,y+16);c.fillStyle=gradient;c.fill();
    for(let k=0;k<5;k++){
      const a=(t*.89+k/5)%1;
      c.globalAlpha=1-a;r(x-6-9*a,y+18+(end-y-18)*a,12+18*a,2,col)
    }
    c.globalAlpha=1;
    c.save();c.translate(x,end);c.scale(1.8,1.8);crate(0,5,col);c.restore();
    glow(x,end,25,col,.44);
    if(dock>.36){
      for(let k=0;k<14;k++){
        const v=(t*2+k*.07)%1;
        r(x+Math.sin(k*2.4)*v*35,end+7-26*v+40*v*v,2,3,k%2?sun:col)
      }
      glow(x,end+4,39,col,dock*.89)
    }
    for(let a=1;a<Math.min(job.count,5);a++){
      const angle=a*2.4+t*.8;
      drone(x+Math.cos(angle)*69,y-42+14*Math.sin(angle),col,t+a,false,.48)
    }
    drone(x,y,col,t+i,false,1.1)
  }
  function draw(t){
    c.clearRect(0,0,W,H);
    nightSky(t);
    c.globalAlpha=.45;
    for(let i=0;i<39;i++) r(655+Math.sin(i*8+t*.52)*((i%7)*9+10),282+i%28,3+i%8,1,sun);
    c.globalAlpha=1;c.drawImage(haze,0,0);
    launch(t);airship(t);
    cargo(t);jobs.forEach((s,i)=>output(s,i,t));c.drawImage(deck,0,0);
    for(const [x,y] of bulbs){
      const b=Math.sin(t*2.7+x)>0;
      r(x,y,2,2,b?red:oxide);if(b)glow(x,y,6,red)
    }
    for(let i=0;i<4;i++)animateLine(i,t);
    for(let i=0;i<stations.length-1;i++){
      const left=stations[i]+53,right=stations[i+1]-53,n=right-left;
      if(lines[i]!=="on"&&lines[i+1]!=="on") continue;
      for(let j=0;j<Math.floor(n/45);j++){
        const x=left+(t*19+j*n/Math.floor(n/45))%n;
        if(x<545||x>607)crate(x,336,j%2?amber:aqua)
      }
    }
    for(let x=0;x<W;x+=13)r(x+(active?t*19%13:0),338,6,2,mid);
    for(const x of [8,221,461,686,923,1136])glow(x,303,21,gold,.48);
    skyTraffic(t);supervisor(t);
    for(let i=0;i<46;i++){
      const k=(t*.2+i*.37)%1, x=(i*139+Math.sin(i+t)*6+12*k)%W;
      c.globalAlpha=.65*Math.sin(Math.PI*k);r(x,338-62*k,1,2,i%3?gold:sun)
    }
    c.globalAlpha=1
  }
  let frame=0, last=0, timer=0;
  function loop(){
    if(document.hidden||!motion)return;
    const n=performance.now();
    time+=Math.min(.18,(n-last)/1000);last=n;draw(time);
    timer=setTimeout(()=>frame=requestAnimationFrame(loop),active?41:104)
  }
  function run(){
    clearTimeout(timer);cancelAnimationFrame(frame);
    last=performance.now();draw(time);if(motion&&!document.hidden)loop()
  }
  window.mill={
    launch(){if(time-ignition>10)ignition=time},
    set(states,move,workers=[]){
      jobs=workers;lines=states;active=states.filter(x=>x==="on"||x==="wait").length;
      if(motion!==move){motion=move;run()}else draw(time)
    },
    frame(t){motion=false;time=t;run()}
  };
  document.addEventListener("visibilitychange",run);run();
})();
