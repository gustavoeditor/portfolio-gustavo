(function pageMorph(win,doc){
 const kind=url=>{try{const u=new URL(url,win.location.href);if(u.origin!==win.location.origin)return '';return /^\/(?:index\.html)?$/.test(u.pathname)?'home':/^\/loja(?:\.html)?\/?$/.test(u.pathname)?'store':'';}catch{return '';}};
 const disabled=()=>doc.documentElement.classList.contains('performance-mode')||win.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const pair=(a,b)=>{const x=kind(a),y=kind(b);return x&&y&&x!==y;};
 const root=doc.documentElement,key='gustavo-morph-pending-v2';
 let timer=0;
 function signal(active){
  if(root.classList.contains('page-morph-active')===active)return;
  root.classList.toggle('page-morph-active',active);
  doc.dispatchEvent(new CustomEvent('gustavo:morph',{detail:{active}}));
 }
 function release(){clearTimeout(timer);timer=0;signal(false);}
 function hold(ms=1800){signal(true);clearTimeout(timer);timer=setTimeout(release,ms);}
 function skip(transition){
  // Chrome rejects ready when a transition is intentionally skipped.
  transition.ready.catch(()=>{});
  transition.skipTransition();
  release();
 }
 // On arrival, block heavyweight canvas work before the very first paint.
 try{const mark=JSON.parse(win.sessionStorage.getItem(key)||'null');win.sessionStorage.removeItem(key);
  if(mark&&Date.now()-mark.at<10000&&kind(mark.to)===kind(win.location.href)&&!disabled()){root.classList.add('morph-arrived');hold(1800);}
 }catch(_){}
 // ready rejects on intentionally skipped transitions. Observe it in both documents
 // before calling skipTransition, without suppressing unrelated failures.
 function observeTransition(vt){
  if(!vt)return;
  vt.ready.catch(error=>{if(error?.name!=='AbortError')console.error('Page transition could not start:',error);});
  vt.finished.catch(error=>{if(error?.name!=='AbortError')console.error('Page transition could not finish:',error);});
 }
 function mark(to){try{win.sessionStorage.setItem(key,JSON.stringify({to,at:Date.now()}));}catch(_){}}
 doc.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||disabled())return;
  const a=e.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self')||!pair(win.location.href,a.href))return;
  if(!('onpageswap' in win)||!('onpagereveal' in win))return;
  mark(a.href);hold(1800);
 },{capture:true});
 win.addEventListener('pageswap',e=>{
  if(!e.viewTransition)return;
  observeTransition(e.viewTransition);
  const to=e.activation?.entry?.url;
  if(disabled()||(to&&!pair(win.location.href,to))){skip(e.viewTransition);return;}
  if(to)mark(to);hold(1800);
 });
 win.addEventListener('pagereveal',e=>{
  if(!e.viewTransition){release();return;}
  observeTransition(e.viewTransition);
  const from=win.navigation?.activation?.from?.url;
  if(disabled()||(from&&!pair(from,win.location.href))){skip(e.viewTransition);return;}
  root.classList.add('morph-arrived');hold(1800);
  e.viewTransition.finished.then(release,release);
 });
 win.addEventListener('pageshow',e=>{if(e.persisted&&!root.classList.contains('page-morph-active'))release();});
 doc.addEventListener('gustavo:performance',()=>{if(disabled())release();});
 // Run expensive initialization only after compositor snapshots have finished.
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
