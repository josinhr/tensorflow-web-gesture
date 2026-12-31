import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, expect, test } from '@playwright/test';

const FIXTURES_DIR = path.resolve(process.cwd(), 'e2e/fixtures');

function fixturePath(name: string): string {
  return path.join(FIXTURES_DIR, name);
}

/**
 * Generates a temporary moving-hand Y4M video from `one-finger.y4m` (240x180 YUV420p)
 * by downsampling the hand frame 2x to 120x90 and translating it from center to an edge.
 * Runs in pure Node.js so no external ffmpeg binary is required.
 */
function createSwipeFixture(
  direction: 'right' | 'left' | 'up' | 'down',
): string {
  const src = fs.readFileSync(fixturePath('one-finger.y4m'));
  const frameTag = Buffer.from('FRAME\n');
  const firstFrameIdx = src.indexOf(frameTag);
  if (firstFrameIdx === -1) {
    throw new Error('Invalid Y4M fixture: missing FRAME marker');
  }

  const W = 240;
  const H = 180;
  const ySize = W * H;
  const uvW = W / 2;
  const uvH = H / 2;
  const uvSize = uvW * uvH;
  const dataStart = firstFrameIdx + frameTag.length;

  const srcY = src.subarray(dataStart, dataStart + ySize);
  const srcU = src.subarray(dataStart + ySize, dataStart + ySize + uvSize);
  const srcV = src.subarray(
    dataStart + ySize + uvSize,
    dataStart + ySize + uvSize * 2,
  );

  // Sample uniform background color from top-left corner pixel
  const bgY = srcY[2 * W + 2];
  const bgU = srcU[uvW + 1];
  const bgV = srcV[uvW + 1];

  // Downsample 2x to 120x90 hand sprite
  const sW = W / 2;
  const sH = H / 2;
  const sUvW = sW / 2;
  const sUvH = sH / 2;
  const spriteY = Buffer.alloc(sW * sH);
  const spriteU = Buffer.alloc(sUvW * sUvH);
  const spriteV = Buffer.alloc(sUvW * sUvH);

  for (let y = 0; y < sH; y++) {
    for (let x = 0; x < sW; x++) {
      spriteY[y * sW + x] = srcY[y * 2 * W + x * 2];
    }
  }
  for (let y = 0; y < sUvH; y++) {
    for (let x = 0; x < sUvW; x++) {
      spriteU[y * sUvW + x] = srcU[y * 2 * uvW + x * 2];
      spriteV[y * sUvW + x] = srcV[y * 2 * uvW + x * 2];
    }
  }

  // Raw video target coordinates (mirrored webcam: left raw edge = user moving right)
  const startX = 60;
  const startY = 45;
  const targets: Record<'right' | 'left' | 'up' | 'down', [number, number]> = {
    right: [-28, 45],
    left: [148, 45],
    up: [60, -24],
    down: [60, 114],
  };
  const [endX, endY] = targets[direction];

  const header = Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`);
  const chunks: Buffer[] = [header];
  const totalFrames = 14;

  for (let f = 0; f < totalFrames; f++) {
    // Hold center (frames 0..4), slide quickly (frames 5..9 -> 500 ms), hold edge (10..13)
    let t = 0;
    if (f >= 5 && f <= 9) {
      t = (f - 4) / 5;
    } else if (f > 9) {
      t = 1;
    }

    // Align offsets to even coordinates for YUV420p chroma alignment
    const ox = Math.round((startX + (endX - startX) * t) / 2) * 2;
    const oy = Math.round((startY + (endY - startY) * t) / 2) * 2;

    const frameY = Buffer.alloc(ySize, bgY);
    const frameU = Buffer.alloc(uvSize, bgU);
    const frameV = Buffer.alloc(uvSize, bgV);

    for (let y = 0; y < sH; y++) {
      const dy = oy + y;
      if (dy < 0 || dy >= H) continue;
      for (let x = 0; x < sW; x++) {
        const dx = ox + x;
        if (dx < 0 || dx >= W) continue;
        frameY[dy * W + dx] = spriteY[y * sW + x];
      }
    }

    const uvOx = ox / 2;
    const uvOy = oy / 2;
    for (let y = 0; y < sUvH; y++) {
      const dy = uvOy + y;
      if (dy < 0 || dy >= uvH) continue;
      for (let x = 0; x < sUvW; x++) {
        const dx = uvOx + x;
        if (dx < 0 || dx >= uvW) continue;
        frameU[dy * uvW + dx] = spriteU[y * sUvW + x];
        frameV[dy * uvW + dx] = spriteV[y * sUvW + x];
      }
    }

    chunks.push(frameTag, frameY, frameU, frameV);
  }

  const outFile = path.join(
    os.tmpdir(),
    `twg-e2e-move-${direction}-${process.pid}.y4m`,
  );
  fs.writeFileSync(outFile, Buffer.concat(chunks));
  return outFile;
}

async function launchWithFakeVideo(y4mFile: string) {
  return chromium.launch({
    headless: true,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-video-capture=${y4mFile}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}

test('uses a MediaPipe version that sends no usage metrics', () => {
  const bundle = fs.readFileSync(
    'node_modules/@mediapipe/tasks-vision/vision_bundle.mjs',
    'utf8',
  );
  expect(bundle).not.toMatch(/odml\.pa\.googleapis\.com|\/v1\/log/);
});

test('recognizes thumbs_up from hand-only webcam stream and navigates welcome -> buttons', async ({
  baseURL,
}) => {
  const browser = await launchWithFakeVideo(fixturePath('thumbs-up.y4m'));

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      permissions: ['camera'],
    });
    const page = await context.newPage();

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(baseURL ?? 'http://127.0.0.1:4321');

    await expect(page.getByTestId('gesture-status')).toHaveText(
      'Gestures active',
      { timeout: 25_000 },
    );

    await expect(page.getByTestId('last-event')).toHaveText('thumbs_up', {
      timeout: 15_000,
    });
    await expect(page).toHaveURL(/\/buttons$/);

    expect(pageErrors).toEqual([]);
  } finally {
    await browser.close();
  }
});

for (const pose of [
  { file: 'one-finger.y4m', expected: 'one_finger' },
  { file: 'victory.y4m', expected: 'victory' },
  { file: 'cero.y4m', expected: 'cero' },
]) {
  test(`recognizes static pose ${pose.expected} from real hand photo in Chromium`, async ({
    baseURL,
  }) => {
    const browser = await launchWithFakeVideo(fixturePath(pose.file));

    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        permissions: ['camera'],
      });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.goto(`${baseURL ?? 'http://127.0.0.1:4321'}/buttons`);
      await expect(page.getByTestId('gesture-status')).toHaveText(
        'Gestures active',
        { timeout: 25_000 },
      );
      await expect(page.getByTestId('last-event')).toHaveText(pose.expected, {
        timeout: 15_000,
      });

      expect(pageErrors).toEqual([]);
    } finally {
      await browser.close();
    }
  });
}

for (const dir of ['right', 'left', 'up', 'down'] as const) {
  test(`recognizes ${dir} movement from moving hand video in Chromium`, async ({
    baseURL,
  }) => {
    const swipeFile = createSwipeFixture(dir);
    const browser = await launchWithFakeVideo(swipeFile);

    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        permissions: ['camera'],
      });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.goto(`${baseURL ?? 'http://127.0.0.1:4321'}/buttons`);
      await expect(page.getByTestId('gesture-status')).toHaveText(
        'Gestures active',
        { timeout: 25_000 },
      );
      await expect(page.getByTestId('last-event')).toHaveText(dir, {
        timeout: 15_000,
      });

      expect(pageErrors).toEqual([]);
    } finally {
      await browser.close();
      fs.rmSync(swipeFile, { force: true });
    }
  });
}

test('recovers cleanly when camera permission is denied and then retried', async ({
  baseURL,
}) => {
  const browser = await launchWithFakeVideo(fixturePath('thumbs-up.y4m'));

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      permissions: ['camera'],
    });
    const page = await context.newPage();

    // Reject first getUserMedia call to simulate permission denial, allow on retry.
    await page.addInitScript(() => {
      const orig = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      let first = true;
      navigator.mediaDevices.getUserMedia = (constraints) => {
        if (first) {
          first = false;
          return Promise.reject(
            new DOMException('Permission denied', 'NotAllowedError'),
          );
        }
        return orig(constraints);
      };
    });

    await page.goto(`${baseURL ?? 'http://127.0.0.1:4321'}/buttons`);
    await expect(page.getByTestId('gesture-status')).toContainText(
      'permission denied',
      { timeout: 10_000 },
    );
    await expect(page.getByTestId('retry-camera-btn')).toBeVisible();

    await page.getByTestId('retry-camera-btn').click();
    await expect(page.getByTestId('gesture-status')).toHaveText(
      'Gestures active',
      { timeout: 25_000 },
    );

    // Simulate camera disconnection mid-session -> status updates and stream detaches cleanly
    await page.evaluate(() => {
      const video = document.getElementById(
        'videoElement',
      ) as HTMLVideoElement | null;
      const stream = video?.srcObject as MediaStream | null;
      const track = stream?.getVideoTracks()[0];
      track?.dispatchEvent(new Event('ended'));
    });

    await expect(page.getByTestId('gesture-status')).toContainText(
      'camera disconnected',
      { timeout: 10_000 },
    );
    const srcObjectAfterDisconnect = await page.evaluate(() => {
      const video = document.getElementById(
        'videoElement',
      ) as HTMLVideoElement | null;
      return video?.srcObject ?? null;
    });
    expect(srcObjectAfterDisconnect).toBeNull();

    // Retry reconnects after camera comes back
    await page.getByTestId('retry-camera-btn').click();
    await expect(page.getByTestId('gesture-status')).toHaveText(
      'Gestures active',
      { timeout: 25_000 },
    );
  } finally {
    await browser.close();
  }
});

test('supports keyboard navigation and responsive layout across views', async ({
  baseURL,
}) => {
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    await page.goto(`${baseURL ?? 'http://127.0.0.1:4321'}/buttons`);
    await expect(page.getByTestId('tile-streamix')).toHaveClass(/focused/);

    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('tile-cinenova')).toHaveClass(/focused/);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/app\/cinenova$/);
    await expect(page.getByRole('heading', { name: 'CineNova' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/buttons$/);
  } finally {
    await browser.close();
  }
});
