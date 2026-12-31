import { Gesture, HandLandmark } from '../../shared/types';

/** MediaPipe 21-point hand landmark indices. */
const WRIST = 0;
const THUMB_MCP = 2;
const THUMB_IP = 3;
const THUMB_TIP = 4;
const INDEX_MCP = 5;
const INDEX_PIP = 6;
const INDEX_DIP = 7;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const MIDDLE_PIP = 10;
const MIDDLE_DIP = 11;
const MIDDLE_TIP = 12;
const RING_MCP = 13;
const RING_PIP = 14;
const RING_DIP = 15;
const RING_TIP = 16;
const PINKY_MCP = 17;
const PINKY_PIP = 18;
const PINKY_DIP = 19;
const PINKY_TIP = 20;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function dist2D(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function sub(a: HandLandmark, b: HandLandmark): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function angleDegrees2D(a: Vec3, b: Vec3): number {
  const magA = Math.hypot(a.x, a.y);
  const magB = Math.hypot(b.x, b.y);
  if (magA < 1e-6 || magB < 1e-6) {
    return 0;
  }
  const cos = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (magA * magB)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function isFingerExtended(
  landmarks: readonly HandLandmark[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
): boolean {
  const wrist = landmarks[WRIST];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];

  const bendAtPip = angleDegrees2D(sub(pip, mcp), sub(dip, pip));
  const bendAtDip = angleDegrees2D(sub(dip, pip), sub(tip, dip));
  const tipFartherThanPip = dist2D(tip, wrist) > dist2D(pip, wrist) * 1.15;
  const tipFartherThanMcp = dist2D(tip, mcp) > dist2D(pip, mcp) * 1.45;

  return bendAtPip < 45 && bendAtDip < 45 && tipFartherThanPip && tipFartherThanMcp;
}

function isFingerCurled(
  landmarks: readonly HandLandmark[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
): boolean {
  if (isFingerExtended(landmarks, mcpIdx, pipIdx, dipIdx, tipIdx)) {
    return false;
  }

  const wrist = landmarks[WRIST];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];

  const bendAtPip = angleDegrees2D(sub(pip, mcp), sub(dip, pip));
  const overallBend = angleDegrees2D(sub(pip, mcp), sub(tip, pip));
  const tipCloseToPalm = dist2D(tip, wrist) <= dist2D(pip, wrist) * 1.15;
  const tipCloseToMcp = dist2D(tip, mcp) <= dist2D(pip, mcp) * 1.35;

  return bendAtPip > 55 || overallBend > 65 || tipCloseToPalm || tipCloseToMcp;
}

function isThumbExtendedUp(landmarks: readonly HandLandmark[]): boolean {
  const mcp = landmarks[THUMB_MCP];
  const ip = landmarks[THUMB_IP];
  const tip = landmarks[THUMB_TIP];
  const indexMcp = landmarks[INDEX_MCP];
  const pinkyMcp = landmarks[PINKY_MCP];

  const bendAtIp = angleDegrees2D(sub(ip, mcp), sub(tip, ip));
  const dx = tip.x - mcp.x;
  const dy = tip.y - mcp.y;

  // In image coordinates Y grows downward, so upward means dy < 0.
  const pointingUp = dy < 0 && Math.abs(dy) > Math.abs(dx) * 0.7;
  const aboveIndex = tip.y < indexMcp.y;
  const extendedOut = dist2D(tip, pinkyMcp) > dist2D(ip, pinkyMcp) * 1.02;

  return bendAtIp < 55 && pointingUp && aboveIndex && extendedOut;
}

function isThumbCurledOrTucked(landmarks: readonly HandLandmark[]): boolean {
  if (isThumbExtendedUp(landmarks)) {
    return false;
  }
  const mcp = landmarks[THUMB_MCP];
  const ip = landmarks[THUMB_IP];
  const tip = landmarks[THUMB_TIP];
  const indexMcp = landmarks[INDEX_MCP];
  const pinkyMcp = landmarks[PINKY_MCP];

  const bendAtIp = angleDegrees2D(sub(ip, mcp), sub(tip, ip));
  const closeToIndex = dist2D(tip, indexMcp) <= dist2D(mcp, indexMcp) * 1.25;
  const closeToPinky = dist2D(tip, pinkyMcp) <= dist2D(mcp, pinkyMcp) * 1.15;

  return bendAtIp >= 35 || closeToIndex || closeToPinky;
}

/**
 * Classifies a single frame of 21 hand landmarks into one of the four static
 * library poses (`thumbs_up`, `one_finger`, `victory`, `cero`) or `'none'`.
 *
 * Scales normalized landmarks by aspect ratio (`width`, `height`) when provided
 * so angles remain accurate on non-square camera frames.
 */
export function classifyHandPose(
  landmarks: readonly HandLandmark[],
  aspectWidth = 1,
  aspectHeight = 1,
): Gesture {
  if (landmarks.length < 21) {
    return 'none';
  }

  const scaled: HandLandmark[] =
    aspectWidth === 1 && aspectHeight === 1
      ? [...landmarks]
      : landmarks.map((lm) => ({
          x: lm.x * aspectWidth,
          y: lm.y * aspectHeight,
          z: lm.z * aspectWidth,
        }));

  const indexExtended = isFingerExtended(scaled, INDEX_MCP, INDEX_PIP, INDEX_DIP, INDEX_TIP);
  const middleExtended = isFingerExtended(scaled, MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP);

  const indexCurled = isFingerCurled(scaled, INDEX_MCP, INDEX_PIP, INDEX_DIP, INDEX_TIP);
  const middleCurled = isFingerCurled(scaled, MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP);
  const ringCurled = isFingerCurled(scaled, RING_MCP, RING_PIP, RING_DIP, RING_TIP);
  const pinkyCurled = isFingerCurled(scaled, PINKY_MCP, PINKY_PIP, PINKY_DIP, PINKY_TIP);

  const thumbUp = isThumbExtendedUp(scaled);
  const thumbCurled = isThumbCurledOrTucked(scaled);

  if (thumbUp && indexCurled && middleCurled && ringCurled && pinkyCurled) {
    return 'thumbs_up';
  }

  if (indexExtended && middleExtended && ringCurled && pinkyCurled && !thumbUp) {
    return 'victory';
  }

  if (indexExtended && middleCurled && ringCurled && pinkyCurled && !thumbUp) {
    return 'one_finger';
  }

  if (indexCurled && middleCurled && ringCurled && pinkyCurled && thumbCurled) {
    return 'cero';
  }

  return 'none';
}
