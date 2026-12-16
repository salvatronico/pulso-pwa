"use client";

import { useEffect, useRef } from "react";
import type { ThemeMode } from "@/lib/types";

interface CosmicTideCanvasProps {
  active: boolean;
  muted: boolean;
  theme?: ThemeMode;
}

interface StarParticle {
  baseX: number;
  baseY: number;
  radius: number;
  phase: number;
  speed: number;
  alpha: number;
}

export function CosmicTideCanvas({
  active,
  muted,
  theme = "dark",
}: CosmicTideCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;

    const rgb = theme === "light" ? "24, 24, 28" : "236, 236, 240";

    const particles: StarParticle[] = Array.from({ length: 78 }, () => ({
      baseX: Math.random(),
      baseY: 0.14 + Math.random() * 0.72,
      radius: 0.75 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.22 + Math.random() * 0.4,
      alpha: 0.12 + Math.random() * 0.28,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    let t = 0;
    const render = () => {
      const rate = active && !muted ? 0.0075 : 0.0035;
      t += rate;

      ctx.clearRect(0, 0, width, height);

      // Tranquil monochrome magnetic wave bands
      for (let band = 0; band < 3; band++) {
        const yCenter = height * (0.44 + band * 0.11);
        const amp = (active && !muted ? 20 : 10) + band * 4;
        const grad = ctx.createLinearGradient(0, yCenter - 70, width, yCenter + 70);
        grad.addColorStop(0, `rgba(${rgb}, 0.0)`);
        grad.addColorStop(
          0.5,
          `rgba(${rgb}, ${active && !muted ? 0.055 : 0.03})`
        );
        grad.addColorStop(1, `rgba(${rgb}, 0.0)`);

        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 16) {
          const wave =
            Math.sin(
              (x / Math.max(width, 1)) * 3.1 + t * (1 + band * 0.22) + band
            ) *
              amp +
            Math.cos((x / Math.max(width, 1)) * 1.6 - t * 0.55) * (amp * 0.42);
          ctx.lineTo(x, yCenter + wave);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Distant subtle silver/slate points
      for (const p of particles) {
        const x =
          ((p.baseX + Math.sin(t * p.speed + p.phase) * 0.03 + t * 0.01) % 1) *
          width;
        const pull =
          Math.sin((x / Math.max(width, 1)) * 3.8 + t + p.phase) *
          (active && !muted ? 12 : 6);
        const y = p.baseY * height + pull;
        const twinkle = 0.5 + 0.5 * Math.sin(t * 1.9 + p.phase);
        const opacity = p.alpha * twinkle;

        ctx.beginPath();
        ctx.arc(x, y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${opacity.toFixed(3)})`;
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [active, muted, theme]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
