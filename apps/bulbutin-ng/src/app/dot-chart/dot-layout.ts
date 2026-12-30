import type { Options, PointOptionsObject, SeriesScatterOptions } from 'highcharts';
import { ImageResult } from 'parse-photos';

export interface ChartTheme {
  blue: string;
  page: string;
  ink: string;
  inkSoft: string;
  rule: string;
  font: string;
}

/** Builds the options for one chart at a given width. */
export type ChartBuilder = (width: number, theme: ChartTheme) => Options;

export interface DotGroup {
  label: string;
  note?: string;
  images: ImageResult[];
}

/** Counts photos per key, largest group first. Ties keep the order of the feed. */
export function groupImages(
  images: readonly ImageResult[],
  key: (image: ImageResult) => string | null,
): { key: string; images: ImageResult[] }[] {
  const groups = new Map<string, ImageResult[]>();
  for (const image of images) {
    const name = key(image);
    if (name === null) continue;
    const group = groups.get(name);
    if (group) group.push(image);
    else groups.set(name, [image]);
  }
  return [...groups]
    .map(([name, members]) => ({ key: name, images: members }))
    .sort((a, b) => b.images.length - a.images.length);
}

export const dot = (image: ImageResult, x: number, y: number): PointOptionsObject => ({
  x,
  y,
  custom: { id: image.id },
});

const LABEL_HEIGHT = 27;
const GROUP_GAP = 17;

/**
 * Lays groups out as lines of dots, one dot per photo, wrapping when a line is full. The axes are
 * plain pixels, so every chart built this way shares one dot size and one spacing.
 */
export function groupedDots(
  groups: readonly DotGroup[],
  width: number,
  theme: ChartTheme,
): Options {
  const pitch = width < 420 ? 17 : 20;
  const radius = pitch * 0.42;
  const perLine = Math.max(1, Math.floor(width / pitch));
  const points: PointOptionsObject[] = [];
  const labels: PointOptionsObject[] = [];

  let y = 0;
  for (const group of groups) {
    labels.push({
      x: 0,
      y: y + LABEL_HEIGHT / 2 - 2,
      name: `${group.label}`,
      custom: { count: group.images.length, note: group.note ?? '' },
    });
    y += LABEL_HEIGHT;
    group.images.forEach((image, index) => {
      points.push(
        dot(
          image,
          (index % perLine) * pitch + pitch / 2,
          y + Math.floor(index / perLine) * pitch + pitch / 2,
        ),
      );
    });
    y += Math.ceil(group.images.length / perLine) * pitch + GROUP_GAP;
  }

  return {
    chart: { height: y, margin: 0, spacing: [0, 0, 0, 0] },
    xAxis: { min: 0, max: width, visible: false, startOnTick: false, endOnTick: false },
    yAxis: { min: 0, max: y, visible: false, reversed: true, startOnTick: false, endOnTick: false },
    series: [
      {
        type: 'scatter',
        name: 'Labels',
        data: labels,
        marker: { enabled: false },
        enableMouseTracking: false,
        accessibility: { enabled: false },
        dataLabels: {
          enabled: true,
          align: 'left',
          verticalAlign: 'middle',
          x: 0,
          y: 0,
          padding: 0,
          crop: false,
          overflow: 'allow',
          allowOverlap: true,
          format:
            '{point.name}  <span style="font-weight:850">{point.custom.count}</span>' +
            `<span style="color:${theme.inkSoft}">{point.custom.note}</span>`,
          style: { fontSize: '16px', fontWeight: '600', textOutline: 'none', color: theme.ink },
        },
      } as SeriesScatterOptions,
      { type: 'scatter', name: 'Photos', data: points, marker: { radius } },
    ],
  };
}

/** Positions for `count` dots packed around the middle of one cell. */
export function packDots(count: number, perRow: number, pitch: number): [number, number][] {
  const rows = Math.ceil(count / perRow);
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    return [((index % perRow) - (inRow - 1) / 2) * pitch, (row - (rows - 1) / 2) * pitch] as [
      number,
      number,
    ];
  });
}
