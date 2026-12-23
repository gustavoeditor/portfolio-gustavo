/* Click feel: buttons press in, and main actions burst a few small squares
   from the click point (the same pixel language as the page transitions). */
(function clickMotion(win,doc){
 'use strict';
 const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
 const PRESS='button,.btn-primary,.nav-btn,.nav-pack,.link-line,.nav-links a,[data-filter],.project-card .thumb,.feature,.trust-card,.quote-float';
 const BURST='.btn-primary,.nav-btn,.nav-pack,.quote-float,.reel-watch,[data-open-quote],[data-filter],.quote-submit,.order-buy';
 const calm=()=>reduce.matches||win.GustavoPerformance?.preference==='on';

 doc.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  const el=e.target.closest?.(PRESS);if(!el||el.disabled)return;
  el.classList.add('is-pressed');
  const up=()=>{el.classList.remove('is-pressed');win.removeEventListener('pointerup',up);win.removeEventListener('pointercancel',up);};
  win.addEventListener('pointerup',up);win.addEventListener('pointercancel',up);
 },{passive:true});

 doc.addEventListener('click',e=>{
  if(calm()||!e.clientX&&!e.clientY)return;
  const el=e.target.closest?.(BURST);if(!el)return;
  const light=getComputedStyle(el).color;
  const layer=doc.createElement('span');layer.className='click-burst';layer.setAttribute('aria-hidden','true');
  layer.style.left=e.clientX+'px';layer.style.top=e.clientY+'px';
  const n=8;
  for(let i=0;i<n;i++){
   const sq=doc.createElement('i');const angle=(i/n)*Math.PI*2+Math.random()*.6,dist=26+Math.random()*26,size=4+Math.round(Math.random()*4);
   sq.style.width=sq.style.height=size+'px';sq.style.background=i%3?'#f1f1f1':light;
   layer.appendChild(sq);
   sq.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(angle)*dist}px),calc(-50% + ${Math.sin(angle)*dist}px)) scale(.2)`,opacity:0}],{duration:520+Math.random()*180,easing:'cubic-bezier(.19,1,.22,1)',fill:'forwards'});
  }
  doc.body.appendChild(layer);
  win.setTimeout(()=>layer.remove(),800);
 });
})(window,document);
