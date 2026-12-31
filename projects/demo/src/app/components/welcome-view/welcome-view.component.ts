import { Component, HostListener, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { HandGestureService } from 'tensorflow-web-gesture';

@Component({
  selector: 'app-welcome-view',
  standalone: true,
  template: `
    <section class="welcome">
      <p class="eyebrow">Hands-free Smart TV interface</p>
      <h1>Control your screen with hand gestures or keyboard</h1>
      <p class="lead">
        All computer vision runs locally in your browser — camera frames never
        leave your device. Show a thumbs-up pose or press Enter to open the app
        launcher.
      </p>

      <div class="actions">
        <button
          type="button"
          class="primary-btn"
          (click)="start()"
          data-testid="start-btn"
        >
          Open App Launcher
        </button>
      </div>

      <div class="hints" aria-label="Controls overview">
        <div class="hint-card">
          <span class="hint-key">Thumbs Up / Enter</span>
          <span class="hint-desc">Start &amp; open focused channel</span>
        </div>
        <div class="hint-card">
          <span class="hint-key">Swipe / Arrow Keys</span>
          <span class="hint-desc">Move across app tiles</span>
        </div>
        <div class="hint-card">
          <span class="hint-key">Swipe Left / Esc</span>
          <span class="hint-desc">Return to previous screen</span>
        </div>
      </div>
    </section>
  `,
  styles: `
    .welcome {
      max-width: 780px;
      margin: 4vh auto 0;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }

    .eyebrow {
      margin: 0;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.14);
      color: var(--accent);
      font-size: 0.85rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    h1 {
      margin: 0;
      font-size: clamp(2rem, 4.5vw, 3.3rem);
      line-height: 1.12;
      letter-spacing: -0.025em;
    }

    .lead {
      margin: 0;
      max-width: 60ch;
      color: var(--text-muted);
      font-size: clamp(1rem, 1.8vw, 1.15rem);
    }

    .actions {
      margin-top: 8px;
    }

    .primary-btn {
      padding: 15px 34px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, var(--accent), var(--accent-strong));
      color: #04111d;
      font-size: 1.05rem;
      font-weight: 800;
      box-shadow: 0 12px 28px rgba(14, 165, 233, 0.35);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }

    .primary-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 16px 32px rgba(14, 165, 233, 0.45);
    }

    .hints {
      width: 100%;
      margin-top: 24px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 14px;
    }

    .hint-card {
      padding: 16px;
      border-radius: 14px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .hint-key {
      font-weight: 700;
      color: var(--text-primary);
      font-size: 0.95rem;
    }

    .hint-desc {
      color: var(--text-muted);
      font-size: 0.85rem;
    }
  `,
})
export class WelcomeViewComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly handGestureService = inject(HandGestureService);
  private readonly subs: Subscription[] = [];

  constructor() {
    this.subs.push(
      this.handGestureService.subscribers.ok$.subscribe(() => {
        void this.start();
      }),
    );
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'BUTTON' || target?.tagName === 'A') {
        return;
      }
      event.preventDefault();
      void this.start();
    }
  }

  start(): Promise<boolean> {
    return this.router.navigate(['/buttons']);
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }
}
