import { Subject } from 'rxjs';
import { Gesture, HandLandmark } from '../../shared/types';
import { classifyHandPose } from './gesture-classifier';

export class GestureEstimation {
  private lastGestureTimestamp = -1;
  private lastGesture: Gesture = 'none';
  private emitGesture = true;

  constructor(private readonly holdDurationMs = 850) {}

  estimateGestures(
    landmarks: readonly HandLandmark[],
    emitPoint: Subject<Gesture>,
    now: number = Date.now(),
    aspectWidth = 1,
    aspectHeight = 1,
  ): Gesture {
    const detected = classifyHandPose(landmarks, aspectWidth, aspectHeight);

    if (detected === 'none') {
      this.lastGesture = 'none';
      this.lastGestureTimestamp = -1;
      this.emitGesture = true;
      return 'none';
    }

    if (this.lastGesture !== detected) {
      this.lastGesture = detected;
      this.lastGestureTimestamp = now;
      this.emitGesture = true;
    } else if (
      this.emitGesture &&
      now - this.lastGestureTimestamp > this.holdDurationMs
    ) {
      emitPoint.next(detected);
      this.emitGesture = false;
    }

    return detected;
  }

  reset(): void {
    this.lastGestureTimestamp = -1;
    this.lastGesture = 'none';
    this.emitGesture = true;
  }
}
