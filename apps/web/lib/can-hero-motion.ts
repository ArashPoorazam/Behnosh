// Desktop choreography measured from fizzi-3d.anvekra.com: a shared revolution,
// five local position tweens, then a slower translation of the assembled group.
// Keep these in reference scene units so changing our GLBs cannot change the path.
export const CAN_HERO_CAMERA = { distance: 5, fov: 30 } as const;
export const CAN_HERO_HEIGHT = 1.3986828327178955;
export const CAN_HERO_DURATION = 4.3;
export const CAN_HERO_SCRUB = 1.5;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

// x, y, z, local z rotation. The last can rises from below; two descend.
const opening = [
  [-1.5, 0, 0, -0.5],
  [1.5, 0, 0, 0.5],
  [0, 5, 2, 0],
  [2, 4, 2, 0],
  [0, -5, 0, 0],
] as const;
const gathered = [
  [-0.2, -0.7, -2, 0.3],
  [1, -0.2, -1, 0],
  [-0.3, 0.5, -1, -0.1],
  [0, -0.3, 0.5, 0.3],
  [0.3, 0.5, -0.5, -0.25],
] as const;

export function canHeroGroupPose(progress: number) {
  const time = clamp(progress) * CAN_HERO_DURATION;
  const turn = clamp(time / 2);
  const shift = clamp((time - 1.3) / 3);
  return {
    // GSAP's default power1.out and the reference's sine.inOut translation.
    turn: Math.PI * 2 * (1 - (1 - turn) ** 2),
    x: (1 - Math.cos(Math.PI * shift)) / 2,
  };
}

export function canHeroPose(index: number, progress: number, time = 0) {
  const t = clamp((clamp(progress) * CAN_HERO_DURATION) / 2);
  const amount = 1 - (1 - t) ** 2;
  const from = opening[index];
  const to = gathered[index];
  // The reference layers Drei Float inside each animated can. Stable phase
  // offsets preserve that independent sway without changing on a remount.
  const phase = (time * 1.5 + index * 13.7) / 4;
  return {
    x: mix(from[0], to[0], amount),
    y: mix(from[1], to[1], amount),
    z: mix(from[2], to[2], amount),
    tilt: mix(from[3], to[3], amount),
    floatY: Math.sin(phase) * 0.1,
    pitch: Math.cos(phase) / 8,
    yaw: Math.sin(phase) / 8,
    roll: Math.sin(phase) / 20,
  };
}

/** Perspective placement for the image fallback, using the same motion path. */
export function canHeroPosterPose(index: number, progress: number, time = 0) {
  const group = canHeroGroupPose(progress);
  const can = canHeroPose(index, progress, time);
  const x = can.x - Math.sin(can.tilt) * can.floatY;
  const y = can.y + Math.cos(can.tilt) * can.floatY;
  const cos = Math.cos(group.turn);
  const sin = Math.sin(group.turn);
  const z = -sin * x + cos * can.z;
  return {
    x: group.x + cos * x + sin * can.z,
    y,
    z,
    rotation: (can.tilt + can.roll) * cos,
    perspective: CAN_HERO_CAMERA.distance / (CAN_HERO_CAMERA.distance - z),
  };
}
