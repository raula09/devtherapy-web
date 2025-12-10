import { cn } from '@/lib/utils';
import { useEffect, useRef } from 'react';

type MatrixBackgroundProps = {
  fullScreen?: boolean;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  life: number;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const MatrixBackground = ({ fullScreen = false }: MatrixBackgroundProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = window.devicePixelRatio || 1;

    // code-rain state stored in refs to avoid reallocation each frame
    const baseFontSize = 14;
    const columns = { current: Math.ceil(window.innerWidth / baseFontSize) } as { current: number };
    const drops = { current: Array(columns.current).fill(0).map(() => Math.random() * window.innerHeight) } as { current: number[] };

    const resize = () => {
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // recalc columns on resize
      const effectiveFont = Math.max(12, Math.round(baseFontSize * (dpr > 1.5 ? 1.2 : 1)));
      columns.current = Math.ceil(window.innerWidth / effectiveFont);
      drops.current = Array(columns.current).fill(0).map(() => Math.random() * window.innerHeight);
    };
    window.addEventListener('resize', resize);
    resize();

    // performance heuristics
    const cores = navigator.hardwareConcurrency || 4;
    const isLowEnd = cores < 3 || window.innerWidth < 900;
    const fpsCap = isLowEnd ? 20 : 30; // cap FPS to reduce CPU
    const interval = 1000 / fpsCap;

    // quick exit flag for visibility
    let visible = true;
    const onVisibility = () => {
      visible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    // throttled draw loop using RAF + time check
    let last = performance.now();
    let rafId = 0;

    ctx.textAlign = 'center';

    const drawFrame = (t: number) => {
      if (!visible) {
        // if not visible, skip heavy drawing and just schedule a check later
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      // translucent background to create trailing effect (lighter on low-end)
      ctx.fillStyle = isLowEnd ? 'rgba(5,6,12,0.55)' : 'rgba(5,6,12,0.4)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const effectiveFont = isLowEnd ? Math.max(14, Math.round(baseFontSize * 1.25)) : baseFontSize;
      ctx.font = `${effectiveFont}px monospace`;

      // draw only a couple of chars per column to reduce work
      const charsPerColumn = isLowEnd ? 1 : 2;

      for (let i = 0; i < columns.current; i++) {
        const x = i * effectiveFont + effectiveFont / 2;
        const y = drops.current[i];

        for (let k = 0; k < charsPerColumn; k++) {
          const char = String.fromCharCode(33 + Math.floor(Math.random() * 94));
          const yy = y - k * (effectiveFont + 1);
          const alpha = 1 - k * 0.45;
          ctx.fillStyle = `rgba(60,230,176,${alpha})`;
          ctx.fillText(char, x, yy);
        }

        drops.current[i] += effectiveFont * (0.5 + Math.random() * (isLowEnd ? 0.6 : 0.9));
        if (drops.current[i] > window.innerHeight + 20) drops.current[i] = Math.random() * -100;
      }

      // soft vignette
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const loop = (t: number) => {
      const elapsed = t - last;
      if (elapsed >= interval) {
        try {
          drawFrame(t);
        } catch (e) {
          // swallow errors to avoid crashing animation loop
          // but stop the loop to avoid noisy CPU usage
          console.error('MatrixBackground draw error:', e);
          return;
        }
        last = t - (elapsed % interval);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className={cn('inset-0 w-full h-full', fullScreen ? 'fixed' : 'absolute')} style={{ pointerEvents: 'none', zIndex: -1, opacity: 1 }} />;
};

export default MatrixBackground;
