const stage = document.querySelector('.portfolio-aero-stage');
if (stage) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 700px)').matches;
  const fallback = () => {
    if (stage.dataset.renderer === 'fallback') return;
    stage.dataset.renderer = 'fallback';
    import('./portfolio-aero-fallback.js').then(module => module.mountFallback(stage, motion)).catch(() => {});
  };

  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (!navigator.gpu || motion.matches) {
      fallback();
      return;
    }
    import('./vendor/aero-shards.js').then(({ mountAeroShards }) => {
      mountAeroShards(stage, {
        shardColor: '#b0b0b0',
        accentColor: '#ededed',
        depthOfField: .75,
        glow: .35,
        grain: .045,
        count: compact ? 580 : 1300,
        dpr: compact ? 1 : 1.25,
        onError: fallback
      });
    }).catch(fallback);
  }, { rootMargin: '130px 0px' });
  observer.observe(stage);
}
