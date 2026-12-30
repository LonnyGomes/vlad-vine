import { greatCircle, routeLegs } from './map-style';

describe('map route', () => {
  const washington = [-77, 38.9];
  const paris = [2.35, 48.86];
  const singapore = [103.8, 1.35];

  it('should start and end where the leg does', () => {
    const line = greatCircle(washington, paris);
    expect(line[0][0]).toBeCloseTo(washington[0]);
    expect(line.at(-1)![1]).toBeCloseTo(paris[1]);
    expect(Math.max(...line.map(([, lat]) => lat))).toBeGreaterThan(paris[1]);
  });

  it('should keep polar routes off the pole', () => {
    const line = greatCircle(washington, singapore);
    expect(Math.max(...line.map(([, lat]) => lat))).toBeLessThanOrEqual(75);
    expect(line.at(-1)![1]).toBeCloseTo(singapore[1]);
  });

  it('should never jump across the date line', () => {
    const line = greatCircle([-122.3, 47.6], [116.3, -8.9]);
    for (let i = 1; i < line.length; i++) {
      expect(Math.abs(line[i][0] - line[i - 1][0])).toBeLessThan(180);
    }
  });

  it('should skip legs that go nowhere', () => {
    expect(routeLegs([washington, washington, paris]).features.length).toBe(1);
  });
});
