import { NgModule } from '@angular/core';
import { GestureFeedbackComponent } from './components/gesture-feedback/gesture-feedback.component';
import { VideoComponent } from './components/gesture-recognition/video.component';
import { MovementTutorialComponent } from './components/movement-tutorial/movement-tutorial.component';
import { PoseTutorialComponent } from './components/pose-tutorial/pose-tutorial.component';

@NgModule({
  imports: [
    VideoComponent,
    GestureFeedbackComponent,
    MovementTutorialComponent,
    PoseTutorialComponent,
  ],
  exports: [
    VideoComponent,
    GestureFeedbackComponent,
    MovementTutorialComponent,
    PoseTutorialComponent,
  ],
})
export class TensorflowWebGestureModule {}
