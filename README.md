# tensorflow-web-gesture

Real-time hand gesture and movement recognition for Angular applications, running directly in the browser with a webcam and [MediaPipe HandLandmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker).

Expose clean RxJS observables (`left$`, `right$`, `up$`, `down$`, `ok$`, `victory$`, `one$`, `cero$`) so any Angular view can react to hands-free navigation.

> Originally created in 2021–2022 as an undergraduate final-year thesis project (Trabajo de Fin de Grado), modernized in `v2.0.0` for standalone Angular and MediaPipe Tasks Vision.

## Demo

This repository includes a responsive **Smart TV Gesture Hub** demo app (`projects/demo`) controllable by hand gestures, keyboard arrows, or mouse/touch:

```bash
npm install
npm start
```

Open `http://localhost:4200` and allow webcam access (or use `Arrow` keys, `Enter`, and `Escape` without a camera).

## Installation

```bash
npm install tensorflow-web-gesture
```

Requires Angular `>=20.0.0 <23.0.0` and RxJS `^7.8.0`. No `angular.json` asset configuration is needed for gesture icons (they are bundled as inline SVGs).

## Minimal Example

```ts
// src/app/app.ts
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import {
  GestureFeedbackComponent,
  HandGestureError,
  HandGestureService,
  VideoComponent,
} from 'tensorflow-web-gesture';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [VideoComponent, GestureFeedbackComponent],
  template: `
    <tensorflow-web-gesture-video
      (videoReady)="onVideoReady($event)"
      (cameraError)="onCameraError($event)"
    />
    <tensorflow-web-gesture-gesture-feedback />
    <p>Last gesture: {{ lastGesture() }}</p>
    @if (error(); as err) {
      <p role="alert">{{ err.message }}</p>
    }
  `,
})
export class App implements OnDestroy {
  private readonly handGestureService = inject(HandGestureService);
  private readonly subs: Subscription[] = [];

  readonly lastGesture = signal<string>('none');
  readonly error = signal<HandGestureError | null>(null);

  constructor() {
    this.subs.push(
      this.handGestureService.subscribers.left$.subscribe(() =>
        this.lastGesture.set('left'),
      ),
      this.handGestureService.subscribers.right$.subscribe(() =>
        this.lastGesture.set('right'),
      ),
      this.handGestureService.subscribers.ok$.subscribe(() =>
        this.lastGesture.set('thumbs_up'),
      ),
      this.handGestureService.error$.subscribe((err) => this.error.set(err)),
    );
  }

  async onVideoReady(video: HTMLVideoElement): Promise<void> {
    await this.handGestureService.init(video);
  }

  onCameraError(err: HandGestureError): void {
    this.error.set(err);
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
    this.handGestureService.stop();
  }
}
```

If your application still uses `NgModule`, you can import `TensorflowWebGestureModule` instead of standalone components.

`<tensorflow-web-gesture-movement-tutorial>` and `<tensorflow-web-gesture-pose-tutorial>` guide a user through every gesture. They include their own camera view, so use them instead of `<tensorflow-web-gesture-video>` and handle the same `(videoReady)` and `(cameraError)` events.

## Recognized Gestures

| Stream | Type | Gesture |
| --- | --- | --- |
| `subscribers.left$` | Movement | Swipe hand from center to the left edge (< 1 s) |
| `subscribers.right$` | Movement | Swipe hand from center to the right edge (< 1 s) |
| `subscribers.up$` | Movement | Swipe hand from center to the top edge (< 1 s) |
| `subscribers.down$` | Movement | Swipe hand from center to the bottom edge (< 1 s) |
| `subscribers.ok$` | Static pose | Thumbs up (held > 850 ms) |
| `subscribers.one$` | Static pose | Index finger extended (held > 850 ms) |
| `subscribers.victory$` | Static pose | Index and middle fingers extended (held > 850 ms) |
| `subscribers.cero$` | Static pose | Closed fist (held > 850 ms) |

## Privacy & Self-Hosting

- **Video never leaves the browser:** All landmark inference runs locally via WebAssembly + WebGL (automatically falling back to CPU when hardware WebGL is unavailable). No images, frames, or landmark telemetry are uploaded.
- **What it downloads:** by default, `HandGestureService.init()` fetches the MediaPipe WASM runtime from `cdn.jsdelivr.net` and the `hand_landmarker.task` model from `storage.googleapis.com`. Like any download, those servers see the visitor's IP address. Pass `{ wasmPath, modelAssetPath }` to `init()` to host them yourself (the whole `node_modules/@mediapipe/tasks-vision/wasm` folder and the model file) and make no external requests.
- **No usage metrics:** `@mediapipe/tasks-vision` is pinned to `0.10.35` on purpose. From `1.0.0` on, it sends usage and performance metrics to Google and makes you responsible for asking your users for consent.
- **Turning off the camera:** `HandGestureService.stop()` stops landmark tracking; `VideoComponent.stopCamera()` (called automatically when `VideoComponent` is destroyed, e.g. on route change) stops all `MediaStream` tracks and turns off the webcam indicator light.

## Limitations

- Tracks a single hand (`numHands: 1`).
- Tested with a simulated camera in Chromium, Firefox and WebKit (Safari's engine). Not tested yet with a real webcam or on an iPhone.
- Recognition quality depends on lighting, framing, and webcam resolution; poor lighting or extreme angles reduce accuracy.
- Requires WebGL. Without it, `error$` emits `NO_WEBGL`.
- Requires a secure context (`https://` or `http://localhost`) for `navigator.mediaDevices.getUserMedia`.
- Swipe detection assumes a horizontally mirrored front-facing camera (as rendered by `<tensorflow-web-gesture-video>`).

## Documentation

- [Migrating from v1.x to v2.0.0](docs/MIGRATING.md)
- [Changelog](CHANGELOG.md)

## Development & Verification

```bash
npm install
npx playwright install chromium
npm run check
```

Runs ESLint, library & demo unit tests (Vitest), production builds of both the library and demo app, and headless Chromium E2E tests covering all 4 static poses, all 4 directional movements, and camera recovery with fake camera streams.

## Credits & Licenses

- **Library & Demo:** MIT License — see [LICENSE](LICENSE).
- **Hand Landmark Detection:** [`@mediapipe/tasks-vision`](https://www.npmjs.com/package/@mediapipe/tasks-vision) and the MediaPipe `hand_landmarker` model — Apache-2.0 License.
- **Angular & RxJS:** Angular packages (MIT License), RxJS (Apache-2.0 License), `tslib` (0BSD License).
- **E2E Camera Test Fixtures:** Hand-only Public Domain / CC0 1.0 photographs from Wikimedia Commons — see [e2e/fixtures/ATTRIBUTION.md](e2e/fixtures/ATTRIBUTION.md).
