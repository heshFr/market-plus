"use client";

import { useRef, useMemo, useState, Suspense } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

/** Market pin: city anchor + 3-letter code + open/closed state. */
export interface MarketPin {
  name: string;
  code: string;
  lat: number;
  lng: number;
  status: "open-up" | "open-down" | "closed";
}

interface RealisticEarthProps {
  pins?: MarketPin[];
  height?: number;
  /** Spin speed in rad/sec. Default 0.06 — one full rotation every ~104 s. */
  rotationSpeed?: number;
  /** Show cloud layer (slightly slows the GPU on low-end). */
  clouds?: boolean;
  /** Show night-lights layer mixed with day map. */
  nightLights?: boolean;
}

const DEFAULT_PINS: MarketPin[] = [
  { name: "Mumbai",    code: "BOM", lat:  19.1, lng:  72.9,  status: "open-up"   },
  { name: "New York",  code: "NYC", lat:  40.7, lng: -74.0,  status: "closed"    },
  { name: "London",    code: "LDN", lat:  51.5, lng:  -0.1,  status: "closed"    },
  { name: "Tokyo",     code: "TYO", lat:  35.7, lng: 139.7,  status: "open-down" },
  { name: "Shanghai",  code: "SHA", lat:  31.2, lng: 121.5,  status: "open-up"   },
  { name: "Hong Kong", code: "HKG", lat:  22.3, lng: 114.2,  status: "open-up"   },
  { name: "Frankfurt", code: "FRA", lat:  50.1, lng:   8.7,  status: "closed"    },
  { name: "Sydney",    code: "SYD", lat: -33.9, lng: 151.2,  status: "closed"    },
  { name: "Singapore", code: "SGP", lat:   1.3, lng: 103.8,  status: "open-up"   },
  { name: "São Paulo", code: "SAO", lat: -23.5, lng: -46.6,  status: "open-down" },
];

const STATUS_COLOR: Record<MarketPin["status"], string> = {
  "open-up":   "#4ea46a",
  "open-down": "#c25450",
  "closed":    "#8a8a92",
};

const EARTH_RADIUS = 1.4;

function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function MarketMarker({ pin, onClick, selected }: { pin: MarketPin; onClick: (p: MarketPin) => void; selected: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const color = STATUS_COLOR[pin.status];
  const pos = useMemo(() => latLngToVec3(pin.lat, pin.lng, EARTH_RADIUS + 0.005), [pin.lat, pin.lng]);
  const beamEnd = useMemo(() => latLngToVec3(pin.lat, pin.lng, EARTH_RADIUS + 0.18), [pin.lat, pin.lng]);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    const pulse = 1 + Math.sin(t * 1.6 + pin.lat * 0.1) * 0.25;
    groupRef.current.scale.setScalar(selected ? 1.6 * pulse : pulse);
  });

  return (
    <group ref={groupRef} position={pos}>
      {/* Dot on surface */}
      <mesh onClick={(e) => { e.stopPropagation(); onClick(pin); }}>
        <sphereGeometry args={[0.012, 12, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Vertical beam */}
      <mesh position={[(beamEnd.x - pos.x) / 2, (beamEnd.y - pos.y) / 2, (beamEnd.z - pos.z) / 2]}>
        <cylinderGeometry args={[0.0015, 0.0015, 0.18, 6]} />
        <meshBasicMaterial color={color} transparent opacity={pin.status === "closed" ? 0.35 : 0.7} />
      </mesh>
      {/* Halo */}
      <mesh>
        <sphereGeometry args={[0.022, 16, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.18} />
      </mesh>
      {selected ? (
        <Html
          position={[0, 0.08, 0]}
          center
          distanceFactor={6}
          style={{ pointerEvents: "none", userSelect: "none" }}
        >
          <div
            className="whitespace-nowrap rounded-md border border-white/15 bg-black/70 px-2 py-1 font-mono-numbers backdrop-blur"
            style={{ fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(242,242,244,0.95)" }}
          >
            {pin.code} · {pin.name}
          </div>
        </Html>
      ) : null}
    </group>
  );
}

function Earth({
  pins,
  rotationSpeed,
  clouds,
  nightLights,
}: {
  pins: MarketPin[];
  rotationSpeed: number;
  clouds: boolean;
  nightLights: boolean;
}) {
  const earthRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const [selected, setSelected] = useState<string | null>(null);

  // Real NASA Blue Marble textures downloaded into /public/textures/planets/
  const textures = useLoader(THREE.TextureLoader, [
    "/textures/planets/earth_atmos_2048.jpg",
    "/textures/planets/earth_normal_2048.jpg",
    "/textures/planets/earth_specular_2048.jpg",
    "/textures/planets/earth_clouds_1024.png",
    "/textures/planets/earth_lights_2048.png",
  ]);
  const [dayMap, normalMap, specularMap, cloudsMap, nightMap] = textures as [
    THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture,
  ];

  // Mild anisotropy + colour space correction for the colour map
  useMemo(() => {
    dayMap.colorSpace = THREE.SRGBColorSpace;
    nightMap.colorSpace = THREE.SRGBColorSpace;
    cloudsMap.colorSpace = THREE.SRGBColorSpace;
    for (const t of textures) {
      t.anisotropy = 8;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    }
  }, [textures, dayMap, nightMap, cloudsMap]);

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * rotationSpeed;
    if (cloudsRef.current) cloudsRef.current.rotation.y += delta * (rotationSpeed * 1.35);
  });

  return (
    <group ref={groupRef}>
      {/* Earth surface */}
      <mesh ref={earthRef}>
        <sphereGeometry args={[EARTH_RADIUS, 96, 96]} />
        <meshPhongMaterial
          map={dayMap}
          normalMap={normalMap}
          specularMap={specularMap}
          specular={new THREE.Color("#3a5a8c")}
          shininess={18}
          emissiveMap={nightLights ? nightMap : undefined}
          emissive={nightLights ? new THREE.Color("#ffaa33") : new THREE.Color("#000000")}
          emissiveIntensity={nightLights ? 0.4 : 0}
        />
      </mesh>

      {/* Cloud layer */}
      {clouds ? (
        <mesh ref={cloudsRef}>
          <sphereGeometry args={[EARTH_RADIUS * 1.012, 64, 64]} />
          <meshPhongMaterial
            map={cloudsMap}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {/* Atmospheric Fresnel glow */}
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS * 1.06, 64, 64]} />
        <meshBasicMaterial
          color={"#4a9bff"}
          transparent
          opacity={0.08}
          side={THREE.BackSide}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS * 1.12, 64, 64]} />
        <meshBasicMaterial
          color={"#2a6bff"}
          transparent
          opacity={0.04}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Market pins — children of the rotating group so they stick to surface */}
      {pins.map((p) => (
        <MarketMarker
          key={p.code}
          pin={p}
          onClick={(pk) => setSelected((cur) => (cur === pk.code ? null : pk.code))}
          selected={selected === p.code}
        />
      ))}
    </group>
  );
}

function EarthSceneFallback() {
  return (
    <mesh>
      <sphereGeometry args={[1.4, 32, 32]} />
      <meshBasicMaterial color={"#1c1c22"} wireframe />
    </mesh>
  );
}

export function RealisticEarth({
  pins = DEFAULT_PINS,
  height = 480,
  rotationSpeed = 0.06,
  clouds = true,
  nightLights = true,
}: RealisticEarthProps) {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl" style={{ height }}>
      <Canvas
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0.3, 4.2], fov: 42 }}
        dpr={[1, 2]}
      >
        <color attach="background" args={["#040409"]} />
        {/* Sun-like key light from the upper-right (mimics a real Sun direction) */}
        <directionalLight position={[5, 3, 5]} intensity={2.4} color={"#fff5e8"} />
        {/* Soft fill so the night side isn't completely dark even without lights */}
        <ambientLight intensity={0.08} />
        {/* Cool rim light — gives the atmosphere a slight teal kiss */}
        <directionalLight position={[-4, -1, -3]} intensity={0.25} color={"#6bb3ff"} />
        <Suspense fallback={<EarthSceneFallback />}>
          <Earth pins={pins} rotationSpeed={rotationSpeed} clouds={clouds} nightLights={nightLights} />
        </Suspense>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableRotate
          minPolarAngle={Math.PI / 3.5}
          maxPolarAngle={Math.PI - Math.PI / 3.5}
          autoRotate={false}
          rotateSpeed={0.6}
        />
      </Canvas>

      {/* Top-right legend */}
      <div className="pointer-events-none absolute right-4 top-4 flex flex-col items-end gap-1.5 rounded-lg border border-white/8 bg-black/45 px-3 py-2 backdrop-blur">
        <span className="text-[9px] uppercase tracking-[0.2em] text-white/55">10 exchanges</span>
        <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.18em]">
          <span className="flex items-center gap-1.5">
            <span className="block h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR["open-up"] }} />
            <span style={{ color: STATUS_COLOR["open-up"] }}>open · up</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="block h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR["open-down"] }} />
            <span style={{ color: STATUS_COLOR["open-down"] }}>open · down</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="block h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR.closed }} />
            <span style={{ color: STATUS_COLOR.closed }}>closed</span>
          </span>
        </div>
      </div>

      {/* Vignette so the orb pops against the page */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(4,4,9,0.7) 100%)",
        }}
      />
    </div>
  );
}
