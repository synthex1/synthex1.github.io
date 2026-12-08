// Shared constants and geometry helpers for the simulator modules.
export const DT = 0.1; // seconds per tick
export const BATTLE_TIME = 180;

// Distance from a point to a building's hitbox (0 inside it). b.hr is half the hitbox width.
export function rectDist(x, y, b) {
  const dx = Math.abs(x - b.cx) - b.hr;
  const dy = Math.abs(y - b.cy) - b.hr;
  const ax = dx > 0 ? dx : 0;
  const ay = dy > 0 ? dy : 0;
  return Math.sqrt(ax * ax + ay * ay);
}

export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Smallest signed difference between two angles, in radians.
export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export const clampMap = (v) => (v < -3.5 ? -3.5 : v > 47.5 ? 47.5 : v);
