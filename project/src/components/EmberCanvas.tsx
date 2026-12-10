import { useEffect, useRef } from 'react';

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

const EMBER_COLORS = ['#FF5420', '#FF7A3D', '#FB923C', '#DC2626', '#71717A'];

export function EmberCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const createParticle = (startBottom = false): EmberParticle => ({
      x: Math.random() * width,
      y: startBottom ? height + Math.random() * 40 : Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(Math.random() * 0.55 + 0.18),
      size: Math.random() * 2.2 + 0.8,
      alpha: Math.random() * 0.42 + 0.12,
      color: EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)],
      life: 0,
      maxLife: Math.random() * 320 + 220,
    });

    const count = width < 768 ? 24 : 42;
    const particles: EmberParticle[] = Array.from({ length: count }, () =>
      createParticle(false)
    );

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx + Math.sin(p.life * 0.025) * 0.12;
        p.y += p.vy;
        p.life += 1;

        const fade =
          p.life < 40
            ? p.life / 40
            : p.life > p.maxLife - 60
              ? Math.max(0, (p.maxLife - p.life) / 60)
              : 1;

        ctx.save();
        ctx.globalAlpha = p.alpha * fade;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (p.y < -20 || p.life >= p.maxLife) {
          particles[i] = createParticle(true);
        }
      }

      animId = window.requestAnimationFrame(render);
    };

    window.addEventListener('resize', handleResize);
    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-75"
    />
  );
}
