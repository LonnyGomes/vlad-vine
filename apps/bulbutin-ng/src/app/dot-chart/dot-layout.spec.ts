import type { SeriesScatterOptions } from 'highcharts';
import { ImageResult } from 'parse-photos';
import { ChartTheme, groupImages, groupedDots, packDots } from './dot-layout';

const images = ['b', 'a', 'a', 'c', 'a'].map((model, id) => ({ id, model }) as ImageResult);
const theme = {} as ChartTheme;

describe('dot layout', () => {
  it('should group photos, largest first, and skip what has no key', () => {
    const groups = groupImages(images, (image) => (image.model === 'c' ? null : image.model));
    expect(groups.map((group) => [group.key, group.images.length])).toEqual([
      ['a', 3],
      ['b', 1],
    ]);
  });

  it('should draw one dot per photo and wrap inside the width', () => {
    const many = Array.from({ length: 50 }, (_, id) => ({ id }) as ImageResult);
    const options = groupedDots([{ label: 'United States', images: many }], 200, theme);
    const dots = (options.series![1] as SeriesScatterOptions).data as { x: number; y: number }[];
    expect(dots.length).toBe(50);
    expect(Math.max(...dots.map((point) => point.x))).toBeLessThanOrEqual(200);
    expect(new Set(dots.map((point) => `${point.x},${point.y}`)).size).toBe(50);
  });

  it('should centre packed dots on their cell', () => {
    const offsets = packDots(5, 3, 10);
    const sum = (axis: 0 | 1) => offsets.reduce((total, offset) => total + offset[axis], 0);
    expect(sum(0)).toBeCloseTo(0);
    expect(offsets.length).toBe(5);
  });
});
