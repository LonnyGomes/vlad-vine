import { ImageResult } from 'parse-photos/types';
import { SPOTS, SpotRow } from './spots';

/** Where Bulbutin is in a photo, as fractions of the square thumbnail. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}

/** OKLCH hue and chroma of a place. Lightness comes from the theme, so contrast is constant. */
export interface PlaceColour {
  h: number;
  c: number;
}

export interface Place {
  /** The name that goes on the sign. */
  title: string;
  /** State or country, when it says something the title does not. */
  region: string;
  flag: string;
  /** Title and region in one line, for labels and alt text. */
  full: string;
}

/** Consecutive photos taken in the same place. */
export interface Stop {
  key: string;
  place: Place;
  images: ImageResult[];
  miles: number;
  /** Miles from home as a fraction of the furthest he has been. */
  reach: number;
  /** The `reach` of the stop above it in the feed, where the line comes from. */
  fromReach: number;
  colour: PlaceColour;
  /** What the odometer read when he got here. */
  odometer: number;
  year: number;
  /** Set on the first stop of each year in the feed, so the page can link to it. */
  yearStart: boolean;
}

const NEUTRAL: PlaceColour = { h: 80, c: 0.012 };
const EARTH_RADIUS_KM = 6371;
const MILES_PER_KM = 0.621371;

const fileName = (image: Pick<ImageResult, 'image'>) => image.image.split('/').pop() ?? '';

export function spotRow(image: Pick<ImageResult, 'image'>): SpotRow | undefined {
  return SPOTS[fileName(image)];
}

export function spotOf(image: Pick<ImageResult, 'image'>): Spot | null {
  const row = spotRow(image);
  return row && row[2] > 0 ? { x: row[0], y: row[1], r: row[2] } : null;
}

/** Width divided by height of the full photo, or null when nobody has measured it. */
export function ratioOf(image: Pick<ImageResult, 'image'>): number | null {
  return spotRow(image)?.[6] ?? null;
}

/** The colour that best stands for a set of photos taken in one place. */
export function colourOf(images: readonly Pick<ImageResult, 'image'>[]): PlaceColour {
  let best: PlaceColour = NEUTRAL;
  let bestWeight = 0;
  for (const image of images) {
    const row = spotRow(image);
    if (!row) continue;
    const weight = row[4] * Math.sqrt(row[5]);
    if (weight > bestWeight) {
      bestWeight = weight;
      best = { h: row[3], c: Math.min(0.12, Math.max(0.035, row[4] * 0.95)) };
    }
  }
  return best;
}

export function formatCoordinates(latitude: number, longitude: number): string {
  const part = (value: number, positive: string, negative: string) =>
    `${Math.abs(value).toFixed(1)}°${value >= 0 ? positive : negative}`;
  return `${part(latitude, 'N', 'S')} ${part(longitude, 'E', 'W')}`;
}

/** Splits the geocoded name into a sign title and a region. Unknown places show coordinates. */
export function placeOf(image: ImageResult): Place {
  if (image.countryCode === 'XX' || !image.formattedName) {
    const title = formatCoordinates(image.latitude, image.longitude);
    return { title, region: 'No place name on file', flag: '', full: title };
  }
  const full = image.formattedName;
  const split = full.lastIndexOf(', ');
  const title = split > 0 ? full.slice(0, split) : full;
  const region = split > 0 ? full.slice(split + 2) : image.countryName;
  return {
    title,
    region: region === title ? '' : region,
    flag: image.flag,
    full: region === title ? title : full,
  };
}

/** Same rounding as parse-photos, so the legs add up to the published total. */
export function milesBetween(
  a: Pick<ImageResult, 'latitude' | 'longitude'>,
  b: Pick<ImageResult, 'latitude' | 'longitude'>,
): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return Math.round(
    2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * MILES_PER_KM,
  );
}

/** Groups photos, newest first, into stops and works out the line and odometer for each. */
export function buildStops(images: readonly ImageResult[], totalMiles: number): Stop[] {
  const furthest = Math.max(1, ...images.map((image) => image.distance));
  const stops: Stop[] = [];
  let odometer = totalMiles;
  let previous: ImageResult | undefined;

  for (const image of images) {
    if (previous) odometer -= milesBetween(image, previous);
    const place = placeOf(image);
    const last = stops.at(-1);
    if (last && last.place.full === place.full) {
      last.images.push(image);
    } else {
      const reach = image.distance / furthest;
      const year = new Date(image.timestamp).getFullYear();
      stops.push({
        key: `stop-${image.id}`,
        place,
        images: [image],
        miles: image.distance,
        reach,
        fromReach: last?.reach ?? reach,
        colour: NEUTRAL,
        odometer,
        year,
        yearStart: last?.year !== year,
      });
    }
    previous = image;
  }

  for (const stop of stops) stop.colour = colourOf(stop.images);
  return stops;
}
