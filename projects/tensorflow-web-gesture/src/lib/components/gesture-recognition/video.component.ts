import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  PLATFORM_ID,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { HandGestureError } from '../../shared/types';
import { mapMediaDeviceError } from '../../shared/utils';

@Component({
  selector: 'tensorflow-web-gesture-video',
  standalone: true,
  template: `
    <div class="twg-video-container">
      <video
        #videoElement
        id="videoElement"
        autoplay
        playsinline
        [muted]="true"
        [attr.width]="width"
        [attr.height]="height"
      ></video>
      @if (error(); as err) {
        <p class="twg-video-error" role="alert">{{ err.message }}</p>
      }
    </div>
  `,
  styles: `
    .twg-video-container {
      position: relative;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      width: 100%;
    }

    video {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 16px;
      background: #0f172a;
      transform: scaleX(-1);
    }

    .twg-video-error {
      margin: 8px 0 0;
      padding: 8px 12px;
      border-radius: 8px;
      background: #7f1d1d;
      color: #fecaca;
      font-size: 0.875rem;
      text-align: center;
    }
  `,
})
export class VideoComponent implements AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('videoElement', { static: true })
  private readonly videoRef!: ElementRef<HTMLVideoElement>;

  @Input() width = 640;
  @Input() height = 480;
  @Input() autoStart = true;

  @Output() readonly videoReady = new EventEmitter<HTMLVideoElement>();
  @Output() readonly cameraError = new EventEmitter<HandGestureError>();

  readonly error = signal<HandGestureError | null>(null);

  private stream: MediaStream | null = null;
  private detachTrackListeners: (() => void) | null = null;
  private cameraSessionId = 0;
  private destroyed = false;

  public get videoElement(): HTMLVideoElement {
    return this.videoRef.nativeElement;
  }

  public ngAfterViewInit(): void {
    if (this.autoStart && isPlatformBrowser(this.platformId)) {
      void this.startCamera();
    }
  }

  public async startCamera(
    constraints: MediaStreamConstraints = { video: true, audio: false },
  ): Promise<void> {
    this.stopCamera();
    const sessionId = ++this.cameraSessionId;
    this.error.set(null);

    if (
      !isPlatformBrowser(this.platformId) ||
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      const err: HandGestureError = {
        code: 'UNSUPPORTED_BROWSER',
        message: 'This browser does not support webcam access (getUserMedia).',
      };
      this.error.set(err);
      this.cameraError.emit(err);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (this.destroyed || sessionId !== this.cameraSessionId) {
        this.releaseStream(stream);
        return;
      }

      this.stream = stream;
      this.attachTrackEndListeners(stream, sessionId);
      const vid = this.videoRef.nativeElement;
      vid.srcObject = stream;
      try {
        await vid.play();
      } catch {
        // Autoplay may already be active or handled by loadeddata.
      }

      if (this.destroyed || sessionId !== this.cameraSessionId) {
        // Whoever replaced this session already released its stream; stopping here would kill the new one.
        return;
      }

      this.videoReady.emit(vid);
    } catch (rawError: unknown) {
      if (this.destroyed || sessionId !== this.cameraSessionId) {
        return;
      }
      const mapped = mapMediaDeviceError(rawError);
      this.error.set(mapped);
      this.cameraError.emit(mapped);
    }
  }

  public stopCamera(): void {
    this.cameraSessionId++;

    if (this.detachTrackListeners) {
      this.detachTrackListeners();
      this.detachTrackListeners = null;
    }

    if (this.stream) {
      this.releaseStream(this.stream);
      this.stream = null;
    }

    if (this.videoRef?.nativeElement) {
      const vid = this.videoRef.nativeElement;
      const attached = vid.srcObject;
      if (attached && typeof (attached as MediaStream).getTracks === 'function') {
        this.releaseStream(attached as MediaStream);
      }
      if (typeof vid.pause === 'function') {
        try {
          vid.pause();
        } catch {
          // Ignore pause errors in non-media environments.
        }
      }
      vid.srcObject = null;
    }
  }

  public ngOnDestroy(): void {
    this.destroyed = true;
    this.stopCamera();
  }

  private attachTrackEndListeners(
    stream: MediaStream,
    sessionId: number,
  ): void {
    const tracks = stream.getVideoTracks();
    const onEnded = (): void => {
      if (this.destroyed || sessionId !== this.cameraSessionId) {
        return;
      }
      this.stopCamera();
      const err: HandGestureError = {
        code: 'CAMERA_DISCONNECTED',
        message: 'The camera was disconnected.',
      };
      this.error.set(err);
      this.cameraError.emit(err);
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

  private releaseStream(stream: MediaStream): void {
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }
}
