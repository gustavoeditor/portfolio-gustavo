/* Pixel-grid transition: squares sweep in from the click, the change happens
   behind them, then they sweep out. One canvas, one rAF loop, no DOM per cell.
   Used for page changes, section jumps, the portfolio tabs and the player. */
(function pixelTransition(win,doc){
 'use strict';
 const root=doc.documentElement,KEY='gustavo-pixels-arrive-v1';
 const DARK='#0e0f11',LIGHT='#f2f4f8',MID='#8d939e',GLOW='rgba(214,226,255,.16)';
 const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
 // The sweep is one 2D canvas, cheap even on phones, so it runs in automatic lite mode;
 // only an explicit "Desempenho" choice or reduced motion turns it off.
 const enabled=()=>{
  if(reduce.matches)return false;
  const pref=win.GustavoPerformance?.preference;
  return pref?pref!=='on':!root.classList.contains('performance-mode');
 };

 // Arriving from a pixel navigation: stay covered from the very first paint.
 let arrival=null;
 try{
  const mark=JSON.parse(win.sessionStorage.getItem(KEY)||'null');
  win.sessionStorage.removeItem(KEY);
  if(mark&&Date.now()-mark.at<8000&&enabled()){arrival=mark;root.classList.add('px-arriving');}
 }catch(_){}

 const easeOut=t=>1-Math.pow(1-t,3);
 const clamp=t=>t<0?0:t>1?1:t;
 let busy=false;

 function signal(active){
  root.classList.toggle('px-active',active);
  doc.dispatchEvent(new win.CustomEvent('gustavo:pixels',{detail:{active}}));
 }

 // A layer covers either the viewport or one element's box (the portfolio grid).
 function makeLayer(rect){
  const canvas=doc.createElement('canvas');
  canvas.className='px-layer';canvas.setAttribute('aria-hidden','true');
  const full=!rect;
  const box=full?{left:0,top:0,width:win.innerWidth,height:win.innerHeight}:rect;
  const dpr=Math.min(win.devicePixelRatio||1,2);
  canvas.width=Math.ceil(box.width*dpr);canvas.height=Math.ceil(box.height*dpr);
  Object.assign(canvas.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  if(!full)canvas.classList.add('px-local');
  doc.body.appendChild(canvas);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const short=Math.min(box.width,box.height),long=Math.max(box.width,box.height);
  // Small cells: about 24px on a desktop screen, 19px on a phone.
  const size=Math.max(16,Math.min(28,Math.round(long/(box.width<720?44:60))));
  const cols=Math.ceil(box.width/size),rows=Math.ceil(box.height/size);
  return {canvas,ctx,box,size,cols,rows,short};
 }

 function cellsFor(layer,origin){
  const {box,size,cols,rows}=layer;
  const ox=(origin?.x??box.left+box.width/2)-box.left,oy=(origin?.y??box.top+box.height/2)-box.top;
  const far=Math.hypot(Math.max(ox,box.width-ox),Math.max(oy,box.height-oy))||1;
  const cells=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const cx=c*size+size/2,cy=r*size+size/2;
   // Distance sets the wave, jitter breaks it into the stepped, pixel look.
   cells.push({x:c*size,y:r*size,d:.68*(Math.hypot(cx-ox,cy-oy)/far)+.32*Math.random(),tone:Math.random()<.1});
  }
  return cells;
 }

 // mode 'cover': nothing -> solid. mode 'reveal': solid -> nothing.
 function sweep(layer,cells,mode,duration){
  const {ctx,box,size}=layer,life=.34;
  return new Promise(resolve=>{
   const start=win.performance.now();let done=false;
   // Background tabs stop rAF: never leave the page waiting on a frozen sweep.
   const guard=win.setTimeout(()=>{done=true;resolve();},duration+400);
   function frame(now){
    if(done)return;
    const t=clamp((now-start)/duration);
    ctx.clearRect(0,0,box.width,box.height);
    for(const cell of cells){
     const p=clamp((t-cell.d*(1-life))/life);
     let scale,color;
     if(mode==='cover'){
      if(p<=0)continue;
      scale=easeOut(p);color=p<.62?(cell.tone?MID:LIGHT):DARK;
     }else{
      if(p>=1)continue;
      scale=1-easeOut(p);color=p<=0?DARK:p<.4?(cell.tone?MID:LIGHT):DARK;
     }
     if(color===DARK){
      const side=size*scale+(scale>.9?1.5:0),off=(size-side)/2;
      ctx.fillStyle=DARK;ctx.fillRect(cell.x+off,cell.y+off,side,side);
     }else{
      // The wave front: a smaller bright square with a soft halo around it.
      const core=size*scale*.72,off=(size-core)/2;
      ctx.fillStyle=GLOW;ctx.fillRect(cell.x+off-3,cell.y+off-3,core+6,core+6);
      ctx.fillStyle=color;ctx.fillRect(cell.x+off,cell.y+off,core,core);
     }
    }
    if(t<1)win.requestAnimationFrame(frame);else{done=true;win.clearTimeout(guard);resolve();}
   }
   win.requestAnimationFrame(frame);
  });
 }

 function fill(layer){layer.ctx.fillStyle=DARK;layer.ctx.fillRect(0,0,layer.box.width,layer.box.height);}

 /* cover -> action (may be async) -> reveal. Falls back to the plain action
    when motion is reduced, in lite mode, or while another sweep is running. */
 async function run({origin,rect,action,cover=380,reveal=440}={}){
  if(!enabled()||busy){await action?.();return;}
  busy=true;signal(true);
  const layer=makeLayer(rect);
  try{
   const cells=cellsFor(layer,origin);
   await sweep(layer,cells,'cover',cover);
   fill(layer);
   await action?.();
   await new Promise(r=>{win.requestAnimationFrame(()=>win.requestAnimationFrame(r));win.setTimeout(r,120);});
   await sweep(layer,cellsFor(layer,origin),'reveal',reveal);
  }finally{layer.canvas.remove();busy=false;signal(false);}
 }

 // Cover the screen, then load the next page; it reveals itself on arrival.
 async function navigate(url,origin){
  if(!enabled()){win.location.href=url;return;}
  if(busy)return;
  busy=true;signal(true);
  const layer=makeLayer(null);
  await sweep(layer,cellsFor(layer,origin),'cover',400);
  fill(layer);
  try{win.sessionStorage.setItem(KEY,JSON.stringify({at:Date.now(),x:origin?.x/win.innerWidth,y:origin?.y/win.innerHeight}));}catch(_){}
  win.location.href=url;
 }

 function arrive(){
  if(!arrival)return;
  const layer=makeLayer(null);fill(layer);root.classList.remove('px-arriving');signal(true);busy=true;
  const origin=Number.isFinite(arrival.x)?{x:arrival.x*win.innerWidth,y:arrival.y*win.innerHeight}:null;
  arrival=null;
  // Two frames so the new page has painted under the cover before it opens.
  win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>{
   sweep(layer,cellsFor(layer,origin),'reveal',520).then(()=>{layer.canvas.remove();busy=false;signal(false);});
  }));
 }
 if(arrival){if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',arrive,{once:true});else arrive();}

 // Coming back with the browser's back button restores a covered snapshot: clear it.
 win.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  doc.querySelectorAll('.px-layer').forEach(el=>el.remove());busy=false;root.classList.remove('px-arriving','px-active');signal(false);
 });

 const pointOf=e=>e&&Number.isFinite(e.clientX)&&(e.clientX||e.clientY)?{x:e.clientX,y:e.clientY}:null;
 const centerOf=el=>{const b=el.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};};

 // Internal page links (home <-> store and the other pages).
 doc.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const a=e.target.closest?.('a[href]');
  if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self')||a.hasAttribute('data-no-pixels'))return;
  let url;try{url=new URL(a.href,win.location.href);}catch(_){return;}
  if(url.origin!==win.location.origin)return;
  const here=new URL(win.location.href);
  if(url.pathname===here.pathname&&url.search===here.search){
   // Same page: section jumps from the menu, the logo and links marked data-pixel.
   if(!url.hash||!a.closest('.nav-links,.logo,[data-pixel]'))return;
   const target=doc.getElementById(decodeURIComponent(url.hash.slice(1)));
   if(!target||!enabled())return;
   e.preventDefault();
   run({origin:pointOf(e)||centerOf(a),action:()=>{
    win.history.pushState(null,'',url.hash);
    target.scrollIntoView({behavior:'instant',block:'start'});
   }});
   return;
  }
  if(!enabled()||/\.(?:zip|exe|pdf|mp4|json)$/i.test(url.pathname))return;
  e.preventDefault();
  navigate(url.href,pointOf(e)||centerOf(a));
 });

 /* Reveal one element (the player window) through an animated pixel mask:
    tiny cells switch on from the click point, and a glowing front of small
    squares travels over the edge of what is being revealed. */
 let audio=null;
 function shimmer(duration,down=false){
  // A faint digital sparkle, synthesized: no audio file to download.
  try{
   audio=audio||new (win.AudioContext||win.webkitAudioContext)();
   if(audio.state==='suspended')audio.resume();
   const t0=audio.currentTime+.01,out=audio.createGain();
   out.gain.value=.05;out.connect(audio.destination);
   const notes=[1568,1760,2093,2349,2637,3136,3520];
   const steps=9;
   for(let i=0;i<steps;i++){
    const at=t0+(duration/1000)*(i/steps)*.85,osc=audio.createOscillator(),g=audio.createGain();
    // Closing plays the same sparkle descending.
    const k=down?steps-1-i:i;
    osc.type=i%2?'triangle':'sine';osc.frequency.value=notes[(k*3)%notes.length]*(down?.84:1)*(1+Math.random()*.01);
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.55-i*.04,at+.006);g.gain.exponentialRampToValueAtTime(.0008,at+.07);
    osc.connect(g);g.connect(out);osc.start(at);osc.stop(at+.08);
   }
   // Soft air under the sparkle.
   const len=Math.ceil(audio.sampleRate*duration/1000),buf=audio.createBuffer(1,len,audio.sampleRate),data=buf.getChannelData(0);
   for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len);
   const noise=audio.createBufferSource(),band=audio.createBiquadFilter(),ng=audio.createGain();
   noise.buffer=buf;band.type='bandpass';band.Q.value=.9;band.frequency.setValueAtTime(down?6200:2400,t0);band.frequency.exponentialRampToValueAtTime(down?1800:6800,t0+duration/1000);
   ng.gain.setValueAtTime(.0001,t0);ng.gain.exponentialRampToValueAtTime(.12,t0+.05);ng.gain.exponentialRampToValueAtTime(.0001,t0+duration/1000);
   noise.connect(band);band.connect(ng);ng.connect(out);noise.start(t0);
  }catch(_){}
 }

 /* hide:true plays it backwards: the far cells switch off first and the
    window collapses into the origin point, leaving the element masked out
    until clearMask(). */
 function revealElement(el,{origin,duration=560,sound=true,hide=false}={}){
  if(!el)return Promise.resolve();
  if(!enabled())return Promise.resolve();
  el.classList.add('px-masking');el.dataset.pxRun=String((Number(el.dataset.pxRun)||0)+1);
  const token=el.dataset.pxRun;
  const box=el.getBoundingClientRect();
  const cell=box.width<720?9:12;
  const cols=Math.ceil(box.width/cell),rows=Math.ceil(box.height/cell);
  // Mask: one canvas pixel per cell, scaled up crisp (image-rendering: pixelated).
  const mask=doc.createElement('canvas');mask.width=cols;mask.height=rows;
  const mctx=mask.getContext('2d');
  const setMask=url=>{el.style.webkitMaskImage=el.style.maskImage='url('+url+')';};
  if(hide){mctx.fillStyle='#000';mctx.fillRect(0,0,cols,rows);}
  setMask(mask.toDataURL());
  // Glow layer above the element, same box.
  const glow=doc.createElement('canvas');glow.className='px-glow';glow.setAttribute('aria-hidden','true');
  const dpr=Math.min(win.devicePixelRatio||1,2);
  glow.width=Math.ceil(box.width*dpr);glow.height=Math.ceil(box.height*dpr);
  Object.assign(glow.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  doc.body.appendChild(glow);
  const g=glow.getContext('2d');g.scale(dpr,dpr);
  const ox=clamp(((origin?.x??box.left+box.width/2)-box.left)/box.width)*box.width;
  const oy=clamp(((origin?.y??box.top+box.height/2)-box.top)/box.height)*box.height;
  const far=Math.hypot(Math.max(ox,box.width-ox),Math.max(oy,box.height-oy))||1;
  const delays=new Float32Array(cols*rows),sparks=new Uint8Array(cols*rows);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const i=r*cols+c;
   const dist=Math.hypot(c*cell+cell/2-ox,r*cell+cell/2-oy)/far;
   delays[i]=.74*(hide?1-dist:dist)+.26*Math.random();
   sparks[i]=Math.random()<.42?1:0;
  }
  if(sound)shimmer(duration,hide);
  const life=.22;
  return new Promise(resolve=>{
   const start=win.performance.now();let done=false;
   const finish=()=>{if(done)return;done=true;win.clearTimeout(guard);glow.remove();if(!hide&&el.dataset.pxRun===token)clearMask(el);resolve();};
   const guard=win.setTimeout(finish,duration+500);
   const img=mctx.createImageData(cols,rows),px=img.data;
   function frame(now){
    if(done)return;
    const t=clamp((now-start)/duration);
    g.clearRect(0,0,box.width,box.height);
    for(let i=0;i<delays.length;i++){
     const p=clamp((t-delays[i]*(1-life))/life);
     const on=p>=1?1:easeOut(p);
     px[i*4+3]=Math.round((hide?1-on:on)*255);
     // Sparks live on the front: bright while the cell turns on, gone once it is in.
     if(sparks[i]&&p>0&&p<1){
      const c=i%cols,r=(i/cols)|0,fade=p<.5?p*2:(1-p)*2;
      const core=cell*.5*(.6+.4*fade),x=c*cell+(cell-core)/2,y=r*cell+(cell-core)/2;
      g.globalAlpha=.22*fade;g.fillStyle='#cfdcff';g.fillRect(x-3,y-3,core+6,core+6);
      g.globalAlpha=.95*fade;g.fillStyle='#ffffff';g.fillRect(x,y,core,core);
     }
    }
    g.globalAlpha=1;
    if(el.dataset.pxRun!==token){finish();return;} // a newer reveal took over
    mctx.putImageData(img,0,0);setMask(mask.toDataURL());
    if(t<1)win.requestAnimationFrame(frame);else finish();
   }
   win.requestAnimationFrame(frame);
  });
 }

 function clearMask(el){if(!el)return;el.style.webkitMaskImage=el.style.maskImage='';el.classList.remove('px-masking');}
 const hideElement=(el,opts={})=>revealElement(el,{...opts,hide:true});

 win.GustavoPixels={run,navigate,revealElement,hideElement,clearMask,enabled,busy:()=>busy,pointOf,centerOf};
})(window,document);
