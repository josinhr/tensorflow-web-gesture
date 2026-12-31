import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { GestureFeedbackComponent } from './components/gesture-feedback/gesture-feedback.component';
import { MovementTutorialComponent } from './components/movement-tutorial/movement-tutorial.component';
import { PoseTutorialComponent } from './components/pose-tutorial/pose-tutorial.component';
import { VideoComponent } from './components/gesture-recognition/video.component';
import { SubscribersManagementService } from './services/hand-service/subscribers-management.service';

interface MockMediaTrack {
  stopped: boolean;
  stop: () => void;
  addEventListener: (type: string, fn: () => void) => void;
  removeEventListener: (type: string, fn: () => void) => void;
  triggerEnded: () => void;
}

function createMockStream(): { stream: MediaStream; track: MockMediaTrack } {
  const listeners = new Set<() => void>();
  const track: MockMediaTrack = {
    stopped: false,
    stop() {
      track.stopped = true;
    },
    addEventListener(type: string, fn: () => void) {
      if (type === 'ended') {
        listeners.add(fn);
      }
    },
    removeEventListener(type: string, fn: () => void) {
      if (type === 'ended') {
        listeners.delete(fn);
      }
    },
    triggerEnded() {
      for (const fn of [...listeners]) {
        fn();
      }
    },
  };

  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream;

  return { stream, track };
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

describe('Standalone components', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('GestureFeedbackComponent updates icon when a gesture is emitted', () => {
    const manager = TestBed.inject(SubscribersManagementService);
    const fixture = TestBed.createComponent(GestureFeedbackComponent);
    fixture.detectChanges();

    const initial = fixture.componentInstance.image;
    manager.gesture$.next('thumbs_up');
    fixture.detectChanges();

    expect(fixture.componentInstance.image).not.toBe(initial);
    expect(fixture.componentInstance.lastGestureLabel()).toBe('ok');
    fixture.destroy();
  });

  it('MovementTutorialComponent initializes with right and advances on swipe', () => {
    const manager = TestBed.inject(SubscribersManagementService);
    const fixture = TestBed.createComponent(MovementTutorialComponent);
    expect(fixture.componentInstance.currentStepName()).toBe('right');

    manager.swipe$.next('up');
    expect(fixture.componentInstance.currentStepName()).toBe('right');

    manager.swipe$.next('right');
    expect(fixture.componentInstance.currentStepName()).toBe('left');
    fixture.destroy();
  });

  it('PoseTutorialComponent initializes with cero and advances on pose', () => {
    const manager = TestBed.inject(SubscribersManagementService);
    const fixture = TestBed.createComponent(PoseTutorialComponent);
    expect(fixture.componentInstance.currentStepName()).toBe('cero');
    expect(fixture.componentInstance.image.startsWith('data:image/svg+xml')).toBe(
      true,
    );

    manager.gesture$.next('victory');
    expect(fixture.componentInstance.currentStepName()).toBe('cero');
    manager.gesture$.next('cero');
    expect(fixture.componentInstance.currentStepName()).toBe('victory');
    fixture.destroy();
  });

  it.each([MovementTutorialComponent, PoseTutorialComponent])(
    '%o hands its camera video to the application',
    (tutorial) => {
      const fixture = TestBed.createComponent<
        MovementTutorialComponent | PoseTutorialComponent
      >(tutorial);
      const ready = vi.fn();
      const failed = vi.fn();
      fixture.componentInstance.videoReady.subscribe(ready);
      fixture.componentInstance.cameraError.subscribe(failed);
      const camera = fixture.debugElement.query(By.directive(VideoComponent))
        .componentInstance as VideoComponent;
      camera.autoStart = false;

      camera.videoReady.emit(camera.videoElement);
      camera.cameraError.emit({ code: 'NO_CAMERA', message: 'none' });

      expect(ready).toHaveBeenCalledWith(camera.videoElement);
      expect(failed).toHaveBeenCalledTimes(1);
      fixture.destroy();
    },
  );

  it('VideoComponent mutes the video itself, not only its HTML attribute', () => {
    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentInstance.autoStart = false;
    fixture.detectChanges();

    expect(fixture.componentInstance.videoElement.muted).toBe(true);
    fixture.destroy();
  });

  it('VideoComponent emits UNSUPPORTED_BROWSER when mediaDevices is absent', async () => {
    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentInstance.autoStart = false;
    fixture.detectChanges();

    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      value: undefined,
      configurable: true,
    });

    try {
      const errors: string[] = [];
      fixture.componentInstance.cameraError.subscribe((err) =>
        errors.push(err.code),
      );
      await fixture.componentInstance.startCamera();
      expect(errors).toEqual(['UNSUPPORTED_BROWSER']);
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: originalMediaDevices,
        configurable: true,
      });
      fixture.destroy();
    }
  });

  it('VideoComponent stops superseded stream on double startCamera() and turns off tracks on stop/destroy', async () => {
    const first = createDeferred<MediaStream>();
    const second = createDeferred<MediaStream>();
    const mock1 = createMockStream();
    const mock2 = createMockStream();
    let callCount = 0;

    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: () => (++callCount === 1 ? first.promise : second.promise),
      },
      configurable: true,
    });

    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentInstance.autoStart = false;
    fixture.detectChanges();

    try {
      const readyEvents: HTMLVideoElement[] = [];
      fixture.componentInstance.videoReady.subscribe((v) => readyEvents.push(v));

      const p1 = fixture.componentInstance.startCamera();
      const p2 = fixture.componentInstance.startCamera();

      second.resolve(mock2.stream);
      await p2;

      first.resolve(mock1.stream);
      await p1;

      expect(mock1.track.stopped).toBe(true);
      expect(mock2.track.stopped).toBe(false);
      expect(readyEvents.length).toBe(1);

      // Destroying (e.g. route change) turns off active track and detaches srcObject.
      fixture.destroy();
      expect(mock2.track.stopped).toBe(true);
      expect(fixture.componentInstance.videoElement.srcObject).toBeNull();
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: originalMediaDevices,
        configurable: true,
      });
    }
  });

  it('VideoComponent keeps the second camera when the first start is still waiting for play()', async () => {
    const first = createMockStream();
    const second = createMockStream();
    const secondMedia = createDeferred<MediaStream>();
    const firstPlay = createDeferred<void>();
    const getUserMedia = vi
      .fn()
      .mockResolvedValueOnce(first.stream)
      .mockReturnValueOnce(secondMedia.promise);
    const original = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    try {
      const fixture = TestBed.createComponent(VideoComponent);
      const component = fixture.componentInstance;
      component.autoStart = false;
      fixture.detectChanges();
      component.videoElement.play = vi
        .fn()
        .mockReturnValueOnce(firstPlay.promise)
        .mockResolvedValue(undefined);
      component.videoElement.pause = vi.fn();
      const ready = vi.fn();
      component.videoReady.subscribe(ready);

      const firstStart = component.startCamera();
      await vi.waitFor(() =>
        expect(component.videoElement.play).toHaveBeenCalledTimes(1),
      );
      const secondStart = component.startCamera();
      firstPlay.reject(new Error('AbortError'));
      await firstStart;
      secondMedia.resolve(second.stream);
      await secondStart;

      expect(first.track.stopped).toBe(true);
      expect(second.track.stopped).toBe(false);
      expect(ready).toHaveBeenCalledTimes(1);
      fixture.destroy();
      expect(second.track.stopped).toBe(true);
    } finally {
      if (original) {
        Object.defineProperty(navigator, 'mediaDevices', original);
      } else {
        Reflect.deleteProperty(navigator, 'mediaDevices');
      }
    }
  });

  it('VideoComponent stops late-resolving stream when stopCamera() is called while loading', async () => {
    const pending = createDeferred<MediaStream>();
    const mock = createMockStream();

    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => pending.promise },
      configurable: true,
    });

    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentInstance.autoStart = false;
    fixture.detectChanges();

    try {
      const readyEvents: HTMLVideoElement[] = [];
      fixture.componentInstance.videoReady.subscribe((v) => readyEvents.push(v));

      const startPromise = fixture.componentInstance.startCamera();
      fixture.componentInstance.stopCamera();

      pending.resolve(mock.stream);
      await startPromise;

      expect(mock.track.stopped).toBe(true);
      expect(readyEvents.length).toBe(0);
      expect(fixture.componentInstance.videoElement.srcObject).toBeNull();
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: originalMediaDevices,
        configurable: true,
      });
      fixture.destroy();
    }
  });

  it('VideoComponent recovers after PERMISSION_DENIED on retry and emits CAMERA_DISCONNECTED on track end', async () => {
    const mock = createMockStream();
    let attempt = 0;

    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: () => {
          attempt++;
          if (attempt === 1) {
            return Promise.reject(new DOMException('denied', 'NotAllowedError'));
          }
          return Promise.resolve(mock.stream);
        },
      },
      configurable: true,
    });

    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentInstance.autoStart = false;
    fixture.detectChanges();

    try {
      const errors: string[] = [];
      const readyEvents: HTMLVideoElement[] = [];
      fixture.componentInstance.cameraError.subscribe((err) =>
        errors.push(err.code),
      );
      fixture.componentInstance.videoReady.subscribe((v) => readyEvents.push(v));

      // Attempt 1: permission denied
      await fixture.componentInstance.startCamera();
      expect(errors).toEqual(['PERMISSION_DENIED']);
      expect(fixture.componentInstance.error()?.code).toBe('PERMISSION_DENIED');

      // Attempt 2: retry succeeds and clears error
      await fixture.componentInstance.startCamera();
      expect(fixture.componentInstance.error()).toBeNull();
      expect(readyEvents.length).toBe(1);

      // Camera disconnects unexpectedly
      mock.track.triggerEnded();
      expect(errors).toEqual(['PERMISSION_DENIED', 'CAMERA_DISCONNECTED']);
      expect(mock.track.stopped).toBe(true);
      expect(fixture.componentInstance.videoElement.srcObject).toBeNull();
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: originalMediaDevices,
        configurable: true,
      });
      fixture.destroy();
    }
  });

  it('renders VideoComponent and tutorials safely on server (SSR) without triggering camera errors', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });

    const videoFixture = TestBed.createComponent(VideoComponent);
    videoFixture.detectChanges();
    expect(videoFixture.componentInstance.error()).toBeNull();
    videoFixture.destroy();

    const feedbackFixture = TestBed.createComponent(GestureFeedbackComponent);
    feedbackFixture.detectChanges();
    feedbackFixture.destroy();

    const moveFixture = TestBed.createComponent(MovementTutorialComponent);
    moveFixture.detectChanges();
    moveFixture.destroy();

    const poseFixture = TestBed.createComponent(PoseTutorialComponent);
    poseFixture.detectChanges();
    poseFixture.destroy();
  });

  it('releases the camera stream when navigating to another route with the camera on', async () => {
    const mock = createMockStream();
    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.resolve(mock.stream) },
      configurable: true,
    });

    @Component({
      standalone: true,
      imports: [VideoComponent],
      template: `<tensorflow-web-gesture-video />`,
    })
    class CameraPageComponent {}

    @Component({
      standalone: true,
      template: `<p>Other page</p>`,
    })
    class OtherPageComponent {}

    @Component({
      standalone: true,
      imports: [RouterOutlet],
      template: `<router-outlet />`,
    })
    class HostComponent {}

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'camera', component: CameraPageComponent },
          { path: 'other', component: OtherPageComponent },
        ]),
      ],
    });

    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(HostComponent);

    try {
      await router.navigateByUrl('/camera');
      fixture.detectChanges();
      await Promise.resolve();
      await Promise.resolve();
      expect(mock.track.stopped).toBe(false);

      await router.navigateByUrl('/other');
      fixture.detectChanges();
      expect(mock.track.stopped).toBe(true);
    } finally {
      fixture.destroy();
      Object.defineProperty(navigator, 'mediaDevices', {
        value: originalMediaDevices,
        configurable: true,
      });
    }
  });
});
