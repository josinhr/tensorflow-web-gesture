# Migrating from v1.x to v2.0.0

Version `2.0.0` modernizes `tensorflow-web-gesture` from Angular 12 + `@tensorflow-models/handpose` + `fingerpose` to modern standalone Angular (`>=20.0.0 <23.0.0`) + `@mediapipe/tasks-vision` (`HandLandmarker`).

## Summary of Breaking Changes

1. **Angular & RxJS requirements:** Now requires Angular `>=20.0.0 <23.0.0` and RxJS `^7.8.0`.
2. **Hand-tracking engine:** `@tensorflow/tfjs-*`, `@tensorflow-models/handpose`, and `fingerpose` are no longer required peer dependencies. `@mediapipe/tasks-vision` is now installed automatically as a direct dependency.
3. **Standalone components & root services:** All four components (`VideoComponent`, `GestureFeedbackComponent`, `MovementTutorialComponent`, `PoseTutorialComponent`) are now standalone, and `HandGestureService`, `SubscribersManagementService`, and `ImageService` use `providedIn: 'root'` (no manual `providers` entry needed). `TensorflowWebGestureModule` is still exported for NgModule-based apps, without pulling in `BrowserAnimationsModule`.
4. **No `angular.json` asset configuration required:** Gesture icons are now built-in original SVGs returned by `ImageService`. `ImageService.imagesType.unknown` changed from `'2754'` to `'unknown'`. You can delete the `node_modules/tensorflow-web-gesture/assets` entry from `angular.json`.
5. **Lifecycle, camera wiring & error handling:**
   - `HandGestureService.init(video, options?)` now returns `Promise<void>` and starts tracking directly (`runModel()` was removed); `modelLoaded` is now a readonly getter, and `stop()`, `state$`, and `error$` (including `CAMERA_DISCONNECTED`) were added.
   - `VideoComponent` now emits `(videoReady)` and `(cameraError)`, exposes `startCamera()` / `stopCamera()` and `width`/`height`/`autoStart` inputs, and stops webcam tracks automatically on destroy (so you no longer need `document.getElementById('videoElement')`). Both tutorial components emit the same two events.
   - Component `image` properties on `GestureFeedbackComponent`, `MovementTutorialComponent`, and `PoseTutorialComponent` are now readonly getters backed by signals.
6. **Bug fix in movement bounding-box midpoint:** v1's `getMiddle()` added `topLeft` twice; v2 computes the true midpoint `[(x1 + x2) / 2, (y1 + y2) / 2]` and triggers swipes cleanly at the 20% frame edge margin.

## Before and After

### 1. Package dependencies

**Before (v1.x):**
```json
{
  "dependencies": {
    "@tensorflow-models/handpose": "^0.0.7",
    "@tensorflow/tfjs-backend-webgl": "3.8.0",
    "fingerpose": "^0.0.2",
    "tensorflow-web-gesture": "1.1.2"
  }
}
```

**After (v2.0.0):**
```json
{
  "dependencies": {
    "tensorflow-web-gesture": "2.0.0"
  }
}
```

### 2. Assets in `angular.json`

**Before (v1.x):**
```json
{
  "glob": "**/*",
  "input": "./node_modules/tensorflow-web-gesture/assets",
  "output": "/assets/"
}
```

**After (v2.0.0):**
Remove this block completely; icons are bundled as inline SVGs.

### 3. Importing components and services

**Before (v1.x — NgModule):**
```ts
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { TensorflowWebGestureModule } from 'tensorflow-web-gesture';
import { AppComponent } from './app.component';

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, TensorflowWebGestureModule],
  bootstrap: [AppComponent],
})
export class AppModule {}
```

**After (v2.0.0 — Standalone, recommended):**
```ts
import { Component, OnDestroy, inject } from '@angular/core';
import {
  GestureFeedbackComponent,
  HandGestureService,
  VideoComponent,
} from 'tensorflow-web-gesture';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [VideoComponent, GestureFeedbackComponent],
  template: `
    <tensorflow-web-gesture-video (videoReady)="onVideoReady($event)" />
    <tensorflow-web-gesture-gesture-feedback />
  `,
})
export class AppComponent implements OnDestroy {
  readonly handGestureService = inject(HandGestureService);

  async onVideoReady(video: HTMLVideoElement): Promise<void> {
    await this.handGestureService.init(video);
  }

  ngOnDestroy(): void {
    this.handGestureService.stop();
  }
}
```

*(If your application still uses `NgModule`, importing `TensorflowWebGestureModule` continues to work.)*

### 4. Subscribing to gestures

**Before (v1.1.2):**
```ts
constructor(private subscribersManager: SubscribersManagementService) {
  this.subscribersManager.subscribers.left$.subscribe(() => { ... });
}
```

**After (v2.0.0):**
Both `handGestureService.subscribers.left$` and `subscribersManagementService.subscribers.left$` work identically:
```ts
this.handGestureService.subscribers.left$.subscribe(() => { ... });
this.handGestureService.subscribers.ok$.subscribe(() => { ... });
```
