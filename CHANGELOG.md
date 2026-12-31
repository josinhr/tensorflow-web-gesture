# Changelog

All notable changes to `tensorflow-web-gesture` are documented here.

## [2.0.0] - 2026-12-30

### Added
- Modern standalone Angular (`>=20.0.0 <23.0.0`) workspace with library (`projects/tensorflow-web-gesture`) and Smart TV demo app (`projects/demo`).
- Real-time hand landmark detection powered by `@mediapipe/tasks-vision` (`HandLandmarker`) with configurable `wasmPath`, `modelAssetPath`, and automatic fallback from software WebGL to WASM CPU.
- Strictly typed zero-dependency geometric static pose classifier replacing `fingerpose`.
- Explicit lifecycle cleanup (`HandGestureService.stop()`, `VideoComponent.stopCamera()`), SSR-safe browser guards, concurrent start/stop cancellation, and typed error streams (`NO_CAMERA`, `PERMISSION_DENIED`, `CAMERA_IN_USE`, `CAMERA_DISCONNECTED`, `NO_WEBGL`, `UNSUPPORTED_BROWSER`, `MODEL_LOAD_FAILED`).
- `(videoReady)` and `(cameraError)` on both tutorial components, so they can start recognition.
- Built-in original inline SVG gesture icons (no `angular.json` asset rules needed).
- Deterministic Vitest unit tests (synthetic hand landmarks, movement swipes, lifecycle/errors, SSR) and headless Chromium E2E tests covering all 4 static poses, all 4 directional movements, and camera recovery.
- Responsive Smart TV demo app with invented app tiles, camera retry control, and full keyboard navigation.

### Changed
- Restored `HandGestureService.subscribers` directly while preserving `SubscribersManagementService`.
- Converted `VideoComponent`, `GestureFeedbackComponent`, `MovementTutorialComponent`, and `PoseTutorialComponent` to standalone components; retained `TensorflowWebGestureModule` as a lightweight compatibility wrapper.
- Replaced `peerDependencies` exact pins with version ranges (`@angular/core`, `@angular/common`, `rxjs`).

### Fixed
- Fixed bounding-box midpoint formula in `getMiddle()` (v1 added `topLeft` twice).
- Fixed missing initial image in `PoseTutorialComponent`.
- Tutorials move on only with the gesture they ask for.
- Fixed crash and memory leak in `SubscribersManagementService.unsubscribe()`.

### Removed
- Removed Nx, Nx Cloud, legacy `@tensorflow-models/handpose`, `@tensorflow/tfjs-*`, unused `handtrackjs`, untyped `fingerpose`, unattributed PNG icons, and third-party brand logos from the demo app.

## [1.1.2] - 2022

- Original undergraduate thesis release (Angular 12, Nx 12, `@tensorflow-models/handpose`, `fingerpose`).
