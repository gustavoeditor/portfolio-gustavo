/* First-visit guidance for the existing performance toggle. */
(function(win,doc){
 'use strict';
 const seenKey='gustavo-performance-tip-seen-v1';
 function init(){
   let seen=false;
   try{seen=win.localStorage.getItem(seenKey)==='1';}catch(_){}
   if(seen||!doc.querySelector('[data-performance-toggle]'))return;
   const tip=doc.createElement('aside');
   tip.className='performance-tip';
   tip.hidden=true;
   tip.setAttribute('role','dialog');
   tip.setAttribute('aria-labelledby','performance-tip-title');
   tip.innerHTML='<button class="performance-tip-close" type="button" aria-label="Fechar aviso">×</button><h2 class="performance-tip-head" id="performance-tip-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-7l1-7Z"/></svg> Dica para navegar melhor</h2><p>O site está travando ou lento? Ative o modo Performance no botão do topo para reduzir os efeitos visuais e deixar a navegação mais leve.</p><div class="performance-tip-actions"><button class="performance-tip-action" type="button" data-performance-tip-enable>Ativar Performance</button><button class="performance-tip-dismiss" type="button" data-performance-tip-dismiss>Entendi</button></div>';
   doc.body.appendChild(tip);
   const toggle=doc.querySelector('[data-performance-toggle]');
   const close=()=>{
     try{win.localStorage.setItem(seenKey,'1');}catch(_){}
     tip.classList.remove('is-visible');
     win.setTimeout(()=>tip.remove(),320);
     toggle?.classList.remove('is-hint-target');
   };
   tip.querySelector('.performance-tip-close').addEventListener('click',close);
   tip.querySelector('[data-performance-tip-dismiss]').addEventListener('click',close);
   tip.querySelector('[data-performance-tip-enable]').addEventListener('click',()=>{
     win.GustavoPerformance?.set(true);
     close();
   });
   if(toggle&&!win.GustavoPerformance?.enabled())toggle.classList.add('is-hint-target');
   tip.hidden=false;
   requestAnimationFrame(()=>requestAnimationFrame(()=>tip.classList.add('is-visible')));
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
})(window,document);
