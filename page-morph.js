(function pageMorph(win,doc){
 const kind=url=>{try{const u=new URL(url,win.location.href);if(u.origin!==win.location.origin)return '';return /^\/(?:index\.html)?$/.test(u.pathname)?'home':/^\/loja(?:\.html)?\/?$/.test(u.pathname)?'store':'';}catch{return '';}};
 const disabled=()=>doc.documentElement.classList.contains('performance-mode')||win.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const pair=(a,b)=>{const x=kind(a),y=kind(b);return x&&y&&x!==y;};
 win.addEventListener('pageswap',e=>{if(!e.viewTransition)return;if(disabled()||!pair(win.location.href,e.activation?.entry?.url))e.viewTransition.skipTransition();});
 win.addEventListener('pagereveal',e=>{if(!e.viewTransition)return;if(disabled()||!pair(win.navigation?.activation?.from?.url,win.location.href))e.viewTransition.skipTransition();});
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
