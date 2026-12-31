import { isPlatformBrowser } from '@angular/common';
import { Injectable, OnDestroy, PLATFORM_ID, inject } from '@angular/core';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { BehaviorSubject, Observable } from 'rxjs';
import {
  HandGestureError,
  HandGestureInitOptions,
  HandGestureState,
  HandLandmarkerLike,
  ResolvedHandGestureOptions,
  Subscribers,
} from '../../shared/types';
import {
  getBoundingBox,
  isHardwareWebGLAvailable,
  isWebGLAvailable,
} from '../../shared/utils';
import { GestureEstimation } from './hand-gesture.service';
import { MovementEstimation } from './hand-movement.service';
import { SubscribersManagementService } from './subscribers-management.service';

// Keep in step with package.json. From 1.0.0 on, MediaPipe sends usage metrics to Google.
export const DEFAULT_WASM_PATH =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';

export const DEFAULT_HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const VIDEO_HAVE_CURRENT_DATA = 2;

@Injectable({ providedIn: 'root' })
export class HandGestureService implements OnDestroy {
  private readonly subscribersManager = inject(SubscribersManagementService);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly stateSubject = new BehaviorSubject<HandGestureState>('idle');
  private readonly errorSubject = new BehaviorSubject<HandGestureError | null>(
    null,
  );

  private video: HTMLVideoElement | null = null;
  private landmarker: HandLandmarkerLike | null = null;
  private movementEstimator: MovementEstimation | null = null;
  private gestureEstimator = new GestureEstimation();
  private rafId: number | null = null;
  private cancelVideoWait: (() => void) | null = null;
  private detachTrackListeners: (() => void) | null = null;
  private lastVideoTime = -1;
  private lastTimestampMs = 0;
  private initSessionId = 0;

  public readonly subscribers: Subscribers = this.subscribersManager.subscribers;
  public readonly state$: Observable<HandGestureState> =
    this.stateSubject.asObservable();
  public readonly error$: Observable<HandGestureError | null> =
    this.errorSubject.asObservable();

  public get modelLoaded(): boolean {
    return this.stateSubject.value === 'ready';
  }

  public async init(
    vid: HTMLVideoElement,
    options: HandGestureInitOptions = {},
  ): Promise<void> {
    this.stop();

    if (
      !isPlatformBrowser(this.platformId) ||
      typeof window === 'undefined' ||
      typeof requestAnimationFrame !== 'function'
    ) {
      this.fail({
        code: 'UNSUPPORTED_BROWSER',
        message: 'Hand gesture recognition is only supported in a browser.',
      });
      return;
    }

    const sessionId = ++this.initSessionId;
    this.video = vid;
    this.errorSubject.next(null);
    this.stateSubject.next('loading');

    const resolved = this.resolveOptions(options);

    // MediaPipe reads the video through WebGL, also when the model runs on the CPU.
    if (!options.detectorFactory && !isWebGLAvailable()) {
      this.fail({
        code: 'NO_WEBGL',
        message: 'WebGL is not available in this browser.',
      });
      return;
    }

    // Software WebGL (e.g. SwiftShader/llvmpipe) takes seconds per frame; the WASM CPU delegate is much faster.
    if (resolved.delegate === 'GPU' && !isHardwareWebGLAvailable()) {
      resolved.delegate = 'CPU';
    }

    this.gestureEstimator = new GestureEstimation(resolved.gestureHoldMs);
    this.attachTrackEndListeners(vid, sessionId);

    try {
      await this.waitForVideoReady(vid, sessionId);
      if (sessionId !== this.initSessionId) {
        return;
      }

      const width = vid.videoWidth || vid.width || 640;
      const height = vid.videoHeight || vid.height || 480;
      this.movementEstimator = new MovementEstimation(
        [width, height],
        resolved.swipeTimeoutMs,
      );

      const factory =
        options.detectorFactory ?? this.createMediaPipeLandmarker.bind(this);
      const landmarker = await factory(resolved);

      if (sessionId !== this.initSessionId) {
        landmarker.close();
        return;
      }

      this.landmarker = landmarker;
      this.lastVideoTime = -1;
      this.lastTimestampMs = 0;
      this.stateSubject.next('ready');
      this.startLoop(sessionId);
    } catch (error: unknown) {
      if (sessionId !== this.initSessionId) {
        return;
      }
      this.fail({
        code: 'MODEL_LOAD_FAILED',
        message:
          'Failed to initialize the MediaPipe hand landmarker model. Check your network connection or model path.',
        cause: error,
      });
    }
  }

  public stop(): void {
    this.initSessionId++;
    this.cleanupResources();
    this.stateSubject.next('idle');
  }

  public ngOnDestroy(): void {
    this.stop();
  }

  private cleanupResources(): void {
    if (this.rafId !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this.rafId);
      }
      this.rafId = null;
    }

    if (this.cancelVideoWait) {
      this.cancelVideoWait();
      this.cancelVideoWait = null;
    }

    if (this.detachTrackListeners) {
      this.detachTrackListeners();
      this.detachTrackListeners = null;
    }

    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // Ignore cleanup error if runtime was already disposed.
      }
      this.landmarker = null;
    }

    this.video = null;
    this.movementEstimator?.reset();
    this.movementEstimator = null;
    this.gestureEstimator.reset();
    this.lastVideoTime = -1;
    this.lastTimestampMs = 0;
  }

  private attachTrackEndListeners(
    vid: HTMLVideoElement,
    sessionId: number,
  ): void {
    const srcObject = vid.srcObject;
    if (
      !srcObject ||
      typeof (srcObject as MediaStream).getVideoTracks !== 'function'
    ) {
      return;
    }

    const tracks = (srcObject as MediaStream).getVideoTracks();
    const onEnded = (): void => {
      if (sessionId !== this.initSessionId) {
        return;
      }
      this.initSessionId++;
      this.cleanupResources();
      this.fail({
        code: 'CAMERA_DISCONNECTED',
        message: 'The camera stream ended unexpectedly.',
      });
    };

    for (const track of tracks) {
      track.addEventListener('ended', onEnded);
    }

    this.detachTrackListeners = () => {
      for (const track of tracks) {
        track.removeEventListener('ended', onEnded);
      }
    };
  }

  private resolveOptions(
    options: HandGestureInitOptions,
  ): ResolvedHandGestureOptions {
    return {
      wasmPath: options.wasmPath ?? DEFAULT_WASM_PATH,
      modelAssetPath:
        options.modelAssetPath ?? DEFAULT_HAND_LANDMARKER_MODEL_URL,
      delegate: options.delegate ?? 'GPU',
      gestureHoldMs: options.gestureHoldMs ?? 850,
      swipeTimeoutMs: options.swipeTimeoutMs ?? 1000,
      minHandDetectionConfidence: options.minHandDetectionConfidence ?? 0.5,
      minHandPresenceConfidence: options.minHandPresenceConfidence ?? 0.5,
      minTrackingConfidence: options.minTrackingConfidence ?? 0.5,
    };
  }

  private waitForVideoReady(
    vid: HTMLVideoElement,
    sessionId: number,
  ): Promise<void> {
    if (vid.readyState >= VIDEO_HAVE_CURRENT_DATA) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        vid.removeEventListener('loadeddata', finish);
        if (this.cancelVideoWait === finish) {
          this.cancelVideoWait = null;
        }
        resolve();
      };

      if (sessionId !== this.initSessionId) {
        finish();
        return;
      }

      this.cancelVideoWait = finish;
      vid.addEventListener('loadeddata', finish, { once: true });
    });
  }

  private async createMediaPipeLandmarker(
    options: ResolvedHandGestureOptions,
  ): Promise<HandLandmarkerLike> {
    const vision = await FilesetResolver.forVisionTasks(options.wasmPath);
    try {
      return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: options.modelAssetPath,
          delegate: options.delegate,
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: options.minHandDetectionConfidence,
        minHandPresenceConfidence: options.minHandPresenceConfidence,
        minTrackingConfidence: options.minTrackingConfidence,
      });
    } catch (gpuError: unknown) {
      if (options.delegate === 'GPU') {
        return HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: options.modelAssetPath,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: options.minHandDetectionConfidence,
          minHandPresenceConfidence: options.minHandPresenceConfidence,
          minTrackingConfidence: options.minTrackingConfidence,
        });
      }
      throw gpuError;
    }
  }

  private startLoop(sessionId: number): void {
    const runDetection = (): void => {
      if (sessionId !== this.initSessionId || !this.video || !this.landmarker) {
        return;
      }

      const vid = this.video;
      if (
        vid.readyState >= VIDEO_HAVE_CURRENT_DATA &&
        vid.videoWidth > 0 &&
        vid.videoHeight > 0 &&
        vid.currentTime !== this.lastVideoTime
      ) {
        this.lastVideoTime = vid.currentTime;
        const now = Math.max(performance.now(), this.lastTimestampMs + 1);
        this.lastTimestampMs = now;

        try {
          const result = this.landmarker.detectForVideo(vid, now);
          const handLandmarks = result.landmarks[0];

          if (handLandmarks && handLandmarks.length >= 21) {
            this.gestureEstimator.estimateGestures(
              handLandmarks,
              this.subscribersManager.gesture$,
              Date.now(),
              vid.videoWidth,
              vid.videoHeight,
            );

            const dimensions: readonly [number, number] = [
              vid.videoWidth,
              vid.videoHeight,
            ];
            this.movementEstimator?.updateDimensions(dimensions);
            const box = getBoundingBox(handLandmarks, dimensions);
            this.movementEstimator?.estimateHand(
              box,
              this.subscribersManager.swipe$,
            );
          } else {
            this.gestureEstimator.reset();
          }
        } catch (error: unknown) {
          if (sessionId !== this.initSessionId) {
            return;
          }
          this.initSessionId++;
          this.cleanupResources();
          this.fail({
            code: 'MODEL_LOAD_FAILED',
            message: 'Hand tracking failed while processing a video frame.',
            cause: error,
          });
          return;
        }
      }

      this.rafId = requestAnimationFrame(runDetection);
    };

    this.rafId = requestAnimationFrame(runDetection);
  }

  private fail(error: HandGestureError): void {
    this.errorSubject.next(error);
    this.stateSubject.next('error');
  }
}
