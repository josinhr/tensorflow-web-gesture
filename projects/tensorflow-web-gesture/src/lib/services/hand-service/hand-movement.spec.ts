import { Subject } from 'rxjs';
import { Direction, Rect } from '../../shared/types';
import { aroundCenter, getBoundingBox, getMiddle } from '../../shared/utils';
import { MovementEstimation } from './hand-movement.service';

function boxCenteredAt(cx: number, cy: number, half = 20): Rect {
  return {
    topLeft: [cx - half, cy - half],
    bottomRight: [cx + half, cy + half],
  };
}

describe('MovementEstimation & geometry utils', () => {
  it('computes the true midpoint of a bounding box', () => {
    expect(getMiddle({ topLeft: [100, 200], bottomRight: [300, 400] })).toEqual([
      200, 300,
    ]);
  });

  it('computes bounding box from normalized landmarks', () => {
    const box = getBoundingBox(
      [
        { x: 0.25, y: 0.5, z: 0 },
        { x: 0.75, y: 0.25, z: 0 },
      ],
      [640, 480],
    );
    expect(box).toEqual({
      topLeft: [160, 120],
      bottomRight: [480, 240],
    });
  });

  it('detects center region accurately', () => {
    expect(aroundCenter([320, 240], [640, 480])).toBe(true);
    expect(aroundCenter([40, 240], [640, 480])).toBe(false);
  });

  it('emits up, down, right, and left swipes when moving from center to edges within 1s', () => {
    const estimator = new MovementEstimation([640, 480], 1000);
    const swipe$ = new Subject<Direction>();
    const emitted: Direction[] = [];
    swipe$.subscribe((dir) => emitted.push(dir));

    // Up
    estimator.estimateHand(boxCenteredAt(320, 240), swipe$, 100);
    estimator.estimateHand(boxCenteredAt(320, 20), swipe$, 400);

    // Down
    estimator.estimateHand(boxCenteredAt(320, 240), swipe$, 1000);
    estimator.estimateHand(boxCenteredAt(320, 460), swipe$, 1300);

    // Right (mirrored camera: left edge of raw video)
    estimator.estimateHand(boxCenteredAt(320, 240), swipe$, 2000);
    estimator.estimateHand(boxCenteredAt(30, 240), swipe$, 2300);

    // Left (mirrored camera: right edge of raw video)
    estimator.estimateHand(boxCenteredAt(320, 240), swipe$, 3000);
    estimator.estimateHand(boxCenteredAt(610, 240), swipe$, 3300);

    expect(emitted).toEqual(['up', 'down', 'right', 'left']);
  });

  it('does not emit a swipe if movement exceeds swipeTimeoutMs', () => {
    const estimator = new MovementEstimation([640, 480], 1000);
    const swipe$ = new Subject<Direction>();
    const emitted: Direction[] = [];
    swipe$.subscribe((dir) => emitted.push(dir));

    estimator.estimateHand(boxCenteredAt(320, 240), swipe$, 100);
    estimator.estimateHand(boxCenteredAt(320, 20), swipe$, 1500);

    expect(emitted).toEqual([]);
  });

  it('does not emit a swipe without first passing through center', () => {
    const estimator = new MovementEstimation([640, 480], 1000);
    const swipe$ = new Subject<Direction>();
    const emitted: Direction[] = [];
    swipe$.subscribe((dir) => emitted.push(dir));

    estimator.estimateHand(boxCenteredAt(320, 20), swipe$, 200);
    expect(emitted).toEqual([]);
  });

  it('triggers swipes when a realistic-sized hand reaches the 20% edge margin and updates dimensions', () => {
    const estimator = new MovementEstimation([640, 480], 1000);
    estimator.updateDimensions([320, 240]);
    const swipe$ = new Subject<Direction>();
    const emitted: Direction[] = [];
    swipe$.subscribe((dir) => emitted.push(dir));

    // Realistic hand midpoint at ~15% and ~85% of a 320x240 frame
    estimator.estimateHand(boxCenteredAt(160, 120), swipe$, 100);
    estimator.estimateHand(boxCenteredAt(48, 120), swipe$, 400); // 15% -> right

    estimator.estimateHand(boxCenteredAt(160, 120), swipe$, 1000);
    estimator.estimateHand(boxCenteredAt(272, 120), swipe$, 1300); // 85% -> left

    estimator.estimateHand(boxCenteredAt(160, 120), swipe$, 2000);
    estimator.estimateHand(boxCenteredAt(160, 36), swipe$, 2300); // 15% -> up

    estimator.estimateHand(boxCenteredAt(160, 120), swipe$, 3000);
    estimator.estimateHand(boxCenteredAt(160, 204), swipe$, 3300); // 85% -> down

    expect(emitted).toEqual(['right', 'left', 'up', 'down']);
  });
});
