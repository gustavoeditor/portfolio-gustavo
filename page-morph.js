/* Page transitions are drawn by pixel-transition.js. This keeps the shared
   "morph" signal that pauses the heavy renderers while the squares are on screen. */
(function pageMorph(win,doc){
 const root=doc.documentElement;
 function signal(active){
  if(root.classList.contains('page-morph-active')===active)return;
  root.classList.toggle('page-morph-active',active);
  doc.dispatchEvent(new CustomEvent('gustavo:morph',{detail:{active}}));
 }
 if(root.classList.contains('px-arriving'))signal(true);
 doc.addEventListener('gustavo:pixels',e=>signal(e.detail.active));
 win.addEventListener('pageshow',e=>{if(e.persisted)signal(false);});
 win.GustavoMorph={active:()=>root.classList.contains('page-morph-active'),whenIdle(fn){
  if(!this.active()){fn();return;}
  const listener=e=>{if(!e.detail.active){doc.removeEventListener('gustavo:morph',listener);win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>{if(this.active())this.whenIdle(fn);else fn();}));}};
  doc.addEventListener('gustavo:morph',listener);
 }};
 doc.addEventListener('DOMContentLoaded',()=>{
  if(!doc.body.classList.contains('storefront'))return;
  const shell=doc.getElementById('nav-shell'),menu=doc.getElementById('menu-btn'),nav=doc.getElementById('nav-links');if(!shell||!menu||!nav)return;
  function close(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Abrir menu');menu.textContent='☰';}
  menu.addEventListener('click',()=>{if(nav.classList.contains('open'))return close();nav.classList.add('open');menu.setAttribute('aria-expanded','true');menu.setAttribute('aria-label','Fechar menu');menu.textContent='×';});
  nav.addEventListener('click',e=>{if(e.target.closest('a'))close();});
  doc.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  const scroll=()=>shell.classList.toggle('scrolled',win.scrollY>30);win.addEventListener('scroll',scroll,{passive:true});scroll();
 },{once:true});
})(window,document);
