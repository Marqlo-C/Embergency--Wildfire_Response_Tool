import { useEffect, useRef } from 'react';

/**
 * Ambient wildfire embers behind the UI.
 *
 * Each ember is a pre-rendered glow sprite drawn with additive blending, in three
 * depth layers for parallax. Embers rise on heat, wander on turbulence and a slowly
 * shifting wind, and cool as they climb: white-hot, then orange, red, and finally ash.
 * A few fast sparks streak through with motion trails. Pointer movement nudges nearby
 * embers aside. Paused in hidden tabs; static and sparse under prefers-reduced-motion.
 */

type Layer = 0 | 1 | 2; // far, mid, near

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  layer: Layer;
  heat: number; // 1 = white-hot, 0 = ash
  cooling: number; // heat lost per frame
  phase: number; // turbulence offset
  flicker: number;
  spark: boolean;
  life: number;
  maxLife: number;
}

// Temperature ramp, hottest first: core color and glow color per stage.
const STAGES: [string, string][] = [
  ['#fff4d6', '#ffb347'], // white-hot
  ['#ffd27a', '#ff7a3d'], // yellow
  ['#ff9a4d', '#ff5420'], // orange (brand)
  ['#ff6a3d', '#dc2626'], // red
  ['#c2410c', '#7f1d1d'], // dull red
  ['#8a8f98', '#3f3f46'], // ash
];

const LAYERS = [
  { share: 0.5, size: [0.8, 1.4], speed: 0.35, alpha: 0.45, parallax: 0.4 },
  { share: 0.35, size: [1.2, 2.0], speed: 0.6, alpha: 0.7, parallax: 0.7 },
  { share: 0.15, size: [1.8, 2.8], speed: 0.9, alpha: 0.9, parallax: 1.0 },
] as const;

const SPRITE = 64; // sprite canvas size in CSS px (rendered at device pixel ratio)

function makeSprites(dpr: number): HTMLCanvasElement[] {
  return STAGES.map(([core, glow]) => {
    const c = document.createElement('canvas');
    c.width = c.height = SPRITE * dpr;
    const g = c.getContext('2d')!;
    const r = (SPRITE / 2) * dpr;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, core);
    grad.addColorStop(0.12, core);
    grad.addColorStop(0.28, glow + 'cc');
    grad.addColorStop(0.55, glow + '33');
    grad.addColorStop(1, glow + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  });
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function EmberCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    let sprites = makeSprites(dpr);
    const embers: Ember[] = [];
    let animId = 0;
    let t = 0;
    const pointer = { x: -1e4, y: -1e4, active: false };

    const spawn = (fromBottom: boolean): Ember => {
      const roll = Math.random();
      const layer: Layer = roll < LAYERS[0].share ? 0 : roll < LAYERS[0].share + LAYERS[1].share ? 1 : 2;
      const L = LAYERS[layer];
      const spark = layer === 2 && Math.random() < 0.08;
      const maxLife = spark ? rand(70, 120) : rand(380, 720);
      return {
        x: rand(-0.05, 1.05) * width,
        y: fromBottom ? height + rand(8, 60) : rand(0.15, 1) * height,
        vx: rand(-0.15, 0.15),
        vy: -(spark ? rand(2.2, 3.4) : rand(0.25, 0.6) * L.speed + 0.12),
        size: rand(L.size[0], L.size[1]) * (spark ? 0.7 : 1),
        layer,
        heat: fromBottom ? rand(0.75, 1) : rand(0.25, 1),
        cooling: spark ? 1 / maxLife : rand(0.45, 0.8) / maxLife,
        phase: rand(0, Math.PI * 2),
        flicker: rand(0, Math.PI * 2),
        spark,
        life: fromBottom ? 0 : rand(0, maxLife * 0.6),
        maxLife,
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sprites = makeSprites(dpr);
      // About one ember per 22,000 px², capped for slow devices.
      const target = Math.min(reduceMotion ? 18 : 90, Math.round((width * height) / 16000));
      while (embers.length < target) embers.push(spawn(false));
      embers.length = target;
    };

    const draw = (e: Ember, alpha: number) => {
      const stage = Math.min(STAGES.length - 1, Math.floor((1 - e.heat) * STAGES.length));
      const glowSize = e.size * (e.spark ? 8 : 11) * (0.6 + e.heat * 0.6);
      ctx.globalAlpha = alpha;
      if (e.spark) {
        // Motion streak: a soft line trailing the spark.
        ctx.strokeStyle = STAGES[stage][1];
        ctx.lineWidth = e.size * 0.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x - e.vx * 6, e.y - e.vy * 6);
        ctx.stroke();
      }
      ctx.drawImage(sprites[stage], e.x - glowSize / 2, e.y - glowSize / 2, glowSize, glowSize);
    };

    const frame = () => {
      t += 1;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      const wind = Math.sin(t * 0.0021) * 0.35 + Math.sin(t * 0.0007 + 1.3) * 0.25;

      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const L = LAYERS[e.layer];
        e.life += 1;
        e.heat = Math.max(0, e.heat - e.cooling);

        // Turbulence: layered sines per ember, stronger as it cools and slows.
        const turb =
          Math.sin(e.life * 0.021 + e.phase) * 0.22 + Math.sin(e.life * 0.053 + e.phase * 2.1) * 0.09;
        let ax = (wind * 0.012 + turb * 0.02) * L.parallax;
        const ay = -0.0025 * e.heat; // buoyancy fades as it cools

        // Gentle push away from the pointer (near layers react more).
        if (pointer.active) {
          const dx = e.x - pointer.x;
          const dy = e.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 140 * 140) {
            const f = (1 - Math.sqrt(d2) / 140) * 0.06 * L.parallax;
            ax += (dx / (Math.sqrt(d2) + 1)) * f;
            e.vy += (dy / (Math.sqrt(d2) + 1)) * f * 0.5;
          }
        }

        e.vx = (e.vx + ax) * 0.985;
        e.vy = (e.vy + ay) * (e.spark ? 0.992 : 0.997);
        e.x += e.vx + wind * 0.15 * L.parallax;
        e.y += e.vy;

        const fadeIn = Math.min(1, e.life / 45);
        const fadeOut = Math.min(1, (e.maxLife - e.life) / 90);
        const flicker = 0.78 + 0.22 * Math.sin(e.life * 0.18 + e.flicker) * Math.sin(e.life * 0.07);
        const alpha = L.alpha * fadeIn * Math.max(0, fadeOut) * (0.35 + 0.65 * e.heat) * flicker;
        if (alpha > 0.01) draw(e, alpha);

        if (e.life >= e.maxLife || e.y < -40 || e.x < -80 || e.x > width + 80) embers[i] = spawn(true);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(frame);
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      embers.forEach((e) => draw(e, LAYERS[e.layer].alpha * 0.6));
      ctx.globalCompositeOperation = 'source-over';
    };

    const onPointer = (ev: PointerEvent) => {
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      pointer.active = ev.pointerType === 'mouse';
    };
    const onLeave = () => (pointer.active = false);
    const onVisibility = () => {
      cancelAnimationFrame(animId);
      if (!document.hidden && !reduceMotion) animId = requestAnimationFrame(frame);
    };
    const onResize = () => {
      resize();
      if (reduceMotion) drawStatic();
    };

    resize();
    window.addEventListener('resize', onResize);
    if (reduceMotion) {
      drawStatic();
    } else {
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('pointerleave', onLeave);
      document.addEventListener('visibilitychange', onVisibility);
      animId = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-90"
    />
  );
}
