import { ImageResult } from 'parse-photos/types';

export interface Place {
  /** The most specific name, e.g. "Ketchikan". */
  name: string;
  /** What contains it, e.g. "Alaska". Empty when it would only repeat the name. */
  region: string;
  /** Both parts for labels and alt text. */
  label: string;
  /** False when the photo's position matched no known place. */
  known: boolean;
}

export function formatCoordinates(latitude: number, longitude: number): string {
  const part = (value: number, positive: string, negative: string) =>
    `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
  return `${part(latitude, 'N', 'S')}, ${part(longitude, 'E', 'W')}`;
}

/** Splits a photo's formatted name for display. Photos without a known place show their coordinates. */
export function placeOf(
  image: Pick<ImageResult, 'formattedName' | 'geoName' | 'countryCode' | 'latitude' | 'longitude'>,
): Place {
  const fullName = image.formattedName || image.geoName;
  if (!fullName || image.countryCode === 'XX') {
    const region = formatCoordinates(image.latitude, image.longitude);
    return { name: 'Unknown place', region, label: `Unknown place, ${region}`, known: false };
  }

  const split = fullName.lastIndexOf(', ');
  const name = split > 0 ? fullName.slice(0, split) : fullName;
  const containing = split > 0 ? fullName.slice(split + 2) : '';
  const region = containing === name ? '' : containing;
  return { name, region, label: region ? `${name}, ${region}` : name, known: true };
}
