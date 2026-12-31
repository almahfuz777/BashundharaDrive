// These surfaces are only centimeters apart. Paint them back to front before
// the depth-tested buildings and car, even on devices with 16-bit depth buffers.
export const layer = {
  sky: -7,
  ground: -6,
  green: -5,
  water: -4,
  sidewalk: -3,
  road: -2,
  marking: -1,
} as const;
export const flatSurface = { depthTest: false, depthWrite: false };
