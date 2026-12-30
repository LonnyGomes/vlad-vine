import { makePhoto } from '../../testing/photos';
import { photosBounds } from './bounds';

describe('photosBounds', () => {
  const at = (longitude: number, latitude: number) =>
    makePhoto('2024-05-01T12:00:00', { longitude, latitude });

  it('wraps all photos', () => {
    expect(photosBounds([at(2, 48), at(4, 51), at(3, 45)])).toEqual([
      [2, 45],
      [4, 51],
    ]);
  });

  it('has no box for no photos, or for photos on both sides of the globe', () => {
    expect(photosBounds([])).toBeUndefined();
    expect(photosBounds([at(-77, 39), at(116, -9)])).toBeUndefined();
  });
});
