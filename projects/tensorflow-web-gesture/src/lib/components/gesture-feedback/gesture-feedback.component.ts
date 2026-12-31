import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ImageService } from '../../services/images-service/images.service';
import { SubscribersManagementService } from '../../services/hand-service/subscribers-management.service';

@Component({
  selector: 'tensorflow-web-gesture-gesture-feedback',
  standalone: true,
  template: `
    <img [src]="imageSignal()" [alt]="'Last gesture: ' + lastGestureLabel()" />
  `,
  styles: `
    :host {
      display: inline-block;
    }

    img {
      display: block;
      width: 100%;
      height: auto;
      max-width: 100%;
      max-height: 100%;
    }
  `,
})
export class GestureFeedbackComponent implements OnDestroy {
  private readonly imageService = inject(ImageService);
  private readonly subscribersManager = inject(SubscribersManagementService);

  readonly imageSignal = signal<string>(
    this.imageService.getImageURL(this.imageService.imagesType.unknown),
  );
  readonly lastGestureLabel = signal<string>('ready');

  public get image(): string {
    return this.imageSignal();
  }

  constructor() {
    const subscribersArray = this.subscribersManager.getAllSubscribersArray();

    for (const entry of subscribersArray) {
      this.subscribersManager.addSubscriber(
        this,
        entry.subscriber.subscribe(() => {
          this.imageSignal.set(
            this.imageService.getImageURL(
              this.imageService.imagesType[entry.name],
            ),
          );
          this.lastGestureLabel.set(entry.name);
        }),
      );
    }
  }

  public ngOnDestroy(): void {
    this.subscribersManager.unsubscribe(this);
  }
}
