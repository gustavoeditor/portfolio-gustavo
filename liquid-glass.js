/* Native rounded glass refraction using SVG backdrop displacement. */
(function liquidGlass(doc,win){
  'use strict';
  if(!win.ResizeObserver||!win.MutationObserver)return;
  const supportsLens=win.CSS?.supports('backdrop-filter','url("#liquid-test")')&&!/Firefox\//.test(win.navigator.userAgent)&&!/Version\/.*Safari\//.test(win.navigator.userAgent);
  // The explicit site performance preference controls whether optics are enabled.
  // SVG displacement map represents a shallow rounded lens: refraction is strongest
  // inside the bevel, zero at the outside edge and in the center.
  const NS='http://www.w3.org/2000/svg',X='http://www.w3.org/1999/xlink';
  const svg=doc.createElementNS(NS,'svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');
  svg.style.cssText='position:absolute;left:0;top:0;pointer-events:none;overflow:hidden';
  const defs=doc.createElementNS(NS,'defs');svg.append(defs);doc.body.append(svg);
  const surfaceSelector='.wave-home .nav-shell,.wave-home .trust-card,.wave-home .contact-inner,.wave-home .mini-form,.wave-home .faq-item,.wave-home .services,.wave-home #portfolio-grid .project-card,.storefront .order,.storefront .store-header,.storefront .tool-card,.storefront .faq-list details,.wave-home .modal-panel,.wave-home .modal-top,.wave-home .modal-foot,.wave-home .modal-skip,.wave-home .modal-close,.wave-home .vip-center,.wave-home .vip-quality,.wave-home .vip-quality-menu,.wave-home .vip-controlbar';
  const mediaSelector='.wave-home .thumb:not(#portfolio-grid .thumb),.wave-home .feature,.wave-home .hero-poster,.wave-home .vip-player';
  const selector=surfaceSelector+','+mediaSelector;
  const active=new Map();let serial=0;
  const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});if(!ctx)return;
  const make=(tag,attrs)=>{const n=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mapCache=new Map();
  function map(w,h,r,bevel){
    const ratio=Math.min(1,640/Math.max(w,h)),cw=Math.max(2,Math.ceil(w*ratio)),ch=Math.max(2,Math.ceil(h*ratio));
    canvas.width=cw;canvas.height=ch;
    const im=ctx.createImageData(cw,ch),a=im.data;
    // The interior of the lens is neutral. Only its rim needs optical calculations.
    const pixels=new Uint32Array(a.buffer);
    const neutral=new Uint8Array([128,128,128,255]);
    pixels.fill(new Uint32Array(neutral.buffer)[0]);
    const rim=r+bevel;
    const xInset=Math.ceil(rim*cw/w),yInset=Math.ceil(rim*ch/h);
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
      if(y>=yInset&&y<ch-yInset&&x>=xInset&&x<cw-xInset){
        x=cw-xInset-1;
        continue;
      }
      const px=(x+.5)/cw*w-w/2,py=(y+.5)/ch*h-h/2;
      const qx=Math.abs(px)-(w/2-r),qy=Math.abs(py)-(h/2-r);
      const ox=Math.max(qx,0),oy=Math.max(qy,0),len=Math.hypot(ox,oy);
      const d=len+Math.min(Math.max(qx,qy),0)-r;
      const f=clamp(-d/bevel,0,1);
      let nx=0,ny=0;
      if(len>.0001){nx=ox/len*Math.sign(px);ny=oy/len*Math.sign(py);}
      else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
      const strength=d<0&&d>-bevel?Math.sin(Math.PI*f)**2*.70:0;
      const i=(y*cw+x)*4;
      a[i]=Math.round(128-127*nx*strength);a[i+1]=Math.round(128-127*ny*strength);a[i+2]=128;a[i+3]=255;
    }
    ctx.putImageData(im,0,0);return canvas.toDataURL('image/png');
  }
  function refresh(el){
    const rec=active.get(el);if(!rec||!el.isConnected)return;
    const w=el.offsetWidth,h=el.offsetHeight;if(w<2||h<2)return;
    const style=win.getComputedStyle(el),r=clamp(parseFloat(style.borderTopLeftRadius)||0,0,Math.min(w,h)/2);
    const bevel=clamp(Math.min(w,h)*.25,12,40);
    const sig=[w,h,r].join(':');if(rec.sig===sig)return;
    let href=mapCache.get(sig);
    if(!href){
      href=map(w,h,r,bevel);
      if(mapCache.size>=32)mapCache.delete(mapCache.keys().next().value);
      mapCache.set(sig,href);
    }
    rec.sig=sig;
    rec.image.setAttribute('width',w);rec.image.setAttribute('height',h);
    rec.image.setAttribute('href',href);rec.image.setAttributeNS(X,'xlink:href',href);
    rec.displace.setAttribute('scale',String(clamp(Math.min(w,h)*.16,12,30)));
    el.style.setProperty('--liquid-lens','url("#'+rec.id+'")');el.classList.add('liquid-refract');
  }
  const resize=new win.ResizeObserver(entries=>entries.forEach(e=>refresh(e.target)));
  const nearby=win.IntersectionObserver?new win.IntersectionObserver(entries=>{
    for(const entry of entries){
      const el=entry.target,rec=active.get(el);
      if(!rec)continue;
      if(entry.isIntersecting){resize.observe(el);refresh(el);}
      else resize.unobserve(el);
    }
  },{rootMargin:'180px'}):null;
  function add(el){
    el.classList.add('liquid-surface');
    if(el.matches(mediaSelector))el.classList.add('liquid-media-surface');
    if(doc.documentElement.classList.contains('performance-mode')||!supportsLens||active.has(el))return;
    const id='liquid-lens-'+(++serial);
    const filter=make('filter',{id,x:'0%',y:'0%',width:'100%',height:'100%',filterUnits:'objectBoundingBox',primitiveUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'});
    const image=make('feImage',{x:0,y:0,width:1,height:1,preserveAspectRatio:'none',result:'lens'});
    const displace=make('feDisplacementMap',{in:'SourceGraphic',in2:'lens',scale:8,xChannelSelector:'R',yChannelSelector:'G'});
    filter.append(image,displace);defs.append(filter);active.set(el,{id,filter,image,displace,sig:''});
    if(nearby)nearby.observe(el);
    else {resize.observe(el);refresh(el);}
  }
  function scan(){
    if(doc.documentElement.classList.contains('page-morph-active'))return;
    const off=doc.documentElement.classList.contains('performance-mode');
    const modal=doc.getElementById('video-modal'),closed=modal?.getAttribute('aria-hidden')==='true';
    const inClosedModal=el=>closed&&modal.contains(el);
    for(const [el,r] of active)if(off||!el.isConnected||inClosedModal(el)||!el.matches(selector)){nearby?.unobserve(el);resize.unobserve(el);r.filter.remove();el.classList.remove('liquid-refract');el.style.removeProperty('--liquid-lens');active.delete(el);}
    doc.querySelectorAll(selector).forEach(el=>{
      el.classList.add('liquid-surface');
      if(el.matches(mediaSelector))el.classList.add('liquid-media-surface');
      if(!inClosedModal(el))add(el);
    });
  }
  let queued=false;
  const schedule=()=>{if(queued)return;queued=true;win.requestAnimationFrame(()=>{queued=false;scan();});};
  doc.addEventListener('gustavo:performance',scan);
  doc.addEventListener('gustavo:morph',e=>{if(!e.detail.active){if(window.requestIdleCallback)window.requestIdleCallback(scan,{timeout:900});else setTimeout(scan,120);}});
  scan();
  const obs=new win.MutationObserver(schedule);
  obs.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','aria-hidden']});
  // Retain blur-only fallback when SVG backdrop filtering is unsupported.
})(document,window);
