"use client";

/**
 * Animated gradient mesh background. Mounts a fixed-position div that
 * pulses through 5 chromatic radial gradients with a slow drift animation.
 * GPU-cheap — no WebGL, no JS RAF loop, just CSS transforms.
 *
 * Use once near the root of an authenticated layout. Sets z-index: -1 so it
 * sits behind every content layer.
 */
export function GradientMeshBg() {
  return <div className="mesh-bg" aria-hidden="true" />;
}
