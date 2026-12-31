import { Injectable } from '@angular/core';
import { GestureImageKey } from '../../shared/types';

function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function badgeSvg(bg: string, fg: string, inner: string, label: string): string {
  return toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${label}">` +
      `<rect x="6" y="6" width="108" height="108" rx="24" fill="${bg}"/>` +
      `<g fill="none" stroke="${fg}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${inner}</g>` +
      `<text x="60" y="103" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="${fg}">${label}</text>` +
      `</svg>`,
  );
}

const BUILTIN_ICONS: Record<GestureImageKey, string> = {
  right: badgeSvg('#0f172a', '#38bdf8', '<path d="M30 56h56M64 34l22 22-22 22"/>', 'RIGHT'),
  left: badgeSvg('#0f172a', '#38bdf8', '<path d="M90 56H34M56 34L34 56l22 22"/>', 'LEFT'),
  up: badgeSvg('#0f172a', '#38bdf8', '<path d="M60 82V30M38 52l22-22 22 22"/>', 'UP'),
  down: badgeSvg('#0f172a', '#38bdf8', '<path d="M60 30v52M38 60l22 22 22-22"/>', 'DOWN'),
  ok: badgeSvg(
    '#064e3b',
    '#34d399',
    '<path d="M40 78V52h12l8-22c3 0 6 3 6 8v12h16c4 0 6 3 5 7l-4 17c-1 3-3 4-6 4H40z"/>',
    'OK',
  ),
  one: badgeSvg(
    '#312e81',
    '#a5b4fc',
    '<path d="M60 26v40M46 56v14c0 8 6 14 14 14s14-6 14-14V56"/>',
    'ONE',
  ),
  victory: badgeSvg(
    '#581c87',
    '#e879f9',
    '<path d="M48 28l8 36M72 28l-8 36M44 62v10c0 8 7 14 16 14s16-6 16-14V62"/>',
    'VICTORY',
  ),
  cero: badgeSvg(
    '#7c2d12',
    '#fdba74',
    '<rect x="38" y="38" width="44" height="40" rx="14"/><path d="M52 38v14M68 38v14"/>',
    'FIST',
  ),
  unknown: badgeSvg(
    '#1e293b',
    '#94a3b8',
    '<path d="M46 44a14 14 0 1 1 20 13c-4 2-6 5-6 10"/><circle cx="60" cy="79" r="2.5" fill="#94a3b8"/>',
    'READY',
  ),
};

@Injectable({ providedIn: 'root' })
export class ImageService {
  readonly imagesType: Readonly<Record<GestureImageKey, GestureImageKey>> = {
    right: 'right',
    one: 'one',
    cero: 'cero',
    up: 'up',
    down: 'down',
    left: 'left',
    ok: 'ok',
    victory: 'victory',
    unknown: 'unknown',
  };

  getImageURL(image: string): string {
    const key = image as GestureImageKey;
    return BUILTIN_ICONS[key] ?? BUILTIN_ICONS.unknown;
  }
}
