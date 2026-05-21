"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Particles } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import { tsParticles, type Engine } from "@tsparticles/engine";

/**
 * Aceternity-inspired sparkle field — tiny floating particles for masthead
 * backgrounds. Uses tsparticles slim engine (~25KB gzipped).
 */
interface SparklesProps {
  id?: string;
  className?: string;
  minSize?: number;
  maxSize?: number;
  density?: number;
  speed?: number;
  color?: string;
  background?: string;
}

let enginePromise: Promise<void> | null = null;

export function Sparkles({
  id,
  className = "",
  minSize = 0.4,
  maxSize = 1.4,
  density = 1200,
  speed = 1.2,
  color = "#e8e4d8",
  background = "transparent",
}: SparklesProps) {
  const generatedId = useId();
  const containerId = id ?? `sparkles-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enginePromise) {
      enginePromise = loadSlim(tsParticles as unknown as Engine).then(() => undefined);
    }
    enginePromise.then(() => setReady(true));
  }, []);

  const options = useMemo(
    () => ({
      background: { color: { value: background } },
      fullScreen: { enable: false, zIndex: 0 },
      fpsLimit: 60,
      detectRetina: true,
      particles: {
        color: { value: color },
        move: {
          enable: true,
          direction: "none" as const,
          random: true,
          straight: false,
          speed: { min: 0.2, max: speed },
          outModes: { default: "out" as const },
        },
        number: {
          value: density,
          density: { enable: true, width: 400, height: 400 },
        },
        opacity: {
          value: { min: 0.1, max: 1 },
          animation: { enable: true, speed: speed * 1.4, sync: false, startValue: "random" as const },
        },
        shape: { type: "circle" },
        size: { value: { min: minSize, max: maxSize } },
      },
    }),
    [background, color, density, maxSize, minSize, speed],
  );

  if (!ready) return null;

  return (
    <Particles
      id={containerId}
      className={`absolute inset-0 ${className}`}
      options={options}
    />
  );
}
