import { Subject } from 'rxjs';
import { Direction, Rect, Size } from '../../shared/types';
import { aroundCenter, getMiddle } from '../../shared/utils';

const EDGE_MIN_RATIO = 0.2;
const EDGE_MAX_RATIO = 0.8;

export class MovementEstimation {
  private initialTimestamp = -1;
  private initiated = false;
  private dimensions: Size;

  constructor(
    dimensions: Size,
    private readonly swipeTimeoutMs = 1000,
  ) {
    this.dimensions = dimensions;
  }

  updateDimensions(dimensions: Size): void {
    this.dimensions = dimensions;
  }

  estimateHand(
    rect: Rect,
    emitPoint: Subject<Direction>,
    now: number = Date.now(),
  ): Direction {
    const middle = getMiddle(rect);

    if (aroundCenter(middle, this.dimensions)) {
      this.initialTimestamp = now;
      this.initiated = true;
      return 'none';
    }

    if (!this.initiated || now - this.initialTimestamp >= this.swipeTimeoutMs) {
      return 'none';
    }

    const [width, height] = this.dimensions;

    if (middle[1] < height * EDGE_MIN_RATIO) {
      emitPoint.next('up');
      this.initiated = false;
      return 'up';
    }

    if (middle[1] > height * EDGE_MAX_RATIO) {
      emitPoint.next('down');
      this.initiated = false;
      return 'down';
    }

    // Mirrored webcam feed: left edge of raw camera frame corresponds to user moving right.
    if (middle[0] < width * EDGE_MIN_RATIO) {
      emitPoint.next('right');
      this.initiated = false;
      return 'right';
    }

    if (middle[0] > width * EDGE_MAX_RATIO) {
      emitPoint.next('left');
      this.initiated = false;
      return 'left';
    }

    return 'none';
  }

  reset(): void {
    this.initialTimestamp = -1;
    this.initiated = false;
  }
}
