import {
  Component,
  HostListener,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { HandGestureService } from 'tensorflow-web-gesture';
import { TV_APPS, TvAppTile } from '../../data/tv-apps';

@Component({
  selector: 'app-buttons-view',
  standalone: true,
  template: `
    <section class="launcher">
      <div class="launcher-header">
        <div>
          <h1>Channels &amp; Apps</h1>
          <p class="subtitle">
            Use Arrow keys or swipe gestures to highlight a tile, then press
            Enter or show Thumbs Up to launch.
          </p>
        </div>
        <button type="button" class="back-btn" (click)="goHome()">
          ← Welcome
        </button>
      </div>

      <div class="tiles-grid" role="list">
        @for (tile of applications; track tile.slug; let i = $index) {
          <button
            type="button"
            class="tile"
            [class.focused]="focusedIndex() === i"
            [style.background]="
              'linear-gradient(145deg, ' +
              tile.accentStart +
              ', ' +
              tile.accentEnd +
              ')'
            "
            [attr.aria-current]="focusedIndex() === i ? 'true' : null"
            [attr.data-testid]="'tile-' + tile.slug"
            (focus)="focusedIndex.set(i)"
            (mouseenter)="focusedIndex.set(i)"
            (click)="openApp(tile)"
          >
            <span class="tile-badge" aria-hidden="true">{{
              tile.initials
            }}</span>
            <span class="tile-name">{{ tile.name }}</span>
            <span class="tile-category">{{ tile.category }}</span>
          </button>
        }
      </div>
    </section>
  `,
  styles: `
    .launcher {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .launcher-header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
    }

    h1 {
      margin: 0;
      font-size: clamp(1.6rem, 3vw, 2.4rem);
      letter-spacing: -0.02em;
    }

    .subtitle {
      margin: 6px 0 0;
      color: var(--text-muted);
      font-size: 0.95rem;
    }

    .back-btn {
      padding: 8px 14px;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-weight: 600;
    }

    .back-btn:hover {
      border-color: var(--accent);
    }

    .tiles-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }

    .tile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-end;
      min-height: 124px;
      padding: 16px;
      border: 2px solid transparent;
      border-radius: 16px;
      color: #ffffff;
      text-align: left;
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28);
      transition:
        transform 0.16s ease,
        border-color 0.16s ease,
        box-shadow 0.16s ease;
    }

    .tile.focused {
      transform: translateY(-4px) scale(1.02);
      border-color: #ffffff;
      box-shadow:
        0 0 0 4px rgba(56, 189, 248, 0.65),
        0 18px 34px rgba(0, 0, 0, 0.45);
    }

    .tile-badge {
      position: absolute;
      top: 16px;
      right: 16px;
      padding: 6px 10px;
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.28);
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.04em;
    }

    .tile-name {
      font-size: 1.35rem;
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .tile-category {
      margin-top: 4px;
      font-size: 0.85rem;
      opacity: 0.88;
    }

    @media (max-width: 1024px) {
      .tiles-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 640px) {
      .tiles-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }

      .tile {
        min-height: 120px;
        padding: 14px;
      }

      .tile-name {
        font-size: 1.05rem;
      }
    }
  `,
})
export class ButtonsViewComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly handGestureService = inject(HandGestureService);
  private readonly subs: Subscription[] = [];

  readonly applications: readonly TvAppTile[] = TV_APPS;
  readonly focusedIndex = signal<number>(0);

  constructor() {
    this.subs.push(
      this.handGestureService.subscribers.right$.subscribe(() =>
        this.moveFocus(1),
      ),
      this.handGestureService.subscribers.left$.subscribe(() =>
        this.moveFocus(-1),
      ),
      this.handGestureService.subscribers.down$.subscribe(() =>
        this.moveFocus(this.getGridColumns()),
      ),
      this.handGestureService.subscribers.up$.subscribe(() =>
        this.moveFocus(-this.getGridColumns()),
      ),
      this.handGestureService.subscribers.ok$.subscribe(() =>
        this.openFocused(),
      ),
    );
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        this.moveFocus(1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        this.moveFocus(-1);
        break;
      case 'ArrowDown':
        event.preventDefault();
        this.moveFocus(this.getGridColumns());
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveFocus(-this.getGridColumns());
        break;
      case 'Enter': {
        const target = event.target as HTMLElement | null;
        if (target?.tagName === 'BUTTON' || target?.tagName === 'A') {
          return;
        }
        event.preventDefault();
        this.openFocused();
        break;
      }
      case 'Escape':
      case 'Backspace':
        event.preventDefault();
        void this.goHome();
        break;
    }
  }

  moveFocus(delta: number): void {
    const count = this.applications.length;
    this.focusedIndex.update((idx) => (idx + delta + count) % count);
  }

  openFocused(): void {
    const tile = this.applications[this.focusedIndex()];
    if (tile) {
      void this.openApp(tile);
    }
  }

  openApp(tile: TvAppTile): Promise<boolean> {
    return this.router.navigate(['/app', tile.slug]);
  }

  goHome(): Promise<boolean> {
    return this.router.navigate(['/']);
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }

  private getGridColumns(): number {
    if (typeof window === 'undefined') {
      return 4;
    }
    if (window.innerWidth <= 640) {
      return 2;
    }
    if (window.innerWidth <= 1024) {
      return 3;
    }
    return 4;
  }
}
