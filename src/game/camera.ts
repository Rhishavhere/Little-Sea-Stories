// The island's front faces +Z. Only orbit around the world-up (Y) axis.
export const DEFAULT_FRONT_ANGLE = Math.atan2(23, 34) * 180 / Math.PI;
export const MIN_FRONT_ANGLE = DEFAULT_FRONT_ANGLE - 45;
export const MAX_FRONT_ANGLE = DEFAULT_FRONT_ANGLE + 45;
export const CAMERA_HEIGHT = 31;
export const CAMERA_RADIUS = Math.hypot(23, 34);

export function clampFrontAngle(degrees: number): number {
  if (!Number.isFinite(degrees)) return DEFAULT_FRONT_ANGLE;
  return Math.max(MIN_FRONT_ANGLE, Math.min(MAX_FRONT_ANGLE, degrees));
}

export function orbitCameraAngle(current: number, horizontalPixels: number): number {
  return clampFrontAngle(current - horizontalPixels * 0.3);
}

export function frontCameraOffset(degrees: number) {
  const angle = clampFrontAngle(degrees) * Math.PI / 180;
  return {
    x: Math.sin(angle) * CAMERA_RADIUS,
    y: CAMERA_HEIGHT,
    z: Math.cos(angle) * CAMERA_RADIUS,
  };
}

export function panCameraDelta(dx: number, dy: number, unitsPerPixel: number, degrees: number) {
  const angle = clampFrontAngle(degrees) * Math.PI / 180;
  const right = { x: Math.cos(angle), z: -Math.sin(angle) };
  const towardCamera = { x: Math.sin(angle), z: Math.cos(angle) };
  const elevationSin = CAMERA_HEIGHT / Math.hypot(CAMERA_RADIUS, CAMERA_HEIGHT);
  // Vertical input is inverted relative to the original prototype.
  const horizontal = -dx * unitsPerPixel;
  const vertical = -dy * unitsPerPixel / elevationSin;
  return { x: right.x * horizontal + towardCamera.x * vertical, z: right.z * horizontal + towardCamera.z * vertical };
}
