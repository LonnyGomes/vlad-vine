import { Spot } from './journey';
import { textWidth } from './lettering';

/** How a square thumbnail sits inside a frame, and where Bulbutin ends up in that frame. */
export interface Crop {
  /** `object-position`, in percent. */
  posX: number;
  posY: number;
  /** His centre and radius as fractions of the frame's width and height. Null if cropped out. */
  dot: { x: number; y: number; r: number } | null;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Crops a square photo to `ratio` (width / height) without cutting Bulbutin off. */
export function cropAround(spot: Spot | null, ratio: number): Crop {
  const visibleX = Math.min(1, ratio);
  const visibleY = Math.min(1, 1 / ratio);
  const start = (centre: number, visible: number) => clamp(centre - visible / 2, 0, 1 - visible);
  const left = start(spot?.x ?? 0.5, visibleX);
  const top = start(spot?.y ?? 0.5, visibleY);
  const percent = (offset: number, visible: number) =>
    visible < 1 ? (offset / (1 - visible)) * 100 : 50;

  let dot: Crop['dot'] = null;
  if (spot && spot.x >= 0 && spot.x <= 1 && spot.y >= 0 && spot.y <= 1) {
    dot = {
      x: (spot.x - left) / visibleX,
      y: (spot.y - top) / visibleY,
      r: spot.r / visibleX,
    };
  }
  return { posX: percent(left, visibleX), posY: percent(top, visibleY), dot };
}

/** Moves a spot measured on the square thumbnail onto the full photo. `r` is a share of width. */
export function spotInFullPhoto(spot: Spot, ratio: number): Spot {
  return ratio >= 1
    ? { x: 0.5 + (spot.x - 0.5) / ratio, y: spot.y, r: spot.r / ratio }
    : { x: spot.x, y: 0.5 + (spot.y - 0.5) * ratio, r: spot.r };
}

/**
 * Splits `count` photos into rows of frame ratios. Every row fills its width exactly, so there are
 * no holes, and neighbouring rows differ in height.
 */
export function photoRows(count: number, wide: boolean): number[][] {
  const pattern = wide ? [2, 3] : [1, 2];
  const shapes: Record<number, number[][]> = {
    1: [[1.08]],
    2: wide
      ? [
          [1.28, 0.86],
          [0.86, 1.28],
        ]
      : [
          [0.78, 0.98],
          [0.98, 0.78],
        ],
    3: [
      [0.84, 1.12, 0.84],
      [1.12, 0.84, 0.84],
    ],
  };
  const rows: number[][] = [];
  let left = count;
  while (left > 0) {
    let take = Math.min(left, pattern[rows.length % 2]);
    if (!wide && rows.length === 0 && left === 2) take = 2;
    if (wide && left - take === 1) take = take === 2 ? 3 : 2;
    const options = shapes[take];
    rows.push(options[Math.floor(rows.length / 2) % options.length]);
    left -= take;
  }
  return rows;
}

export interface Lettering {
  size: number;
  /** `font-stretch` percentage. */
  stretch: number;
}

/**
 * Fits a place name the way a sign painter does: keep the letters as tall as possible and squeeze
 * or stretch their width to suit the board.
 */
export function letterSign(text: string, width: number, maxSize: number, maxLines = 2): Lettering {
  const words = text.split(/\s+|(?<=-)/).filter(Boolean);
  const board = width * 0.985;
  for (let size = maxSize; size >= 22; size -= 2) {
    for (let stretch = 146; stretch >= 62; stretch -= 4) {
      const space = textWidth(' ', stretch) * size;
      let lines = 1;
      let used = 0;
      let fits = true;
      for (const word of words) {
        const length = textWidth(word, stretch) * size;
        if (length > board) {
          fits = false;
          break;
        }
        if (used && used + space + length > board) {
          lines++;
          used = length;
        } else {
          used += (used ? space : 0) + length;
        }
      }
      if (fits && lines <= maxLines) return { size, stretch };
    }
  }
  return { size: 22, stretch: 62 };
}

/**
 * The blue line's path from one distance to the next: rounded elbows for a real journey, a gentle
 * drift when the two places are close.
 */
export function linePath(fromX: number, toX: number, height: number, maxRadius: number): string {
  const dx = toX - fromX;
  const middle = height / 2;
  if (Math.abs(dx) < maxRadius * 2) {
    return `M${fromX} 0C${fromX} ${middle} ${toX} ${middle} ${toX} ${height}`;
  }
  const radius = Math.min(maxRadius, middle);
  const side = Math.sign(dx);
  return (
    `M${fromX} 0V${middle - radius}Q${fromX} ${middle} ${fromX + side * radius} ${middle}` +
    `H${toX - side * radius}Q${toX} ${middle} ${toX} ${middle + radius}V${height}`
  );
}

/**
 * Background size and position that fill a circle with his face. `fill` is how much of the
 * circle's radius his head should take, before the zoom hits the limit of a 600 px thumbnail.
 */
export function portraitCrop(
  spot: Spot | null,
  fill: number,
  maxZoom = 4,
): { size: string; position: string } {
  if (!spot || spot.x < 0) return { size: 'cover', position: '50% 50%' };
  const zoom = clamp(fill / spot.r, 1, maxZoom);
  const at = (centre: number) =>
    zoom === 1 ? 50 : clamp(((centre * zoom - 0.5) / (zoom - 1)) * 100, 0, 100);
  return { size: `${zoom * 100}%`, position: `${at(spot.x)}% ${at(spot.y)}%` };
}
