export function mountFallback(stage, motion) {
  const section = stage.closest('.portfolio-aero');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const compact = matchMedia('(max-width: 700px)').matches;
  let seed = 41799;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const layers = [
    [132, 8, 3.1, .19, .055],
    [149, 7, 1.9, .24, .085],
    [178, 9, 1.1, .30, .12],
    [215, 11, .28, .44, .18],
    [196, 16, .18, .52, .24]
  ].map(([count, size, blur, opacity, parallax], depth) => {
    const canvas = document.createElement('canvas');
    canvas.style.filter = 'blur(' + blur + 'px)';
    stage.append(canvas);
    const crystals = Array.from({length: compact ? Math.ceil(count * .53) : count}, () => ({
      u: random(),
      offset: (random() + random() + random() - 1.5) * .102,
      length: .38 + random() * 1.24,
      shape: random(),
      angle: random() - .5,
      phase: random() * Math.PI * 2
    }));
    return {canvas, ctx: canvas.getContext('2d'), depth, size, opacity, parallax, crystals};
  }).filter(layer => layer.ctx);
  const pointer = {x: 0, y: 0, inside: false, since: 0, lastClick: 0, release: 0};
  let width = 0, height = 0, frame = 0, visible = false, last = 0, clock = 0;

  function queue() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function sizeCanvas() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(800000 / (width * height)));
    for (const {canvas, ctx} of layers) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    queue();
  }

  function renderCrystal(ctx, x, y, length, height, tilt, faceLight, opacity, shape) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.globalAlpha = opacity;
    const tint = Math.round(82 + faceLight * 65);
    ctx.fillStyle = 'rgb(' + tint + ' ' + tint + ' ' + tint + ' / .26)';
    ctx.strokeStyle = 'rgb(245 245 245 / ' + (.26 + faceLight * .6) + ')';
    ctx.lineWidth = .85;
    ctx.beginPath();
    ctx.moveTo(-length, -height * .32);
    ctx.lineTo(length * (.4 + shape * .35), -height);
    ctx.lineTo(length, height * (.16 + shape * .62));
    ctx.lineTo(-length * .38, height);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = opacity * .52;
    ctx.beginPath();
    ctx.moveTo(-length, -height * .32);
    ctx.lineTo(-length * .37, height * 1.31);
    ctx.lineTo(length, height * (.44 + shape * .62));
    ctx.stroke();
    ctx.restore();
  }

  function draw(now) {
    frame = 0;
    if (!width || !height) return;
    const reduced = motion.matches;
    const interval = last ? now - last : 33;
    if (!reduced && interval < 28) { queue(); return; }
    last = now;
    if (!reduced) clock += Math.min(interval / 1000, .05);
    const elapsed = reduced ? 0 : clock;
    const bounds = section.getBoundingClientRect();
    const progress = clamp((innerHeight * .82 - bounds.top) / (bounds.height + innerHeight * .64), 0, 1);
    const pressAge = pointer.since ? (now - pointer.since) / 1000 : 0;
    const clickAge = (now - pointer.lastClick) / 1000;
    const releaseAge = (now - pointer.release) / 1000;

    for (const {canvas, ctx, depth, size, opacity, parallax, crystals} of layers) {
      const lift = reduced ? 0 : height * (progress - .5) * parallax;
      canvas.style.transform = 'translateY(' + lift.toFixed(1) + 'px)';
      ctx.clearRect(0, 0, width, height);
      for (const crystal of crystals) {
        const u = (crystal.u + elapsed * (.025 + depth * .004)) % 1;
        const angle = u * 5.7 + depth * 1.37 + elapsed * .28;
        let x = (u * 1.18 - .09) * width;
        let y = height * (.27 + depth * .111 + Math.sin(angle) * (.09 + depth * .01) + crystal.offset);
        let flash = 0;
        const dx = x - pointer.x;
        const dy = y + lift - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (!reduced && pointer.inside) {
          const radius = width < 700 ? 76 : 128;
          const reach = Math.exp(-distance * distance / (radius * radius));
          const gathering = pressAge > .18 && depth > 1;
          const force = gathering ? -reach * Math.min(.76, pressAge) * distance : reach * (16 + depth * 9);
          x += dx / distance * force;
          y += dy / distance * force;
          flash += reach * .31;
        }
        if (!reduced && pointer.lastClick && clickAge < 1.35) {
          const ring = Math.exp(-Math.pow((distance - clickAge * 380) / 61, 2)) * (1 - clickAge / 1.35);
          x += dx / distance * ring * (10 + depth * 4);
          y += dy / distance * ring * (10 + depth * 4);
          flash += ring * .72;
        }
        if (!reduced && pointer.release && releaseAge < .5) {
          flash += Math.exp(-distance * distance / 12000) * (1 - releaseAge * 2) * .56;
        }
        const light = clamp(.42 + Math.sin(crystal.phase + angle * 1.4) * .35 + flash, 0, 1);
        const length = size * crystal.length * (compact ? .76 : 1);
        renderCrystal(ctx, x, y, length, Math.max(1, length * (.17 + crystal.shape * .20)),
          Math.cos(angle) * .54 + crystal.angle * .95, light, opacity * (.55 + light * .45), crystal.shape);
      }
      if (depth === 1 || depth === 3) {
        ctx.strokeStyle = 'rgba(220,220,220,.31)';
        ctx.lineWidth = .7;
        ctx.beginPath();
        for (let i = 0; i < 13; i++) {
          const x = ((i * 151 + depth * 38 + elapsed * 3) % width);
          const y = (i * 79 + depth * 28) % height;
          ctx.moveTo(x - 2.3, y); ctx.lineTo(x + 2.3, y);
          ctx.moveTo(x, y - 2.3); ctx.lineTo(x, y + 2.3);
        }
        ctx.stroke();
      }
    }
    if (!reduced) queue();
  }

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  function locate(event) {
    const rect = stage.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.inside = pointer.x >= 0 && pointer.x <= rect.width && pointer.y >= 0 && pointer.y <= rect.height;
  }

  section.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') locate(event);
  }, {passive: true});
  section.addEventListener('pointerleave', () => { pointer.inside = false; });
  section.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.pointerType === 'touch' || motion.matches ||
        event.target.closest('a,button,input,label,[role="button"]')) return;
    locate(event);
    if (pointer.inside) pointer.since = performance.now();
  });
  window.addEventListener('pointerup', () => {
    if (!pointer.since) return;
    const now = performance.now();
    if (now - pointer.since < 180) pointer.lastClick = now;
    else pointer.release = now;
    pointer.since = 0;
  });
  window.addEventListener('pointercancel', () => { pointer.since = 0; });
  new ResizeObserver(sizeCanvas).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) queue();
    else settle();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => document.hidden ? settle() : queue());
  motion.addEventListener('change', () => { settle(); queue(); });
  sizeCanvas();
}
