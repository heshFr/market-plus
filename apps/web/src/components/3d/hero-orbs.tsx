"use client";

import { useRef, useMemo, useState, Suspense } from "react";
import { Canvas, useFrame, type ThreeElements } from "@react-three/fiber";
import { Float, MeshTransmissionMaterial, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

export interface HeroOrb {
  symbol: string;
  direction: "up" | "down";
  /** 0..1 — controls orb size and emission intensity */
  confidence: number;
}

interface HeroOrbsProps {
  orbs?: HeroOrb[];
  height?: number;
  className?: string;
}

const DEFAULT_ORBS: HeroOrb[] = [
  { symbol: "NIFTY",     direction: "up",   confidence: 0.78 },
  { symbol: "RELIANCE",  direction: "up",   confidence: 0.66 },
  { symbol: "HDFCBANK",  direction: "down", confidence: 0.62 },
  { symbol: "TCS",       direction: "up",   confidence: 0.71 },
  { symbol: "INFY",      direction: "down", confidence: 0.58 },
  { symbol: "ICICIBANK", direction: "up",   confidence: 0.69 },
];

const COLOR_UP = new THREE.Color("#4ea46a");
const COLOR_DOWN = new THREE.Color("#c25450");

function radial(i: number, total: number, radius: number): [number, number, number] {
  const angle = (i / total) * Math.PI * 2;
  const wobble = ((i * 13) % 7) / 10 - 0.35;
  return [
    Math.cos(angle) * radius,
    wobble * 1.4,
    Math.sin(angle) * radius * 0.55,
  ];
}

function ConvictionOrb({
  orb,
  position,
  index,
  hoveredIdx,
  onHover,
}: {
  orb: HeroOrb;
  position: [number, number, number];
  index: number;
  hoveredIdx: number | null;
  onHover: (i: number | null) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const baseScale = 0.55 + orb.confidence * 0.55;
  const color = orb.direction === "up" ? COLOR_UP : COLOR_DOWN;
  const isHovered = hoveredIdx === index;

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.getElapsedTime();
    // Gentle orbit pulse driven by time + per-orb phase offset
    group.current.position.x = position[0] + Math.sin(t * 0.4 + index) * 0.06;
    group.current.position.z = position[2] + Math.cos(t * 0.4 + index * 1.3) * 0.06;

    // Subtle scale breathing
    const breathe = 1 + Math.sin(t * 0.8 + index * 0.7) * 0.04;
    const target = (isHovered ? 1.18 : 1) * breathe;
    group.current.scale.lerp(new THREE.Vector3(target, target, target), 0.08);
  });

  return (
    <group ref={group} position={position} scale={baseScale}>
      <Float
        speed={1.5 + (index % 3) * 0.4}
        rotationIntensity={0.4}
        floatIntensity={0.6}
        floatingRange={[-0.08, 0.08]}
      >
        <mesh
          ref={meshRef}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(index);
          }}
          onPointerOut={() => onHover(null)}
          castShadow
        >
          <sphereGeometry args={[1, 64, 64]} />
          <MeshTransmissionMaterial
            backside
            samples={6}
            resolution={256}
            thickness={0.6}
            roughness={0.18}
            transmission={1}
            ior={1.4}
            chromaticAberration={0.05}
            anisotropy={0.2}
            distortion={0.4}
            distortionScale={0.3}
            temporalDistortion={0.08}
            attenuationDistance={1.5}
            attenuationColor={"#ffffff"}
            color={color}
            background={null as never}
          />
        </mesh>
        {/* Inner glow core */}
        <mesh scale={0.5}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.22} />
        </mesh>
        {/* Symbol label that hovers above the orb */}
        <Html
          position={[0, 1.45, 0]}
          center
          distanceFactor={8}
          style={{ pointerEvents: "none", userSelect: "none" }}
        >
          <div
            className="whitespace-nowrap font-mono-numbers"
            style={{
              fontSize: "11px",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "rgba(242,242,244,0.9)",
              textShadow: "0 1px 8px rgba(0,0,0,0.6)",
              transform: isHovered ? "scale(1.1)" : "scale(1)",
              transition: "transform 200ms cubic-bezier(0.2,0.8,0.2,1)",
            }}
          >
            <span style={{ marginRight: "0.5em", color: orb.direction === "up" ? "#4ea46a" : "#c25450" }}>
              {orb.direction === "up" ? "↑" : "↓"}
            </span>
            {orb.symbol}
            <span style={{ marginLeft: "0.5em", opacity: 0.6 }}>
              {(orb.confidence * 100).toFixed(0)}%
            </span>
          </div>
        </Html>
      </Float>
    </group>
  );
}

function Scene({ orbs }: { orbs: HeroOrb[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const positions = useMemo(
    () => orbs.map((_, i) => radial(i, orbs.length, 2.6)),
    [orbs.length],
  );

  return (
    <>
      <color attach="background" args={["#0b0b0e"]} />
      {/* Six-light setup — replaces drei <Environment> which fetches an HDR
          from a CDN that may be blocked in some networks (the original cause
          of the "Failed to fetch potsdamer_platz_1k.hdr" runtime error). */}
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 5, 5]} intensity={1.4} color={"#fff8e8"} />
      <directionalLight position={[-3, 2, -2]} intensity={0.8} color={"#d8e4ff"} />
      <directionalLight position={[0, -3, 1]} intensity={0.4} color={"#ffd1a8"} />
      <pointLight position={[0, 0, 3]} intensity={1.1} color={"#ffffff"} />
      <pointLight position={[3, 1, -2]} intensity={0.9} color={"#4ea46a"} />
      <pointLight position={[-3, 1, -2]} intensity={0.9} color={"#c25450"} />
      <Suspense fallback={null}>
        {orbs.map((o, i) => (
          <ConvictionOrb
            key={`${o.symbol}-${i}`}
            orb={o}
            position={positions[i] ?? [0, 0, 0]}
            index={i}
            hoveredIdx={hoveredIdx}
            onHover={setHoveredIdx}
          />
        ))}
      </Suspense>
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate
        autoRotateSpeed={0.4}
        maxPolarAngle={Math.PI / 2.1}
        minPolarAngle={Math.PI / 2.8}
      />
    </>
  );
}

export function HeroOrbs({ orbs = DEFAULT_ORBS, height = 360, className }: HeroOrbsProps) {
  const list = orbs.length > 0 ? orbs.slice(0, 8) : DEFAULT_ORBS;
  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl ${className ?? ""}`}
      style={{ height }}
    >
      <Canvas
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0.4, 5.5], fov: 45 }}
        dpr={[1, 2]}
      >
        <Scene orbs={list} />
      </Canvas>
      {/* Vignette overlay — softens edges, focuses attention */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 50%, rgba(11,11,14,0.55) 100%)",
        }}
      />
    </div>
  );
}
