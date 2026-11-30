/**
 * True 3D Z-Axis Perspective Projection Engine (Canvas2D Vector-Crisp)
 *
 * Uses exact pinhole perspective projection:
 *   scale = focal / (z - camZ)
 *
 * Every geometric gate, orbital ring, segmented arc, nested frame, and core star
 * exists at a real 3D Z-depth. Moving the mouse (camX, camY) or scrolling (camZ)
 * yields genuine differential Z-layer optical parallax while preserving 1px
 * razor-sharp setLineDash vector geometry at full devicePixelRatio.
 */
export interface Camera3D {
  width: number;
  height: number;
  /** Vanishing point screen X */
  cx: number;
  /** Vanishing point screen Y */
  cy: number;
  /** Perspective focal length (in CSS px * world-Z units) */
  focal: number;
  /** Camera lateral X offset in world units (driven by pointer/gyro parallax) */
  camX: number;
  /** Camera lateral Y offset in world units (driven by pointer/gyro parallax) */
  camY: number;
  /** Camera Z coordinate along +Z depth axis */
  camZ: number;
  /** Camera roll around Z axis (radians) */
  roll: number;
  /** Subtle perspective yaw/pitch tilt (radians) for planar depth feel */
  yaw: number;
  pitch: number;
}

export interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
  dz: number;
  visible: boolean;
}

export interface ProjectedPlane {
  cx: number;
  cy: number;
  scale: number;
  dz: number;
  visible: boolean;
}

export const NEAR_PLANE = 0.08;
/** World-Z unit calibration so scale ≈ 1.0 at mid-field depth dz ≈ 1.6 */
export const Z_UNIT = 520;

/**
 * Project a 3D world point (wx, wy, wz) into 2D screen coordinates.
 */
export function projectPoint(
  wx: number,
  wy: number,
  wz: number,
  cam: Camera3D
): ProjectedPoint {
  const dz = wz - cam.camZ;
  if (dz <= NEAR_PLANE) {
    return { sx: cam.cx, sy: cam.cy, scale: 0, dz, visible: false };
  }

  // Relative coordinates in camera frame
  let rx = wx - cam.camX;
  let ry = wy - cam.camY;

  // Apply subtle 3D yaw/pitch around Z-axis focal pivot
  if (cam.yaw !== 0 || cam.pitch !== 0) {
    const depthRef = dz - 2.1;
    rx += Math.sin(cam.yaw) * depthRef * 72;
    ry += Math.sin(cam.pitch) * depthRef * 72;
  }

  // Camera banking roll around Z axis
  if (cam.roll !== 0) {
    const c = Math.cos(cam.roll);
    const s = Math.sin(cam.roll);
    const nx = rx * c - ry * s;
    const ny = rx * s + ry * c;
    rx = nx;
    ry = ny;
  }

  const scale = cam.focal / (dz * Z_UNIT);
  return {
    sx: cam.cx + rx * scale,
    sy: cam.cy + ry * scale,
    scale,
    dz,
    visible: true,
  };
}

/**
 * Project the origin & perspective scale of an XY plane at world depth wz.
 * Because every aperture layer sits at a distinct wz, lateral camera motion
 * shifts near layers dramatically more than deep layers (true 3D depth parallax).
 */
export function projectPlane(wz: number, cam: Camera3D): ProjectedPlane {
  const p = projectPoint(0, 0, wz, cam);
  return {
    cx: p.sx,
    cy: p.sy,
    scale: p.scale,
    dz: p.dz,
    visible: p.visible,
  };
}

/**
 * Build a responsive Camera3D whose geometric proportions stay balanced
 * across ultrawide desktop, 16:9 laptop, tablet, and vertical mobile viewports.
 */
export function createResponsiveCamera(
  width: number,
  height: number,
  isMobile: boolean
): Camera3D {
  const minDim = Math.min(width, height);
  // Calibrated so outer orbital radius (worldR=200 at dz=1.38) spans ~50% of viewport height
  // on desktop and ~58% of viewport width on mobile, leaving clean Swiss safe zones.
  const focal = isMobile ? minDim * 1.12 : Math.min(width * 0.58, height * 0.92);

  return {
    width,
    height,
    cx: width * 0.5,
    cy: isMobile ? height * 0.355 : height * 0.455,
    focal,
    camX: 0,
    camY: 0,
    camZ: 0,
    roll: 0,
    yaw: 0,
    pitch: 0,
  };
}
