import { ImageResult } from 'parse-photos/types';

/** A catalog photo plus the few derived fields the interface needs. */
export interface Photo extends Omit<ImageResult, 'timestamp'> {
  /** File name without its extension. Unlike `id`, it survives catalog changes, so links use it. */
  key: string;
  timestamp: Date;
  /** Readable place name. Photos the geocoder could not name say so. */
  place: string;
}

export const UNKNOWN_COUNTRY = 'XX';
export const UNNAMED_PLACE = 'Unnamed location';

export function placeName(photo: Pick<ImageResult, 'countryCode' | 'formattedName' | 'geoName'>) {
  if (photo.countryCode === UNKNOWN_COUNTRY) return UNNAMED_PLACE;
  const parts = (photo.formattedName || photo.geoName || UNNAMED_PLACE).split(', ');
  return [...new Set(parts)].join(', ');
}

/** What a photo shows is not in the catalog, so text versions say where it was taken. */
export const describePhoto = (photo: Photo) =>
  photo.countryCode === UNKNOWN_COUNTRY
    ? 'Photo taken at an unnamed location'
    : `Photo taken in ${photo.place}`;

/** For example `21.11° N, 74.94° W`. */
export function formatCoordinates(latitude: number, longitude: number): string {
  const lat = `${Math.abs(latitude).toFixed(2)}° ${latitude < 0 ? 'S' : 'N'}`;
  const lon = `${Math.abs(longitude).toFixed(2)}° ${longitude < 0 ? 'W' : 'E'}`;
  return `${lat}, ${lon}`;
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
