import { Observable } from 'rxjs';

export type Size = readonly [number, number];
export type Point = readonly [number, number];

export type Gesture = 'one_finger' | 'victory' | 'thumbs_up' | 'cero' | 'none';
export type Direction = 'left' | 'right' | 'up' | 'down' | 'none';

export interface Rect {
  topLeft: Point;
  bottomRight: Point;
}

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface Subscribers {
  left$: Observable<Direction>;
  right$: Observable<Direction>;
  up$: Observable<Direction>;
  down$: Observable<Direction>;
  ok$: Observable<Gesture>;
  victory$: Observable<Gesture>;
  one$: Observable<Gesture>;
  cero$: Observable<Gesture>;
}

export type GestureImageKey =
  | 'right'
  | 'left'
  | 'up'
  | 'down'
  | 'ok'
  | 'victory'
  | 'one'
  | 'cero'
  | 'unknown';

export interface GeneralSubscriber {
  name: Exclude<GestureImageKey, 'unknown'>;
  subscriber: Observable<Direction | Gesture>;
}

export type HandGestureState = 'idle' | 'loading' | 'ready' | 'error';

export type HandGestureErrorCode =
  | 'NO_CAMERA'
  | 'PERMISSION_DENIED'
  | 'CAMERA_IN_USE'
  | 'CAMERA_DISCONNECTED'
  | 'NO_WEBGL'
  | 'UNSUPPORTED_BROWSER'
  | 'MODEL_LOAD_FAILED';

export interface HandGestureError {
  code: HandGestureErrorCode;
  message: string;
  cause?: unknown;
}

export interface HandLandmarkerLike {
  detectForVideo(
    videoFrame: HTMLVideoElement,
    timestampMs: number,
  ): { landmarks: HandLandmark[][] };
  close(): void;
}

export type HandLandmarkerFactory = (
  options: ResolvedHandGestureOptions,
) => Promise<HandLandmarkerLike>;

export interface HandGestureInitOptions {
  /** Base path containing MediaPipe vision WASM files. Defaults to the matching version on jsDelivr. */
  wasmPath?: string;
  /** URL or local path to `hand_landmarker.task`. Defaults to MediaPipe's official float16 model. */
  modelAssetPath?: string;
  /** Where the model runs. Default: `'GPU'`, which falls back to `'CPU'` without hardware WebGL. */
  delegate?: 'GPU' | 'CPU';
  /** How long (in ms) a static hand pose must be held before emitting. Default: 850. */
  gestureHoldMs?: number;
  /** Maximum swipe duration (in ms) from center to edge. Default: 1000. */
  swipeTimeoutMs?: number;
  /** Minimum hand detection confidence (0..1). Default: 0.5. */
  minHandDetectionConfidence?: number;
  /** Minimum hand presence confidence (0..1). Default: 0.5. */
  minHandPresenceConfidence?: number;
  /** Minimum tracking confidence (0..1). Default: 0.5. */
  minTrackingConfidence?: number;
  /** Optional custom detector factory (useful for testing without WebAssembly/network). */
  detectorFactory?: HandLandmarkerFactory;
}

export interface ResolvedHandGestureOptions {
  wasmPath: string;
  modelAssetPath: string;
  delegate: 'GPU' | 'CPU';
  gestureHoldMs: number;
  swipeTimeoutMs: number;
  minHandDetectionConfidence: number;
  minHandPresenceConfidence: number;
  minTrackingConfidence: number;
}
