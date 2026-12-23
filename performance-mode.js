/* Shared, persistent site performance preference. */
(function performanceMode(win,doc){
 'use strict';
 const key='gustavo-performance-mode-v1',root=doc.documentElement;
 let choice='auto',auto=false;
 try{const stored=win.localStorage.getItem(key);if(stored==='on'||stored==='off')choice=stored;}catch(_){}
 const mobile=win.matchMedia('(max-width:700px),(pointer:coarse)');
 function detect(){
   const nav=win.navigator,memory=nav.deviceMemory,cores=nav.hardwareConcurrency;
   const weakDevice=(memory>0&&memory<=4)||(cores>0&&cores<=4);
   return mobile.matches || weakDevice || Boolean(nav.connection?.saveData) || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
 }
 if(choice==='auto')auto=detect();
 const enabled=()=>choice==='on'||choice==='auto'&&auto;
 function updateButtons(){doc.querySelectorAll('[data-performance-toggle]').forEach(btn=>{
   const on=enabled();btn.setAttribute('aria-pressed',String(on));btn.setAttribute('aria-label','Modo desempenho: '+(on?'ativado. Desativar':'desativado. Ativar'));
   btn.title=on?'Modo desempenho ativado. Clique para restaurar os efeitos.':'Ativar modo desempenho: menos efeitos, site mais leve.';
   const state=btn.querySelector('[data-performance-state]');if(state)state.textContent=on?'Desempenho ✓':'Desempenho';
 });}
 function apply(notify=true){
   const on=enabled();root.classList.toggle('performance-mode',on);root.classList.toggle('lite',on);
   updateButtons();if(notify)doc.dispatchEvent(new win.CustomEvent('gustavo:performance',{detail:{enabled:on,preference:choice}}));
 }
 function choose(on){choice=on?'on':'off';try{win.localStorage.setItem(key,choice);}catch(_){}apply();}
 win.GustavoPerformance={enabled,set:choose,autoDetectSlow(){if(choice==='auto'&&!auto){auto=true;apply();}},get preference(){return choice;}};
 apply(false);
 doc.addEventListener('click',e=>{
   const button=e.target.closest?.('[data-performance-toggle]');
   if(!button)return;
   const rect=button.getBoundingClientRect?.()||{left:0,top:0,width:0,height:0};
   button.style?.setProperty?.('--press-x',(e.clientX?e.clientX-rect.left:rect.width/2)+'px');
   button.style?.setProperty?.('--press-y',(e.clientY?e.clientY-rect.top:rect.height/2)+'px');
   choose(!enabled());
   button.classList?.remove?.('is-switching');
   void button.offsetWidth;
   button.classList?.add?.('is-switching');
   button.addEventListener?.('animationend',()=>button.classList?.remove?.('is-switching'),{once:true});
 });
 doc.addEventListener('DOMContentLoaded',()=>apply(false),{once:true});
 win.addEventListener('storage',e=>{if(e.key!==key)return;choice=e.newValue==='on'||e.newValue==='off'?e.newValue:'auto';if(choice==='auto')auto=detect();apply();});
 mobile.addEventListener?.('change',()=>{if(choice==='auto'){auto=detect();apply();}});
})(window,document);
