import { HandGestureError, HandLandmark, Point, Rect, Size } from './types';

export function inRegionX(
  start: number,
  end: number,
  point: Point,
  dimensions: Size,
): boolean {
  return dimensions[0] * start < point[0] && dimensions[0] * end > point[0];
}

export function inRegionY(
  start: number,
  end: number,
  point: Point,
  dimensions: Size,
): boolean {
  return dimensions[1] * start < point[1] && dimensions[1] * end > point[1];
}

export function aroundCenter(center: Point, dimensions: Size): boolean {
  return (
    inRegionX(0.3, 0.7, center, dimensions) &&
    inRegionY(0.3, 0.7, center, dimensions)
  );
}

export function getMiddle(rect: Rect): Point {
  return [
    (rect.topLeft[0] + rect.bottomRight[0]) / 2,
    (rect.topLeft[1] + rect.bottomRight[1]) / 2,
  ];
}

export function getBoundingBox(
  landmarks: readonly HandLandmark[],
  dimensions: Size,
): Rect {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const lm of landmarks) {
    const px = lm.x * dimensions[0];
    const py = lm.y * dimensions[1];
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  return {
    topLeft: [minX, minY],
    bottomRight: [maxX, maxY],
  };
}

const SOFTWARE_RENDERER_PATTERN =
  /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|subzero/i;

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    return gl !== null;
  } catch {
    return false;
  }
}

export function isHardwareWebGLAvailable(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ??
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      return false;
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(
      (debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : null) ??
        gl.getParameter(gl.RENDERER) ??
        '',
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !SOFTWARE_RENDERER_PATTERN.test(renderer);
  } catch {
    return false;
  }
}

export function mapMediaDeviceError(error: unknown): HandGestureError {
  const isDomException =
    typeof DOMException !== 'undefined' && error instanceof DOMException;
  const name = isDomException || error instanceof Error ? error.name : '';

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return {
        code: 'PERMISSION_DENIED',
        message:
          'Camera access was denied. Please allow camera permissions in your browser settings.',
        cause: error,
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return {
        code: 'NO_CAMERA',
        message: 'No camera device was found on this device.',
        cause: error,
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        code: 'CAMERA_IN_USE',
        message: 'The camera is already in use by another application or tab.',
        cause: error,
      };
    default:
      return {
        code: 'UNSUPPORTED_BROWSER',
        message: 'Could not access the webcam in this browser.',
        cause: error,
      };
  }
}
