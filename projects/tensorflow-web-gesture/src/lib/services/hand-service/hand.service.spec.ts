import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { HandGestureError, HandLandmarkerLike } from '../../shared/types';
import { mapMediaDeviceError } from '../../shared/utils';
import { HandGestureService } from './hand.service';
import { SubscribersManagementService } from './subscribers-management.service';
import { ImageService } from '../images-service/images.service';

interface FakeTrack {
  stop: () => void;
  addEventListener: (type: string, fn: () => void) => void;
  removeEventListener: (type: string, fn: () => void) => void;
  triggerEnded: () => void;
}

function createFakeTrack(): FakeTrack {
  const listeners = new Set<() => void>();
  return {
    stop: () => undefined,
    addEventListener: (type: string, fn: () => void) => {
      if (type === 'ended') {
        listeners.add(fn);
      }
    },
    removeEventListener: (type: string, fn: () => void) => {
      if (type === 'ended') {
        listeners.delete(fn);
      }
    },
    triggerEnded: () => {
      for (const fn of [...listeners]) {
        fn();
      }
    },
  };
}

function createReadyVideo(readyState = 4): HTMLVideoElement {
  const video = document.createElement('video');
  Object.defineProperty(video, 'readyState', {
    value: readyState,
    configurable: true,
  });
  Object.defineProperty(video, 'videoWidth', { value: 640, configurable: true });
  Object.defineProperty(video, 'videoHeight', {
    value: 480,
    configurable: true,
  });
  return video;
}

function createDeferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('HandGestureService & support services', () => {
  let service: HandGestureService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(HandGestureService);
  });

  afterEach(() => {
    service.stop();
  });

  it('initializes with a custom detector factory and cleans up on stop()', async () => {
    let closed = false;
    const fakeLandmarker: HandLandmarkerLike = {
      detectForVideo: () => ({ landmarks: [] }),
      close: () => {
        closed = true;
      },
    };

    const video = createReadyVideo();
    await service.init(video, {
      delegate: 'CPU',
      detectorFactory: async () => fakeLandmarker,
    });

    expect(service.modelLoaded).toBe(true);
    expect(await firstValueFrom(service.state$)).toBe('ready');

    service.stop();
    expect(closed).toBe(true);
    expect(service.modelLoaded).toBe(false);
    expect(await firstValueFrom(service.state$)).toBe('idle');
  });

  it('closes the superseded landmarker when init() is called twice concurrently', async () => {
    const firstDeferred = createDeferred<HandLandmarkerLike>();
    const secondDeferred = createDeferred<HandLandmarkerLike>();
    let firstFactoryCalled = false;
    let firstClosed = false;
    let secondClosed = false;

    const video = createReadyVideo();
    const p1 = service.init(video, {
      delegate: 'CPU',
      detectorFactory: () => {
        firstFactoryCalled = true;
        return firstDeferred.promise;
      },
    });
    // Let init #1 reach detectorFactory before init #2 supersedes it.
    await Promise.resolve();
    expect(firstFactoryCalled).toBe(true);

    const p2 = service.init(video, {
      delegate: 'CPU',
      detectorFactory: () => secondDeferred.promise,
    });

    secondDeferred.resolve({
      detectForVideo: () => ({ landmarks: [] }),
      close: () => {
        secondClosed = true;
      },
    });
    await p2;

    firstDeferred.resolve({
      detectForVideo: () => ({ landmarks: [] }),
      close: () => {
        firstClosed = true;
      },
    });
    await p1;

    expect(firstClosed).toBe(true);
    expect(secondClosed).toBe(false);
    expect(service.modelLoaded).toBe(true);
  });

  it('settles cleanly and closes late landmarker if stop() is called while loading', async () => {
    const deferred = createDeferred<HandLandmarkerLike>();
    let closed = false;

    const video = createReadyVideo();
    const initPromise = service.init(video, {
      delegate: 'CPU',
      detectorFactory: () => deferred.promise,
    });

    expect(await firstValueFrom(service.state$)).toBe('loading');
    service.stop();
    expect(await firstValueFrom(service.state$)).toBe('idle');

    deferred.resolve({
      detectForVideo: () => ({ landmarks: [] }),
      close: () => {
        closed = true;
      },
    });
    await initPromise;

    expect(closed).toBe(true);
    expect(service.modelLoaded).toBe(false);
    expect(await firstValueFrom(service.state$)).toBe('idle');
  });

  it('settles init() immediately if stop() is called while waiting for loadeddata', async () => {
    const video = createReadyVideo(0);
    let factoryCalled = false;

    const initPromise = service.init(video, {
      delegate: 'CPU',
      detectorFactory: async () => {
        factoryCalled = true;
        return {
          detectForVideo: () => ({ landmarks: [] }),
          close: () => undefined,
        };
      },
    });

    service.stop();
    await initPromise;

    expect(factoryCalled).toBe(false);
    expect(await firstValueFrom(service.state$)).toBe('idle');
  });

  it('stops tracking and emits CAMERA_DISCONNECTED when video track ends unexpectedly', async () => {
    const track = createFakeTrack();
    const fakeStream = {
      getVideoTracks: () => [track],
      getTracks: () => [track],
    };
    const video = createReadyVideo();
    Object.defineProperty(video, 'srcObject', {
      value: fakeStream,
      configurable: true,
      writable: true,
    });

    let closed = false;
    await service.init(video, {
      delegate: 'CPU',
      detectorFactory: async () => ({
        detectForVideo: () => ({ landmarks: [] }),
        close: () => {
          closed = true;
        },
      }),
    });

    expect(service.modelLoaded).toBe(true);
    track.triggerEnded();

    expect(closed).toBe(true);
    expect(service.modelLoaded).toBe(false);
    expect(await firstValueFrom(service.state$)).toBe('error');
    const err = await firstValueFrom(service.error$);
    expect(err?.code).toBe('CAMERA_DISCONNECTED');
  });

  it.each(['GPU', 'CPU'] as const)('reports NO_WEBGL without WebGL (%s delegate)', async (delegate) => {
    const video = createReadyVideo();
    await service.init(video, { delegate });

    expect(service.modelLoaded).toBe(false);
    const err = await firstValueFrom(service.error$);
    expect(err?.code).toBe('NO_WEBGL');
  });

  it('reports MODEL_LOAD_FAILED when detector initialization rejects', async () => {
    const video = createReadyVideo();
    await service.init(video, {
      delegate: 'CPU',
      detectorFactory: async () => {
        throw new Error('network down');
      },
    });

    expect(await firstValueFrom(service.state$)).toBe('error');
    const err: HandGestureError | null = await firstValueFrom(service.error$);
    expect(err?.code).toBe('MODEL_LOAD_FAILED');
  });

  it('fails gracefully with UNSUPPORTED_BROWSER on the server (SSR)', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
    const ssrService = TestBed.inject(HandGestureService);
    const video = createReadyVideo();

    await ssrService.init(video, { delegate: 'CPU' });
    expect(ssrService.modelLoaded).toBe(false);
    expect(await firstValueFrom(ssrService.state$)).toBe('error');
    expect((await firstValueFrom(ssrService.error$))?.code).toBe(
      'UNSUPPORTED_BROWSER',
    );
    expect(() => ssrService.stop()).not.toThrow();
  });

  it('maps camera errors cleanly', () => {
    expect(
      mapMediaDeviceError(new DOMException('denied', 'NotAllowedError')).code,
    ).toBe('PERMISSION_DENIED');
    expect(
      mapMediaDeviceError(new DOMException('missing', 'NotFoundError')).code,
    ).toBe('NO_CAMERA');
    expect(
      mapMediaDeviceError(new DOMException('busy', 'NotReadableError')).code,
    ).toBe('CAMERA_IN_USE');
  });

  it('handles SubscribersManagementService unsubscribe safely even for unknown owners', () => {
    const manager = TestBed.inject(SubscribersManagementService);
    const owner = {};
    let hits = 0;

    manager.addSubscriber(
      owner,
      manager.subscribers.left$.subscribe(() => {
        hits++;
      }),
    );

    manager.swipe$.next('left');
    expect(hits).toBe(1);

    manager.unsubscribe(owner);
    manager.swipe$.next('left');
    expect(hits).toBe(1);

    // Calling unsubscribe again or for an unregistered owner must not throw.
    expect(() => manager.unsubscribe(owner)).not.toThrow();
    expect(() => manager.unsubscribe({})).not.toThrow();
  });

  it('returns built-in inline SVG data URLs from ImageService', () => {
    const images = TestBed.inject(ImageService);
    const okUrl = images.getImageURL(images.imagesType.ok);
    expect(okUrl.startsWith('data:image/svg+xml')).toBe(true);
    expect(images.getImageURL('nonexistent')).toBe(
      images.getImageURL(images.imagesType.unknown),
    );
  });
});
