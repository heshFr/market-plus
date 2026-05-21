"use client";

import { useEffect, useState } from "react";

/**
 * Aceternity-inspired meteor shower — diagonal trails of light streaking
 * across a section. Pure CSS keyframes (one animation per meteor).
 *
 * Random positions are generated on the client AFTER mount to avoid
 * SSR/CSR hydration mismatches.
 */
interface MeteorShowerProps {
  count?: number;
  className?: string;
}

interface MeteorConfig {
  id: number;
  top: number;
  left: number;
  delay: number;
  duration: number;
  tilt: number;
}

export function MeteorShower({ count = 20, className = "" }: MeteorShowerProps) {
  const [meteors, setMeteors] = useState<MeteorConfig[]>([]);

  useEffect(() => {
    setMeteors(
      Array.from({ length: count }, (_, i) => ({
        id: i,
        top: Math.random() * 100,
        left: Math.random() * 100,
        delay: Math.random() * 4,
        duration: 4 + Math.random() * 4,
        tilt: -45 + (Math.random() - 0.5) * 15,
      })),
    );
  }, [count]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {meteors.map((m) => (
        <span
          key={m.id}
          className="absolute block"
          style={{
            top: `${m.top}%`,
            left: `${m.left}%`,
            transform: `rotate(${m.tilt}deg)`,
            animation: `meteor-streak ${m.duration}s linear ${m.delay}s infinite`,
          }}
        >
          <span
            className="block h-px"
            style={{
              width: "120px",
              background:
                "linear-gradient(90deg, transparent 0%, rgba(232,228,216,0.85) 30%, rgba(232,228,216,1) 50%, rgba(232,228,216,0.85) 70%, transparent 100%)",
              filter: "drop-shadow(0 0 6px rgba(232,228,216,0.8))",
            }}
          />
        </span>
      ))}
      <style jsx>{`
        @keyframes meteor-streak {
          0% {
            transform: rotate(var(--tilt, -45deg)) translateX(0);
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            transform: rotate(var(--tilt, -45deg)) translateX(900px);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
