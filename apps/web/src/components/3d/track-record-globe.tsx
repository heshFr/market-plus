"use client";

import { useRef, useMemo, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

interface Outcome {
  id: string;
  hit: boolean | null; // true = hit, false = miss, null = pending/halted
  confidence: number | null;
}

interface TrackRecordGlobeProps {
  outcomes: Outcome[];
  height?: number;
  hitRate?: number;
}

const GLOBE_RADIUS = 1.6;
const COLOR_HIT = "#4ea46a";
const COLOR_MISS = "#c25450";
const COLOR_PENDING = "#c9a86a";

/** Fibonacci-sphere distribution — evenly spaced points across a sphere */
function fibonacciSphere(samples: number, radius: number): Array<[number, number, number]> {
  const points: Array<[number, number, number]> = [];
  const phi = Math.PI * (Math.sqrt(5) - 1);
  for (let i = 0; i < samples; i++) {
    const y = 1 - (i / Math.max(1, samples - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = phi * i;
    points.push([
      Math.cos(theta) * r * radius,
      y * radius,
      Math.sin(theta) * r * radius,
    ]);
  }
  return points;
}

function OutcomeDot({
  position,
  color,
  size,
  phase,
}: {
  position: [number, number, number];
  color: string;
  size: number;
  phase: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    const pulse = 1 + Math.sin(t * 1.3 + phase) * 0.18;
    meshRef.current.scale.setScalar(size * pulse);
  });
  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[1, 12, 12]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} />
    </mesh>
  );
}

/** Demo outcomes used when the live feed is empty (DB paused, fresh install). */
function makeDemoOutcomes(count: number): Outcome[] {
  const rng = (seed: number) => () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const r = rng(42);
  return Array.from({ length: count }, (_, i) => {
    const v = r();
    return {
      id: `demo-${i}`,
      hit: v < 0.62 ? true : v < 0.92 ? false : null,
      confidence: 0.45 + r() * 0.5,
    };
  });
}

function Globe({ outcomes }: { outcomes: Outcome[] }) {
  const globeRef = useRef<THREE.Group>(null);
  const data = outcomes.length > 0 ? outcomes : makeDemoOutcomes(110);
  const samples = Math.max(40, Math.min(200, data.length));
  const points = useMemo(() => fibonacciSphere(samples, GLOBE_RADIUS + 0.04), [samples]);

  useFrame((_, delta) => {
    if (globeRef.current) {
      globeRef.current.rotation.y += delta * 0.08;
    }
  });

  return (
    <group ref={globeRef}>
      {/* Wireframe globe */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 48]} />
        <meshBasicMaterial
          color={"#26262d"}
          wireframe
          transparent
          opacity={0.55}
        />
      </mesh>
      {/* Inner solid for depth */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 0.96, 32, 32]} />
        <meshBasicMaterial color={"#0b0b0e"} />
      </mesh>
      {/* Atmospheric outer halo */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 1.06, 32, 32]} />
        <meshBasicMaterial
          color={"#4ea46a"}
          transparent
          opacity={0.06}
          side={THREE.BackSide}
        />
      </mesh>
      {/* Outcome dots — colored by hit/miss/pending */}
      {points.map((p, i) => {
        const o = data[i % data.length];
        const color =
          !o ? COLOR_PENDING : o.hit === true ? COLOR_HIT : o.hit === false ? COLOR_MISS : COLOR_PENDING;
        const conf = o?.confidence ?? 0.5;
        const size = 0.025 + conf * 0.025;
        return (
          <OutcomeDot
            key={`${i}-${o?.id ?? "empty"}`}
            position={p}
            color={color}
            size={size}
            phase={i * 0.7}
          />
        );
      })}
    </group>
  );
}

export function TrackRecordGlobe({ outcomes, height = 380, hitRate }: TrackRecordGlobeProps) {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl" style={{ height }}>
      <Canvas
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0, 4.2], fov: 45 }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.7} />
        <pointLight position={[3, 3, 3]} intensity={0.6} />
        <Suspense fallback={null}>
          <Globe outcomes={outcomes} />
        </Suspense>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate
          autoRotateSpeed={0.3}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI * 2 / 3}
        />
      </Canvas>

      {/* Centre overlay — hit rate */}
      {hitRate != null ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-[9px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
            Live hit rate
          </p>
          <p
            className="mt-1 font-mono-numbers text-5xl leading-none"
            style={{ color: hitRate >= 0.6 ? "var(--color-up)" : "var(--color-text-primary)" }}
          >
            {(hitRate * 100).toFixed(1)}
            <span className="text-base text-[var(--color-text-tertiary)]">%</span>
          </p>
        </div>
      ) : null}

      {/* Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(11,11,14,0.6) 100%)",
        }}
      />
    </div>
  );
}
