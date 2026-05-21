"use client";

import { motion } from "framer-motion";
import { useMemo } from "react";

/**
 * Animated diagonal light beams — Aceternity-style. Eight SVG paths sweep
 * across the viewport with staggered durations + chromatic stroke gradients.
 * Pure SVG + framer-motion, no canvas, no WebGL.
 *
 * Drop once at the root of a section behind your content (set z-index:0
 * on this component, z-index:1+ on content).
 */
interface BackgroundBeamsProps {
  className?: string;
}

const PATHS = [
  "M-380 -189C-380 -189 -312 216 152 343C616 470 685 875 685 875",
  "M-373 -197C-373 -197 -305 208 159 335C623 462 692 867 692 867",
  "M-366 -205C-366 -205 -298 200 166 327C630 454 699 859 699 859",
  "M-359 -213C-359 -213 -291 192 173 319C637 446 706 851 706 851",
  "M-352 -221C-352 -221 -284 184 180 311C644 438 713 843 713 843",
  "M-345 -229C-345 -229 -277 176 187 303C651 430 720 835 720 835",
  "M-338 -237C-338 -237 -270 168 194 295C658 422 727 827 727 827",
  "M-331 -245C-331 -245 -263 160 201 287C665 414 734 819 734 819",
];

export function BackgroundBeams({ className = "" }: BackgroundBeamsProps) {
  const seeds = useMemo(
    () =>
      PATHS.map((_, i) => ({
        duration: 7 + (i % 4) * 2,
        delay: i * 0.6,
        stop1: i % 2 === 0 ? "#4ea46a" : "#c9a86a",
        stop2: i % 3 === 0 ? "#c25450" : "#e8e4d8",
      })),
    [],
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 700 700"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        {PATHS.map((d, i) => {
          const seed = seeds[i]!;
          return (
            <motion.path
              key={i}
              d={d}
              stroke={`url(#beam-gradient-${i})`}
              strokeOpacity={0.4}
              strokeWidth={0.55}
              fill="none"
              initial={{ pathLength: 0, pathOffset: 1 }}
              animate={{ pathLength: 1, pathOffset: 0 }}
              transition={{
                duration: seed.duration,
                delay: seed.delay,
                repeat: Infinity,
                repeatType: "loop",
                ease: "easeInOut",
              }}
            />
          );
        })}
        <defs>
          {PATHS.map((_, i) => {
            const seed = seeds[i]!;
            return (
              <linearGradient key={i} id={`beam-gradient-${i}`} gradientUnits="userSpaceOnUse">
                <stop stopColor={seed.stop1} stopOpacity="0" offset="0%" />
                <stop stopColor={seed.stop1} offset="35%" />
                <stop stopColor={seed.stop2} offset="65%" />
                <stop stopColor={seed.stop2} stopOpacity="0" offset="100%" />
              </linearGradient>
            );
          })}
        </defs>
      </svg>
    </div>
  );
}
