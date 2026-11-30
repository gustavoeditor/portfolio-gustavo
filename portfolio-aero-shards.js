/* Original cinematic glass shards: layered depth, silver/graphite lighting and damped mouse + scroll parallax. */
(function mountAeroShards(doc,win) {
  'use strict';
  const root=doc.querySelector('.portfolio-aero-shards');
  if(!root)return;
  const section=root.parentElement,canvas=root.querySelector('canvas');
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return;
  const cfg={shardColor:'#a0a5ae',accentColor:'#c1c9d6',count:480,depthOfField:1,vignette:.30,mouseStrength:.16,parallax:.85,glow:.32,grain:.025,speed:.26};
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  const compact=win.matchMedia('(max-width: 700px), (pointer: coarse)');
  const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  let seed=1337;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const depths=[
    {size:.48,alpha:.24,blur:7.0,shift:.08,y:.20,bend:.13,slope:-.16},
    {size:.62,alpha:.36,blur:3.8,shift:.23,y:.38,bend:.13,slope:.17},
    {size:.78,alpha:.62,blur:.35,shift:.46,y:.60,bend:.15,slope:-.21},
    {size:.98,alpha:.43,blur:2.8,shift:.73,y:.47,bend:.15,slope:.28},
    {size:1.64,alpha:.32,blur:10.0,shift:1,y:.78,bend:.15,slope:-.13}
  ];
  const colors={base:[103,111,125],accent:[162,173,190],edge:[221,227,237]};
  const rgba=(c,a)=>'rgba('+c.join(',')+','+a+')';
  // Cache glass facets and optical blur once, not per animation frame.
  const buildSprites=()=>depths.map((d,level)=>Array.from({length:12},(_,variant)=>{
    const s=doc.createElement('canvas');s.width=s.height=96;
    const g=s.getContext('2d'), raw=doc.createElement('canvas');raw.width=raw.height=96;
    const r=raw.getContext('2d');r.translate(48,48);
    const lean=(random()-.5)*9,tip=18+random()*10,wide=10+random()*7;
    const poly=[[-29,-wide*.30],[-11,-wide+lean],[tip,-wide*.57],[28,wide*.18],[5,wide*.78],[-17,wide*.57]];
    const path=(c,points,dx=0,dy=0)=>{c.beginPath();points.forEach((p,i)=>i?c.lineTo(p[0]+dx,p[1]+dy):c.moveTo(p[0]+dx,p[1]+dy));c.closePath();};
    r.lineJoin='round';r.lineWidth=.8;
    path(r,poly,2,3);r.fillStyle=rgba(colors.base,.16);r.fill();r.strokeStyle=rgba(colors.base,.28);r.stroke();
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];path(r,[a,b,[b[0]+2,b[1]+3],[a[0]+2,a[1]+3]]);r.fillStyle=rgba(colors.base,.16+i*.025);r.fill();}
    const sheen=r.createLinearGradient(-30,-18,28,18);
    sheen.addColorStop(0,rgba(colors.edge,.25));sheen.addColorStop(.30,rgba(colors.base,.12));sheen.addColorStop(.65,rgba(colors.accent,.055));sheen.addColorStop(1,rgba(colors.base,.22));
    path(r,poly);r.fillStyle=sheen;r.fill();r.strokeStyle=rgba(colors.edge,.32);r.stroke();
    path(r,[poly[0],poly[1],[1,-1],poly[4],poly[5]]);r.fillStyle=rgba(colors.base,.10);r.fill();
    r.beginPath();r.moveTo(poly[1][0],poly[1][1]);r.lineTo(1,-1);r.lineTo(poly[3][0],poly[3][1]);r.strokeStyle=rgba(colors.edge,.28);r.stroke();
    r.beginPath();r.moveTo(poly[0][0],poly[0][1]);r.lineTo(poly[1][0],poly[1][1]);r.lineTo(poly[2][0],poly[2][1]);r.lineWidth=1.1;r.strokeStyle=rgba(colors.edge,.24+random()*.48);r.stroke();
    if(d.blur){g.filter='blur('+(d.blur*cfg.depthOfField*1.5)+'px)';}
    g.drawImage(raw,0,0);g.filter='none';
    return s;
  }));
  let sprites;
  const shares=[.22,.22,.27,.19,.10], particles=[];
  for(let l=0;l<depths.length;l++){
    for(let i=0;i<Math.round(cfg.count*shares[l]);i++){
      particles.push({l,u:random(),band:(random()+random()+random()-1.5)*.22,phase:random()*TAU,spin:(random()-.5)*.6,size:.60+random()*.85,alpha:.4+random()*.6,variant:Math.floor(random()*12)});
    }
  }
  const markers=Array.from({length:24},()=>({x:random(),y:random(),l:Math.floor(random()*5),phase:random()*TAU}));
  const grain=doc.createElement('canvas');grain.width=grain.height=128;
  const gc=grain.getContext('2d'),noise=gc.createImageData(128,128);
  for(let i=0;i<noise.data.length;i+=4){const v=random()>.5?255:0;noise.data[i]=noise.data[i+1]=noise.data[i+2]=v;noise.data[i+3]=Math.round(random()*23);}
  gc.putImageData(noise,0,0);
  let w=0,h=0,dpr=1,raf=0,visible=false,clock=0,last=0,start=-1,inside=false,press=null,rings=[],targetX=0,targetY=0,mx=0,my=0,scroll=0;
  const modal=doc.getElementById('video-modal');
  const active=()=>visible&&!doc.hidden&&!doc.documentElement.classList.contains('performance-mode')&&!doc.documentElement.classList.contains('page-morph-active')&&modal?.getAttribute('aria-hidden')!=='false';
  function resize(){
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height)return false;
    const ratio=Math.min(win.devicePixelRatio||1,compact.matches?1.0:1.4);
    if(w!==box.width||h!==box.height||dpr!==ratio){
      w=box.width;h=box.height;dpr=ratio;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    return true;
  }
  function render(now){
    if(!resize())return;
    if(!sprites)sprites=buildSprites();
    const dt=last?Math.min((now-last)/1000,.08):.016;last=now;
    if(start<0)start=now;
    if(!reduced.matches)clock+=dt*cfg.speed;
    const t=clock,fade=(reduced.matches||gridVisible)?1:clamp((now-start)/2200,0,1);
    const ease=1-Math.exp(-dt*3.2);
    mx+=(targetX-mx)*ease;my+=(targetY-my)*ease;
    const rect=section.getBoundingClientRect(),progress=clamp(-rect.top/Math.max(1,rect.height-h),0,1);
    scroll+=(progress-scroll)*(1-Math.exp(-dt*4));
    ctx.clearRect(0,0,w,h);
    const unit=clamp(w/1150,.62,1.3), hold=press&&!reduced.matches&&now-press.at>180;
    rings=rings.filter(r=>now-r.at<1700);
    for(const m of markers){
      if(compact.matches&&m.l%2===0)continue;
      const d=depths[m.l], x=m.x*w+mx*16*d.shift,y=m.y*h+my*12*d.shift;
      const a=(.045+.035*Math.sin(t*.32+m.phase))*fade,s=1.2+d.shift*1.1;
      ctx.globalAlpha=a;ctx.strokeStyle=cfg.shardColor;ctx.lineWidth=.8;
      ctx.beginPath();ctx.moveTo(x-s,y);ctx.lineTo(x+s,y);ctx.moveTo(x,y-s);ctx.lineTo(x,y+s);ctx.stroke();
    }
    for(let i=0;i<particles.length;i++){
      const p=particles[i];if(compact.matches&&i%2!==0)continue;
      const d=depths[p.l],u=(p.u+t*(.017+.004*p.l))%1, q=u*1.32-.16;
      const phase=q*TAU*(.8+p.l*.08)+p.l*1.65+t*.16;
      const twist=Math.sin(phase*.85+p.phase*.45);
      let x=q*w+mx*cfg.parallax*185*d.shift+(scroll-.5)*52*d.shift;
      let y=h*(d.y+d.slope*(q-.5)+d.bend*Math.sin(phase)+p.band*(.65+.35*twist))+my*cfg.parallax*140*d.shift-(scroll-.5)*Math.min(h*.36,260)*d.shift;
      const angle=Math.atan2(h*(d.slope+d.bend*Math.cos(phase)*TAU*(.8+p.l*.08)),w)+Math.sin(p.phase+t*.52)*.52;
      let flash=0;
      if(inside&&!reduced.matches){
        const dx=x-(targetX+.5)*w,dy=y-(targetY+.5)*h,dist=Math.hypot(dx,dy);
        const reach=125*unit,force=Math.max(0,1-dist/reach)*cfg.mouseStrength;
        if(dist>1&&force){x+=dx/dist*force*22*d.shift;y+=dy/dist*force*22*d.shift;}
      }
      if(hold){
        const dx=press.x-x,dy=press.y-y,dist=Math.hypot(dx,dy),reach=200*unit;
        if(dist<reach){const f=(1-dist/reach)*Math.min(.20,(now-press.at)/1800);x+=dx*f-Math.sin(t*2+p.phase)*16*f;y+=dy*f+Math.cos(t*2+p.phase)*16*f;flash+=f*.2;}
      }
      for(const r of rings){
        const age=(now-r.at)/1700, dist=Math.hypot(x-r.x,y-r.y),radius=age*Math.hypot(w,h)*.65;
        const a=Math.exp(-Math.pow((dist-radius)/38,2))*(1-age);
        flash+=a*.10;x+=Math.sin(p.phase)*a*5;y+=Math.cos(p.phase)*a*5;
      }
      const size=(21+9*d.shift)*unit*d.size*p.size;
      if(x<-size||x>w+size||y<-size||y>h+size)continue;
      const tilt=.70+.30*Math.abs(Math.cos(t*.58+p.phase));
      const edge=1-cfg.vignette*clamp(Math.abs(q-.5)*2,0,1);
      // Two soft cinematic light pools; isolated highlights, not a uniformly bright wireframe.
      const nx=x/w,ny=y/h;
      const key=Math.exp(-((nx-.28-.06*Math.sin(t*.16))**2*9+(ny-.32)**2*10));
      const rim=Math.exp(-((nx-.82)**2*12+(ny-.67-.05*Math.cos(t*.14))**2*13));
      const glint=.78+.22*Math.cos(t*.42+p.phase);
      const light=.30+.83*key+.58*rim;
      ctx.globalAlpha=clamp((p.alpha*d.alpha*glint*light+flash)*fade*edge,0,1);
      ctx.save();ctx.translate(x,y);ctx.rotate(angle+p.spin+t*.04*p.spin);ctx.scale(1,tilt);
      ctx.drawImage(sprites[p.l][p.variant],-size,-size,size*2,size*2);ctx.restore();
    }
    ctx.globalAlpha=cfg.glow*.24*fade;
    const gl=ctx.createRadialGradient(w*.30,h*.34,0,w*.30,h*.34,Math.max(w,h)*.48);
    gl.addColorStop(0,rgba(colors.accent,.24));gl.addColorStop(1,rgba(colors.base,0));ctx.fillStyle=gl;ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=cfg.grain;ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
  }
  let gridVisible=false;
  function tick(now){raf=0;if(!active()){last=0;return;}if(reduced.matches||!last||now-last>=(compact.matches?32:16)-0.5)render(now);if(!reduced.matches&&!gridVisible)raf=win.requestAnimationFrame(tick);}
  function sync(){if(!active()){if(raf)win.cancelAnimationFrame(raf);raf=0;last=0;return;}if(!raf)raf=win.requestAnimationFrame(tick);}
  function point(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,inside:e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom};}
  win.addEventListener('pointermove',e=>{if(!active()||reduced.matches||e.pointerType==='touch')return;const p=point(e);inside=p.inside&&section.contains(e.target);targetX=inside?p.x/Math.max(w,1)-.5:0;targetY=inside?p.y/Math.max(h,1)-.5:0;},{passive:true});
  doc.documentElement.addEventListener('pointerleave',()=>{inside=false;targetX=targetY=0;});
  section.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch'||reduced.matches||e.target.closest('a,button,input,textarea,select,label,[role="button"],video'))return;const p=point(e);if(p.inside)press={x:p.x,y:p.y,at:win.performance.now()};},{passive:true});
  function release(){if(!press)return;const now=win.performance.now();if(now-press.at<180)rings.push({...press,at:now});if(rings.length>4)rings.shift();press=null;}
  win.addEventListener('pointerup',release,{passive:true});win.addEventListener('pointercancel',()=>{press=null;},{passive:true});
  win.addEventListener('blur',()=>{press=null;inside=false;targetX=targetY=0;});
  doc.addEventListener('visibilitychange',sync);
  doc.addEventListener('gustavo:performance',sync);
  doc.addEventListener('gustavo:morph',sync);
  reduced.addEventListener('change',sync);compact.addEventListener('change',sync);
  win.addEventListener('resize',sync,{passive:true});
  const grid=doc.getElementById('portfolio-grid');
  if(grid&&win.IntersectionObserver)new win.IntersectionObserver(([entry])=>{
    gridVisible=entry.isIntersecting;
    last=0;
    sync();
  }).observe(grid);
  if(modal&&win.MutationObserver)new win.MutationObserver(sync).observe(modal,{attributes:true,attributeFilter:['aria-hidden']});
  if(win.IntersectionObserver)new win.IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();},{threshold:0}).observe(section);
  else{visible=true;sync();}
})(document,window);
