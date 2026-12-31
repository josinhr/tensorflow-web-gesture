import { Component, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  GestureFeedbackComponent,
  HandGestureError,
  HandGestureService,
  HandGestureState,
  VideoComponent,
} from 'tensorflow-web-gesture';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, VideoComponent, GestureFeedbackComponent],
  template: `
    <div class="shell">
      <header class="topbar">
        <a routerLink="/" class="brand">
          <span class="brand-dot" aria-hidden="true"></span>
          <span>Smart TV Gesture Hub</span>
        </a>
        <div class="status-group">
          <span
            class="status-pill"
            [class.status-ready]="gestureState() === 'ready'"
            [class.status-error]="statusError() !== null"
            data-testid="gesture-status"
          >
            {{ statusText() }}
          </span>
          @if (statusError() !== null) {
            <button
              type="button"
              class="toggle-btn"
              (click)="retryCamera()"
              data-testid="retry-camera-btn"
            >
              Retry camera
            </button>
          }
          <button
            type="button"
            class="toggle-btn"
            (click)="toggleCameraDock()"
            [attr.aria-expanded]="dockVisible()"
          >
            {{ dockVisible() ? 'Hide camera' : 'Show camera' }}
          </button>
        </div>
      </header>

      <main class="content">
        <router-outlet />
      </main>

      <aside
        class="gesture-dock"
        [class.dock-hidden]="!dockVisible()"
        aria-label="Hand gesture camera and feedback"
      >
        <div class="dock-video">
          <tensorflow-web-gesture-video
            #gestureVideo
            [width]="320"
            [height]="240"
            (videoReady)="onVideoReady($event)"
            (cameraError)="onCameraError($event)"
          />
        </div>
        <div class="dock-feedback">
          <tensorflow-web-gesture-gesture-feedback />
          <span class="dock-caption" data-testid="last-event">
            {{ lastEvent() }}
          </span>
        </div>
      </aside>
    </div>
  `,
  styles: `
    .shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      padding-bottom: 180px;
    }

    .topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 24px;
      background: rgba(15, 29, 51, 0.85);
      border-bottom: 1px solid var(--border-subtle);
      backdrop-filter: blur(8px);
      position: sticky;
      top: 0;
      z-index: 20;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: var(--text-primary);
      text-decoration: none;
      font-weight: 700;
      font-size: 1.1rem;
      letter-spacing: -0.01em;
    }

    .brand-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--accent);
      box-shadow: 0 0 12px var(--accent);
    }

    .status-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }

    .status-pill {
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 600;
      background: rgba(148, 163, 184, 0.16);
      color: var(--text-muted);
      border: 1px solid var(--border-subtle);
    }

    .status-pill.status-ready {
      background: rgba(52, 211, 153, 0.16);
      color: #6ee7b7;
      border-color: rgba(52, 211, 153, 0.4);
    }

    .status-pill.status-error {
      background: rgba(248, 113, 113, 0.16);
      color: #fca5a5;
      border-color: rgba(248, 113, 113, 0.4);
    }

    .toggle-btn {
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-card);
      color: var(--text-primary);
      font-size: 0.82rem;
      font-weight: 600;
    }

    .toggle-btn:hover {
      border-color: var(--accent);
    }

    .content {
      flex: 1;
      width: 100%;
      max-width: 1280px;
      margin: 0 auto;
      padding: 20px 24px;
    }

    .gesture-dock {
      position: fixed;
      right: 16px;
      bottom: 14px;
      z-index: 30;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px;
      border-radius: 16px;
      background: rgba(15, 29, 51, 0.96);
      border: 1px solid var(--border-subtle);
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
      max-width: calc(100vw - 32px);
    }

    .gesture-dock.dock-hidden {
      opacity: 0;
      pointer-events: none;
      transform: translateY(16px);
    }

    .dock-video {
      width: 144px;
      flex-shrink: 0;
    }

    .dock-feedback {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      width: 76px;
    }

    .dock-caption {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      text-align: center;
    }

    @media (max-width: 640px) {
      .shell {
        padding-bottom: 132px;
      }

      .topbar {
        padding: 12px 16px;
      }

      .content {
        padding: 16px;
      }

      .gesture-dock {
        right: 12px;
        bottom: 12px;
        gap: 8px;
        padding: 8px;
        border-radius: 14px;
      }

      .dock-video {
        width: 108px;
      }

      .dock-feedback {
        width: 58px;
      }

      .dock-caption {
        font-size: 0.65rem;
      }
    }
  `,
})
export class AppComponent implements OnDestroy {
  readonly handGestureService = inject(HandGestureService);

  @ViewChild('gestureVideo')
  private readonly gestureVideo?: VideoComponent;

  readonly gestureState = signal<HandGestureState>('idle');
  readonly statusError = signal<HandGestureError | null>(null);
  readonly dockVisible = signal<boolean>(true);
  readonly lastEvent = signal<string>('Waiting');

  private readonly subs: Subscription[] = [];

  constructor() {
    this.subs.push(
      this.handGestureService.state$.subscribe((s) => this.gestureState.set(s)),
      this.handGestureService.error$.subscribe((err) => {
        if (err) {
          this.statusError.set(err);
        }
      }),
      this.handGestureService.subscribers.left$.subscribe(() =>
        this.lastEvent.set('left'),
      ),
      this.handGestureService.subscribers.right$.subscribe(() =>
        this.lastEvent.set('right'),
      ),
      this.handGestureService.subscribers.up$.subscribe(() =>
        this.lastEvent.set('up'),
      ),
      this.handGestureService.subscribers.down$.subscribe(() =>
        this.lastEvent.set('down'),
      ),
      this.handGestureService.subscribers.ok$.subscribe(() =>
        this.lastEvent.set('thumbs_up'),
      ),
      this.handGestureService.subscribers.victory$.subscribe(() =>
        this.lastEvent.set('victory'),
      ),
      this.handGestureService.subscribers.one$.subscribe(() =>
        this.lastEvent.set('one_finger'),
      ),
      this.handGestureService.subscribers.cero$.subscribe(() =>
        this.lastEvent.set('cero'),
      ),
    );
  }

  statusText(): string {
    const err = this.statusError();
    if (err) {
      return `Keyboard mode (${err.code.toLowerCase().replace(/_/g, ' ')})`;
    }
    switch (this.gestureState()) {
      case 'loading':
        return 'Loading hand model…';
      case 'ready':
        return 'Gestures active';
      case 'error':
        return 'Keyboard mode';
      default:
        return 'Starting camera…';
    }
  }

  async onVideoReady(video: HTMLVideoElement): Promise<void> {
    this.statusError.set(null);
    await this.handGestureService.init(video, {
      wasmPath: '/assets/mediapipe/wasm',
    });
  }

  retryCamera(): void {
    this.statusError.set(null);
    void this.gestureVideo?.startCamera();
  }

  onCameraError(err: HandGestureError): void {
    this.statusError.set(err);
  }

  toggleCameraDock(): void {
    this.dockVisible.update((v) => !v);
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
    this.handGestureService.stop();
  }
}
