"use client";

import { useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import type { GlobeMethods } from "react-globe.gl";

// react-globe.gl is heavy & uses three.js — load only on client
const Globe = dynamic(() => import("react-globe.gl").then((m) => m.default), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" />,
});

export interface ArcEvent {
  id: string;
  /** Origin city — where the event happened. */
  origin: { lat: number; lng: number; label: string };
  /** Markets affected by the event — destination dots. */
  affected: Array<{ symbol: string; lat: number; lng: number; direction: "up" | "down" }>;
}

interface EventArcsGlobeProps {
  events?: ArcEvent[];
  height?: number;
}

// City coordinate look-up used by trending events when the raw data only has
// symbols (we map symbol → exchange city for the arc terminus).
export const CITY_COORDS: Record<string, { lat: number; lng: number; label: string }> = {
  IN:        { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  US:        { lat:  40.71, lng: -74.01, label: "New York"  },
  UK:        { lat:  51.51, lng:  -0.13, label: "London"    },
  JP:        { lat:  35.68, lng: 139.69, label: "Tokyo"     },
  HK:        { lat:  22.32, lng: 114.17, label: "Hong Kong" },
  SG:        { lat:   1.35, lng: 103.82, label: "Singapore" },
  DE:        { lat:  50.11, lng:   8.68, label: "Frankfurt" },
  AU:        { lat: -33.87, lng: 151.21, label: "Sydney"    },
  BR:        { lat: -23.55, lng: -46.63, label: "São Paulo" },
  CN:        { lat:  31.23, lng: 121.47, label: "Shanghai"  },
  // Indian large-caps → Mumbai
  NIFTY:     { lat:  19.07, lng:  72.87, label: "NSE"       },
  RELIANCE:  { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  HDFCBANK:  { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  TCS:       { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  INFY:      { lat:  12.97, lng:  77.59, label: "Bangalore" },
  ADANIENT:  { lat:  23.03, lng:  72.58, label: "Ahmedabad" },
  ONGC:      { lat:  28.61, lng:  77.21, label: "Delhi"     },
  BPCL:      { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  IOC:       { lat:  28.61, lng:  77.21, label: "Delhi"     },
  DMART:     { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  BANKNIFTY: { lat:  19.07, lng:  72.87, label: "NSE"       },
  WIPRO:     { lat:  12.97, lng:  77.59, label: "Bangalore" },
  HDFCAMC:   { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  NIPPONLIF: { lat:  19.07, lng:  72.87, label: "Mumbai"    },
  // Macros — anchor to relevant centres
  BRENT:     { lat:  24.47, lng:  54.37, label: "Abu Dhabi" },
  XAU:       { lat:  51.51, lng:  -0.13, label: "LBMA"      },
  INRUSD:    { lat:  19.07, lng:  72.87, label: "RBI"       },
  INDIAVIX:  { lat:  19.07, lng:  72.87, label: "NSE"       },
};

const DEFAULT_EVENTS: ArcEvent[] = [
  {
    id: "demo-arc-1",
    origin: { lat: 19.07, lng: 72.87, label: "Mumbai (RBI)" },
    affected: [
      { symbol: "NIFTY50",   lat: 19.07, lng: 72.87, direction: "up"   },
      { symbol: "BANKNIFTY", lat: 19.07, lng: 72.87, direction: "up"   },
      { symbol: "INRUSD",    lat: 40.71, lng: -74.01, direction: "down" },
    ],
  },
  {
    id: "demo-arc-2",
    origin: { lat: 24.47, lng: 54.37, label: "OPEC HQ" },
    affected: [
      { symbol: "BRENT",   lat: 24.47, lng:  54.37, direction: "up"   },
      { symbol: "ONGC",    lat: 28.61, lng:  77.21, direction: "up"   },
      { symbol: "RELIANCE", lat: 19.07, lng: 72.87, direction: "down" },
      { symbol: "BPCL",    lat: 28.61, lng:  77.21, direction: "down" },
    ],
  },
  {
    id: "demo-arc-3",
    origin: { lat: 38.89, lng: -77.04, label: "Federal Reserve" },
    affected: [
      { symbol: "NIFTY50", lat: 19.07, lng: 72.87, direction: "up"   },
      { symbol: "INRUSD",  lat: 19.07, lng: 72.87, direction: "down" },
      { symbol: "XAU",     lat: 51.51, lng: -0.13, direction: "up"   },
    ],
  },
];

export function EventArcsGlobe({ events = DEFAULT_EVENTS, height = 540 }: EventArcsGlobeProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  // Flatten event → arcs (one arc per affected stock)
  const arcs = useMemo(() => {
    return events.flatMap((e) =>
      e.affected.map((a, j) => ({
        id: `${e.id}-${j}`,
        startLat: e.origin.lat,
        startLng: e.origin.lng,
        endLat: a.lat,
        endLng: a.lng,
        color:
          a.direction === "up"
            ? ["rgba(78,164,106,0.6)", "rgba(78,164,106,0.95)"]
            : ["rgba(194,84,80,0.6)", "rgba(194,84,80,0.95)"],
        stroke: 0.5,
        label: `${a.symbol} · ${a.direction === "up" ? "↑" : "↓"}`,
      })),
    );
  }, [events]);

  // Rings — pulsing rings at every affected location (and the origin itself)
  const rings = useMemo(() => {
    const out = events.flatMap((e) => [
      {
        lat: e.origin.lat,
        lng: e.origin.lng,
        color: "rgba(232,228,216,0.6)",
        maxR: 4,
        propagationSpeed: 2,
        repeatPeriod: 1200,
      },
      ...e.affected.map((a) => ({
        lat: a.lat,
        lng: a.lng,
        color: a.direction === "up" ? "rgba(78,164,106,0.7)" : "rgba(194,84,80,0.7)",
        maxR: 2.5,
        propagationSpeed: 1.5,
        repeatPeriod: 1600,
      })),
    ]);
    return out;
  }, [events]);

  // Hover tooltips for origins + affected markets. react-globe.gl reads these
  // via `pointLabel` / `arcLabel` and renders them as floating HTML when the
  // user hovers a feature on the globe.
  const tipHtml = (accentColor: string, lines: string[]) =>
    `<div style="font-family:'Inter Tight','Inter',system-ui,sans-serif;font-size:11px;line-height:1.5;color:#f2f2f4;background:rgba(11,11,14,0.92);padding:10px 14px;border:1px solid ${accentColor};border-radius:10px;box-shadow:0 12px 32px -8px rgba(0,0,0,0.6),0 0 24px -4px ${accentColor};backdrop-filter:blur(12px);max-width:260px;">${lines.join("")}</div>`;

  const points = useMemo(() => {
    return events.flatMap((e) => [
      {
        lat: e.origin.lat,
        lng: e.origin.lng,
        size: 0.7,
        color: "#e8e4d8",
        label: tipHtml("rgba(232,228,216,0.6)", [
          `<div style="font-family:'JetBrains Mono',monospace;font-size:9px;letter-spacing:0.22em;text-transform:uppercase;color:#a6a6b0;margin-bottom:4px">⚡ Event origin</div>`,
          `<div style="font-size:14px;color:#f2f2f4;font-weight:500">${e.origin.label}</div>`,
          `<div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#6e6e78;margin-top:6px">→ ${e.affected.length} affected markets</div>`,
        ]),
      },
      ...e.affected.map((a) => {
        const acc = a.direction === "up" ? "rgba(78,164,106,0.6)" : "rgba(194,84,80,0.6)";
        const txt = a.direction === "up" ? "#4ea46a" : "#c25450";
        return {
          lat: a.lat,
          lng: a.lng,
          size: 0.5,
          color: a.direction === "up" ? "#4ea46a" : "#c25450",
          label: tipHtml(acc, [
            `<div style="font-family:'JetBrains Mono',monospace;font-size:9px;letter-spacing:0.22em;text-transform:uppercase;color:${txt};margin-bottom:4px">${a.direction === "up" ? "↑ Long" : "↓ Short"} call</div>`,
            `<div style="font-family:'JetBrains Mono',monospace;font-size:16px;color:#f2f2f4;font-weight:600">${a.symbol}</div>`,
            `<div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#6e6e78;margin-top:6px">via ${e.origin.label}</div>`,
          ]),
        };
      }),
    ]);
  }, [events]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    // Gentle auto-rotate
    const controls = g.controls();
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.6;
    controls.enableZoom = false;
    // Default camera angle showing India region
    g.pointOfView({ lat: 22, lng: 78, altitude: 2.5 }, 0);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full overflow-hidden rounded-2xl" style={{ height }}>
      <Globe
        ref={globeRef}
        height={height}
        width={undefined as unknown as number}
        backgroundColor="rgba(4,4,9,1)"
        globeImageUrl="/textures/planets/earth_atmos_2048.jpg"
        bumpImageUrl="/textures/planets/earth_normal_2048.jpg"
        showAtmosphere
        atmosphereColor="#4a9bff"
        atmosphereAltitude={0.18}
        /* Arcs */
        arcsData={arcs}
        arcStartLat="startLat"
        arcStartLng="startLng"
        arcEndLat="endLat"
        arcEndLng="endLng"
        arcColor="color"
        arcStroke="stroke"
        arcDashLength={0.6}
        arcDashGap={1}
        arcDashAnimateTime={2800}
        arcAltitudeAutoScale={0.45}
        arcLabel="label"
        /* Rings — pulsing waves on key cities */
        ringsData={rings}
        ringColor="color"
        ringMaxRadius="maxR"
        ringPropagationSpeed="propagationSpeed"
        ringRepeatPeriod="repeatPeriod"
        /* Points — clickable + hoverable HTML tooltip via pointLabel */
        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor="color"
        pointAltitude={0.012}
        pointRadius="size"
        pointLabel="label"
        pointsMerge={false}
      />
      <div className="pointer-events-none absolute right-4 top-4 flex items-center gap-2 rounded-lg border border-white/10 bg-black/55 px-3 py-1.5 backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)] pulse-live" />
        <span className="text-[9px] uppercase tracking-[0.22em] text-white/65">
          {arcs.length} live arcs · {events.length} events
        </span>
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 50%, rgba(4,4,9,0.75) 100%)",
        }}
      />
    </div>
  );
}
