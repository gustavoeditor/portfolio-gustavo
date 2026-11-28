/* Native FAQ disclosure with reversible height motion. */
(function mountFAQ(doc,win){
  const root=doc.querySelector('.storefront .faq-list');if(!root)return;
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  const instant=()=>reduced.matches||doc.documentElement.classList.contains('performance-mode');
  const states=new Map();
  const settle=(el,state,open)=>{
    if(state.animation){state.animation.onfinish=null;state.animation.cancel();state.animation=null;}
    el.open=open;el.style.removeProperty('height');el.removeAttribute('data-faq-animating');el.removeAttribute('data-faq-target');state.target=open;
  };
  for(const el of root.querySelectorAll('details')){
    const summary=el.querySelector('summary'),answer=el.querySelector('p');if(!summary||!answer||!el.animate)continue;
    const state={animation:null,target:el.open};states.set(el,state);
    summary.addEventListener('click',event=>{
      if(event.defaultPrevented)return;
      const target=state.animation?!state.target:!el.open;
      if(instant()){if(state.animation){event.preventDefault();settle(el,state,target);}return;}
      event.preventDefault();
      const from=el.getBoundingClientRect().height;
      if(state.animation){state.animation.onfinish=null;state.animation.cancel();state.animation=null;}
      el.style.removeProperty('height');
      el.open=true;
      const full=el.getBoundingClientRect().height;
      const style=win.getComputedStyle(el);
      const collapsed=summary.getBoundingClientRect().height+(parseFloat(style.borderTopWidth)||0)+(parseFloat(style.borderBottomWidth)||0)+(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
      const to=target?full:collapsed;
      state.target=target;
      el.setAttribute('data-faq-target',String(target));
      el.setAttribute('data-faq-animating','');
      el.style.height=from+'px';
      const animation=el.animate([{height:from+'px'},{height:to+'px'}],{duration:target?340:280,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
      state.animation=animation;
      animation.onfinish=()=>{if(state.animation===animation)settle(el,state,target);};
    });
  }
  const finishAll=()=>{if(instant())for(const [el,state] of states)if(state.animation)settle(el,state,state.target);};
  doc.addEventListener('gustavo:performance',finishAll);
  reduced.addEventListener?.('change',finishAll);
})(document,window);
