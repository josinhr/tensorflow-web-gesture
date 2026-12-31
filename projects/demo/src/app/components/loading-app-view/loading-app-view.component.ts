import { Location } from '@angular/common';
import { Component, HostListener, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { HandGestureService } from 'tensorflow-web-gesture';
import { TV_APPS, TvAppTile } from '../../data/tv-apps';

@Component({
  selector: 'app-loading-app-view',
  standalone: true,
  template: `
    <section class="loading-view">
      @if (tile) {
        <div
          class="hero-tile"
          [style.background]="
            'linear-gradient(145deg, ' +
            tile.accentStart +
            ', ' +
            tile.accentEnd +
            ')'
          "
        >
          <span class="hero-initials">{{ tile.initials }}</span>
          <h1>{{ tile.name }}</h1>
          <p>{{ tile.category }}</p>
        </div>
      } @else {
        <h1>Opening {{ slug }}</h1>
      }

      <div class="spinner" role="status" aria-label="Launching app"></div>
      <p class="status-copy">
        Launching channel… Swipe left or press Escape to return.
      </p>

      <button
        type="button"
        class="back-btn"
        (click)="goBack()"
        data-testid="back-btn"
      >
        ← Back to Channels
      </button>
    </section>
  `,
  styles: `
    .loading-view {
      max-width: 480px;
      margin: 4vh auto 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
      text-align: center;
    }

    .hero-tile {
      width: 100%;
      padding: 36px 24px;
      border-radius: 22px;
      color: #ffffff;
      box-shadow: 0 20px 44px rgba(0, 0, 0, 0.42);
    }

    .hero-initials {
      display: inline-block;
      padding: 8px 14px;
      border-radius: 12px;
      background: rgba(0, 0, 0, 0.28);
      font-weight: 800;
      font-size: 1rem;
      margin-bottom: 12px;
    }

    h1 {
      margin: 0;
      font-size: 2.2rem;
    }

    .hero-tile p {
      margin: 6px 0 0;
      opacity: 0.9;
    }

    .spinner {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      border: 4px solid rgba(56, 189, 248, 0.22);
      border-top-color: var(--accent);
      animation: spin 0.9s linear infinite;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    .status-copy {
      margin: 0;
      color: var(--text-muted);
    }

    .back-btn {
      padding: 12px 24px;
      border-radius: 12px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-card);
      color: var(--text-primary);
      font-weight: 700;
    }

    .back-btn:hover {
      border-color: var(--accent);
    }
  `,
})
export class LoadingAppViewComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly handGestureService = inject(HandGestureService);
  private readonly location = inject(Location);
  private readonly subs: Subscription[] = [];

  readonly slug: string =
    this.route.snapshot.paramMap.get('appName') ?? 'channel';
  readonly tile: TvAppTile | undefined = TV_APPS.find(
    (item) => item.slug === this.slug,
  );

  constructor() {
    this.subs.push(
      this.handGestureService.subscribers.left$.subscribe(() => {
        this.goBack();
      }),
    );
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      this.goBack();
    }
  }

  goBack(): void {
    this.location.back();
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }
}
