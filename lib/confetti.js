// Tiny canvas confetti, no dependencies. confetti({ x, y }) bursts from a point (0..1 of the viewport),
// confetti() rains from the top. Skipped when the visitor prefers reduced motion.
const COLORS = ['#c1a1cf', '#dcc4e6', '#f6c66b', '#ff8fb1', '#9fd0ff', '#7be0b4', '#ffffff'];

export function confetti({ x, y, count = 110 } = {}) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 9999 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth, H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const burst = x != null;
  const bits = Array.from({ length: count }, () => {
    const a = burst ? -Math.PI / 2 + (Math.random() - 0.5) * 2.2 : Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    const v = burst ? 7 + Math.random() * 9 : 1 + Math.random() * 3;
    return {
      x: burst ? x * W : Math.random() * W,
      y: burst ? y * H : -20 - Math.random() * H * 0.4,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      w: 6 + Math.random() * 6, h: 3 + Math.random() * 5,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
    };
  });

  let raf = 0, last = performance.now(), age = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 16.67, 3); last = now; age += dt;
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const b of bits) {
      b.vy += 0.25 * dt; b.vx *= 0.99; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
      if (b.y < H + 20) alive++;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      ctx.globalAlpha = age > 200 ? Math.max(0, 1 - (age - 200) / 60) : 1;
      ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
    if (alive && age < 260) raf = requestAnimationFrame(frame);
    else canvas.remove();
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); canvas.remove(); };
}
