import {
  Component,
  EventEmitter,
  OnDestroy,
  Output,
  inject,
  signal,
} from '@angular/core';
import { HandGestureError } from '../../shared/types';
import { ImageService } from '../../services/images-service/images.service';
import { SubscribersManagementService } from '../../services/hand-service/subscribers-management.service';
import { GestureFeedbackComponent } from '../gesture-feedback/gesture-feedback.component';
import { VideoComponent } from '../gesture-recognition/video.component';

@Component({
  selector: 'tensorflow-web-gesture-movement-tutorial',
  standalone: true,
  imports: [VideoComponent, GestureFeedbackComponent],
  template: `
    <div class="twg-tutorial">
      <h2>Movement tutorial</h2>
      <p>Perform the highlighted movement to continue</p>
      <img
        class="twg-tutorial-icon"
        [src]="imageSignal()"
        [alt]="'Target movement: ' + currentStepName()"
      />
    </div>
    <div class="twg-video-feedback">
      <tensorflow-web-gesture-video
        class="twg-video"
        (videoReady)="videoReady.emit($event)"
        (cameraError)="cameraError.emit($event)"
      />
      <tensorflow-web-gesture-gesture-feedback class="twg-feedback" />
    </div>
  `,
  styles: `
    .twg-tutorial {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 20px;
      margin-bottom: 20px;
      background: #ffffff;
      color: #0f172a;
      border-radius: 16px;
    }

    .twg-tutorial-icon {
      width: 120px;
      height: 120px;
    }

    .twg-video-feedback {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 20px;
      padding: 20px;
      background: #ffffff;
      border-radius: 16px;
    }

    .twg-video {
      flex: 1 1 320px;
      max-width: 560px;
    }

    .twg-feedback {
      width: 140px;
    }
  `,
})
export class MovementTutorialComponent implements OnDestroy {
  public readonly imageService = inject(ImageService);
  public readonly subscribersManagementService = inject(
    SubscribersManagementService,
  );

  /** Pass this video to `HandGestureService.init()` to start recognition. */
  @Output() readonly videoReady = new EventEmitter<HTMLVideoElement>();
  @Output() readonly cameraError = new EventEmitter<HandGestureError>();

  readonly imageSignal = signal<string>('');
  readonly currentStepName = signal<string>('');

  public get image(): string {
    return this.imageSignal();
  }

  constructor() {
    this.startSubscriptions();
  }

  private startSubscriptions(): void {
    const subscribers =
      this.subscribersManagementService.getMovementSubscribersArray();
    if (subscribers.length === 0) {
      return;
    }

    const first = subscribers[0];
    this.currentStepName.set(first.name);
    this.imageSignal.set(
      this.imageService.getImageURL(this.imageService.imagesType[first.name]),
    );

    for (let i = 0; i < subscribers.length; i++) {
      const next = subscribers[(i + 1) % subscribers.length];
      this.subscribersManagementService.addSubscriber(
        this,
        subscribers[i].subscriber.subscribe(() => {
          if (this.currentStepName() !== subscribers[i].name) {
            return;
          }
          this.currentStepName.set(next.name);
          this.imageSignal.set(
            this.imageService.getImageURL(
              this.imageService.imagesType[next.name],
            ),
          );
        }),
      );
    }
  }

  public ngOnDestroy(): void {
    this.subscribersManagementService.unsubscribe(this);
  }
}
