import { Photo } from '../services/photo';

type Bounds = [[west: number, south: number], [east: number, north: number]];

/** The box around the photos, or nothing when they are too spread out to fit one side of a globe. */
export function photosBounds(photos: Photo[]): Bounds | undefined {
  if (!photos.length) return undefined;
  const longitudes = photos.map((photo) => photo.longitude);
  const latitudes = photos.map((photo) => photo.latitude);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  if (east - west > 140) return undefined;
  return [
    [west, Math.min(...latitudes)],
    [east, Math.max(...latitudes)],
  ];
}
