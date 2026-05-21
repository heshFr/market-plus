"use client";
import { useRef, useState, useMemo } from "react";
import { Canvas, useFrame, type ThreeElements } from "@react-three/fiber";
import { Stars, Html } from "@react-three/drei";
import * as THREE from "three";

interface Market {
  name: string;
  lat: number;
  lng: number;
  status: "open-up" | "open-down" | "closed";
}

const MARKETS: Market[] = [
  { name: "NYSE",       lat: 40.7,  lng: -74.0,  status: "open-up" },
  { name: "NASDAQ",     lat: 40.7,  lng: -74.0,  status: "open-up" },
  { name: "London",     lat: 51.5,  lng: -0.1,   status: "closed" },
  { name: "Tokyo",      lat: 35.7,  lng: 139.7,  status: "open-down" },
  { name: "Hong Kong",  lat: 22.3,  lng: 114.2,  status: "open-up" },
  { name: "Shanghai",   lat: 31.2,  lng: 121.5,  status: "closed" },
  { name: "Frankfurt",  lat: 50.1,  lng: 8.7,    status: "open-down" },
  { name: "Mumbai",     lat: 19.1,  lng: 72.9,   status: "open-up" },
  { name: "Sydney",     lat: -33.9, lng: 151.2,  status: "closed" },
  { name: "Toronto",    lat: 43.7,  lng: -79.4,  status: "open-down" },
];

const STATUS_COLOR: Record<Market["status"], string> = {
  "open-up":   "#4ea46a",
  "open-down": "#c25450",
  "closed":    "#6e6e78",
};

const GLOBE_RADIUS = 1.5;

function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi   = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
     radius * Math.cos(phi),
     radius * Math.sin(phi) * Math.sin(theta),
  );
}

interface MarketDotProps {
  market: Market;
  onClick: (m: Market) => void;
  isSelected: boolean;
}

function MarketDot({ market, onClick, isSelected }: MarketDotProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const color   = STATUS_COLOR[market.status];
  const pos     = useMemo(
    () => latLngToVec3(market.lat, market.lng, GLOBE_RADIUS + 0.005),
    [market.lat, market.lng],
  );

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const scale = isSelected ? 1.6 : 1;
    meshRef.current.scale.lerp(new THREE.Vector3(scale, scale, scale), delta * 6);
  });

  return (
    <mesh
      ref={meshRef}
      position={pos}
      onClick={(e) => {
        e.stopPropagation();
        onClick(market);
      }}
    >
      <sphereGeometry args={[0.025, 12, 12]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={isSelected ? 3 : 1.4}
        roughness={0.1}
        metalness={0.2}
      />
      {isSelected && (
        <Html
          center
          distanceFactor={6}
          style={{ pointerEvents: "none" }}
          zIndexRange={[100, 0]}
        >
          <div
            style={{
              background: "#12121a",
              border: "1px solid #1e1e2e",
              borderRadius: 8,
              padding: "6px 10px",
              whiteSpace: "nowrap",
              color: "#f0f0f5",
              fontSize: 12,
              fontFamily: "Inter, system-ui, sans-serif",
              boxShadow: `0 0 12px ${color}55`,
              transform: "translateY(-28px)",
            }}
          >
            <div style={{ fontWeight: 600 }}>{market.name}</div>
            <div
              style={{
                color,
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                marginTop: 2,
              }}
            >
              {market.status === "closed"
                ? "Closed"
                : market.status === "open-up"
                  ? "Open  +"
                  : "Open  -"}
            </div>
          </div>
        </Html>
      )}
    </mesh>
  );
}

function GlobeGroup({
  selectedMarket,
  onSelect,
}: {
  selectedMarket: Market | null;
  onSelect: (m: Market | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.08;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Solid dark sphere base */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 64, 64]} />
        <meshStandardMaterial
          color="#141418"
          roughness={0.95}
          metalness={0.08}
        />
      </mesh>

      {/* Wireframe grid overlay */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS + 0.001, 32, 16]} />
        <meshBasicMaterial
          color="#3a3a44"
          wireframe
          transparent
          opacity={0.4}
        />
      </mesh>

      {/* Subtle atmosphere glow ring */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS + 0.04, 32, 32]} />
        <meshBasicMaterial
          color="#c9a86a"
          transparent
          opacity={0.06}
          side={THREE.BackSide}
        />
      </mesh>

      {MARKETS.map((m) => (
        <MarketDot
          key={`${m.name}-${m.lat}-${m.lng}`}
          market={m}
          isSelected={selectedMarket?.name === m.name}
          onClick={(clicked) =>
            onSelect(selectedMarket?.name === clicked.name ? null : clicked)
          }
        />
      ))}
    </group>
  );
}

interface GlobeVisualizationProps {
  className?: string;
  height?: number | string;
}

export function GlobeVisualization({
  className,
  height = 480,
}: GlobeVisualizationProps) {
  const [selected, setSelected] = useState<Market | null>(null);

  return (
    <div
      className={className}
      style={{
        width: "100%",
        height,
        background: "#0b0b0e",
        borderRadius: 12,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <Canvas
        camera={{ position: [0, 0, 4], fov: 45 }}
        gl={{ antialias: true, alpha: false }}
        style={{ width: "100%", height: "100%" }}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={["#0b0b0e"]} />
        <Stars radius={80} depth={40} count={3000} factor={2.5} fade speed={0.4} />

        <ambientLight intensity={0.3} />
        <directionalLight position={[4, 3, 2]} intensity={1.1} color="#f2f2f4" />
        <directionalLight position={[-3, -2, -2]} intensity={0.15} color="#c9a86a" />

        <GlobeGroup selectedMarket={selected} onSelect={setSelected} />
      </Canvas>

      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: 12,
          display: "flex",
          gap: 14,
          alignItems: "center",
          pointerEvents: "none",
        }}
      >
        {(["open-up", "open-down", "closed"] as const).map((s) => (
          <span
            key={s}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11,
              color: "#a6a6b0",
              fontFamily: "Inter Tight, Inter, system-ui, sans-serif",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: STATUS_COLOR[s],
                display: "inline-block",
                boxShadow: `0 0 5px ${STATUS_COLOR[s]}`,
              }}
            />
            {s === "open-up" ? "Open / Up" : s === "open-down" ? "Open / Down" : "Closed"}
          </span>
        ))}
      </div>
    </div>
  );
}
