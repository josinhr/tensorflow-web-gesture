import { Subject } from 'rxjs';
import { Gesture, HandLandmark } from '../../shared/types';
import { classifyHandPose } from './gesture-classifier';
import { GestureEstimation } from './hand-gesture.service';

interface FingerConfig {
  extended: boolean;
  xBase: number;
}

function buildFinger(cfg: FingerConfig): [HandLandmark, HandLandmark, HandLandmark, HandLandmark] {
  const { xBase, extended } = cfg;
  if (extended) {
    return [
      { x: xBase, y: 0.62, z: 0 }, // MCP
      { x: xBase, y: 0.48, z: 0 }, // PIP
      { x: xBase, y: 0.35, z: 0 }, // DIP
      { x: xBase, y: 0.22, z: 0 }, // TIP
    ];
  }
  // Curled toward palm/wrist
  return [
    { x: xBase, y: 0.62, z: 0 }, // MCP
    { x: xBase, y: 0.56, z: 0 }, // PIP
    { x: xBase, y: 0.64, z: 0 }, // DIP
    { x: xBase, y: 0.69, z: 0 }, // TIP
  ];
}

function buildHandLandmarks(opts: {
  thumbUp?: boolean;
  indexExtended?: boolean;
  middleExtended?: boolean;
  ringExtended?: boolean;
  pinkyExtended?: boolean;
}): HandLandmark[] {
  const wrist: HandLandmark = { x: 0.5, y: 0.88, z: 0 };

  const thumb: [HandLandmark, HandLandmark, HandLandmark, HandLandmark] =
    opts.thumbUp
      ? [
          { x: 0.42, y: 0.78, z: 0 }, // CMC
          { x: 0.38, y: 0.66, z: 0 }, // MCP
          { x: 0.37, y: 0.5, z: 0 }, // IP
          { x: 0.36, y: 0.32, z: 0 }, // TIP (pointing up above index MCP)
        ]
      : [
          { x: 0.43, y: 0.78, z: 0 }, // CMC
          { x: 0.46, y: 0.7, z: 0 }, // MCP
          { x: 0.5, y: 0.66, z: 0 }, // IP
          { x: 0.53, y: 0.68, z: 0 }, // TIP (tucked across palm)
        ];

  const index = buildFinger({ extended: !!opts.indexExtended, xBase: 0.44 });
  const middle = buildFinger({ extended: !!opts.middleExtended, xBase: 0.5 });
  const ring = buildFinger({ extended: !!opts.ringExtended, xBase: 0.56 });
  const pinky = buildFinger({ extended: !!opts.pinkyExtended, xBase: 0.62 });

  return [wrist, ...thumb, ...index, ...middle, ...ring, ...pinky];
}

describe('classifyHandPose', () => {
  it('recognizes thumbs_up', () => {
    const lm = buildHandLandmarks({ thumbUp: true });
    expect(classifyHandPose(lm)).toBe('thumbs_up');
  });

  it('recognizes one_finger', () => {
    const lm = buildHandLandmarks({ indexExtended: true });
    expect(classifyHandPose(lm)).toBe('one_finger');
  });

  it('recognizes victory', () => {
    const lm = buildHandLandmarks({ indexExtended: true, middleExtended: true });
    expect(classifyHandPose(lm)).toBe('victory');
  });

  it('recognizes cero (closed fist)', () => {
    const lm = buildHandLandmarks({});
    expect(classifyHandPose(lm)).toBe('cero');
  });

  it('returns none for an open palm (all fingers extended)', () => {
    const lm = buildHandLandmarks({
      indexExtended: true,
      middleExtended: true,
      ringExtended: true,
      pinkyExtended: true,
    });
    expect(classifyHandPose(lm)).toBe('none');
  });

  it('returns none when landmark array is incomplete', () => {
    expect(classifyHandPose([{ x: 0, y: 0, z: 0 }])).toBe('none');
  });
});

describe('GestureEstimation', () => {
  it('emits a pose once after holding past holdDurationMs and resets on change', () => {
    const estimator = new GestureEstimation(850);
    const subject = new Subject<Gesture>();
    const emitted: Gesture[] = [];
    subject.subscribe((g) => emitted.push(g));

    const thumbsUp = buildHandLandmarks({ thumbUp: true });
    const victory = buildHandLandmarks({ indexExtended: true, middleExtended: true });

    estimator.estimateGestures(thumbsUp, subject, 1000);
    estimator.estimateGestures(thumbsUp, subject, 1500);
    expect(emitted).toEqual([]);

    estimator.estimateGestures(thumbsUp, subject, 1900);
    expect(emitted).toEqual(['thumbs_up']);

    // Holding longer should not emit duplicates.
    estimator.estimateGestures(thumbsUp, subject, 2500);
    expect(emitted).toEqual(['thumbs_up']);

    // Switching pose restarts hold timer and emits the new gesture.
    estimator.estimateGestures(victory, subject, 3000);
    estimator.estimateGestures(victory, subject, 3900);
    expect(emitted).toEqual(['thumbs_up', 'victory']);
  });
});
