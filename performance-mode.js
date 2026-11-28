/* Shared, persistent site performance preference. */
(function performanceMode(win,doc){
 'use strict';
 const key='gustavo-performance-mode-v1',root=doc.documentElement;
 let choice='auto',auto=false;
 try{const stored=win.localStorage.getItem(key);if(stored==='on'||stored==='off')choice=stored;}catch(_){}
 const mobile=win.matchMedia('(max-width:700px),(pointer:coarse)');
 function detect(){
   if(mobile.matches||win.navigator.connection?.saveData)return true;
   try{const canvas=doc.createElement('canvas'),gl=canvas.getContext('webgl',{failIfMajorPerformanceCaveat:true});const weak=!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();return weak;}catch(_){return true;}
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
 doc.addEventListener('click',e=>{const button=e.target.closest?.('[data-performance-toggle]');if(button)choose(!enabled());});
 doc.addEventListener('DOMContentLoaded',()=>apply(false),{once:true});
 win.addEventListener('storage',e=>{if(e.key!==key)return;choice=e.newValue==='on'||e.newValue==='off'?e.newValue:'auto';if(choice==='auto')auto=detect();apply();});
 mobile.addEventListener?.('change',()=>{if(choice==='auto'){auto=detect();apply();}});
})(window,document);
