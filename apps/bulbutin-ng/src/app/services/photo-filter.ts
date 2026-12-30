import { Photo, UNKNOWN_COUNTRY, UNNAMED_PLACE } from './photo';
import { findTrip, Trip } from './trips';

/** Everything that can narrow the photos. Each field is a query parameter of the same name. */
export interface PhotoFilter {
  /** Free text. */
  q?: string;
  /** Trip id. */
  trip?: string;
  /** Country code, or the name of a US state. */
  place?: string;
  /** Camera model. */
  camera?: string;
  /** Day of the week, 0 (Sunday) to 6. */
  day?: string;
  /** Hour of the day, 0 to 23. */
  hour?: string;
}

export const FILTER_KEYS = ['q', 'trip', 'place', 'camera', 'day', 'hour'] as const;
export const UNKNOWN_CAMERA = 'Unknown';
export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function readFilter(params: Record<string, string | string[] | undefined>): PhotoFilter {
  const filter: PhotoFilter = {};
  for (const key of FILTER_KEYS) {
    const raw = params[key];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) filter[key] = value;
  }
  return filter;
}

export const isFiltered = (filter: PhotoFilter) => FILTER_KEYS.some((key) => !!filter[key]);

// Other names people search for. Each is a common name for a value in the catalog.
const ALIASES: Record<string, string> = {
  US: 'USA United States of America',
  GB: 'UK Great Britain England',
  XX: 'unknown',
  Bruxelles: 'Brussels',
  'District of Columbia': 'DC',
};

const words = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^\p{Letter}\p{Number}]+/u)
    .filter(Boolean);

function searchWords(photo: Photo): string[] {
  const month = photo.timestamp.toLocaleDateString('en-US', { month: 'long' });
  return words(
    [
      photo.place,
      photo.geoName,
      photo.adminName1,
      photo.adminName2,
      photo.countryName,
      month,
      photo.timestamp.getFullYear(),
      ALIASES[photo.countryCode],
      ALIASES[photo.geoName],
      ALIASES[photo.adminName1],
    ].join(' '),
  );
}

export const cameraOf = (photo: Photo) => photo.model || UNKNOWN_CAMERA;

export function filterPhotos(photos: Photo[], filter: PhotoFilter, trips: Trip[]): Photo[] {
  const query = words(filter.q ?? '');
  // Text made only of punctuation cannot match anything.
  if (filter.q && !query.length) return [];
  const inTrip = filter.trip ? new Set(findTrip(trips, filter.trip)?.photos) : undefined;

  return photos.filter((photo) => {
    if (inTrip && !inTrip.has(photo)) return false;
    if (filter.place && photo.countryCode !== filter.place && !isState(photo, filter.place)) {
      return false;
    }
    if (filter.camera && cameraOf(photo) !== filter.camera) return false;
    if (photo.dateEstimated && (filter.day || filter.hour)) return false;
    if (filter.day && String(photo.timestamp.getDay()) !== filter.day) return false;
    if (filter.hour && String(photo.timestamp.getHours()) !== filter.hour) return false;
    if (!query.length) return true;
    const candidates = searchWords(photo);
    return query.every((term) => candidates.some((word) => word.startsWith(term)));
  });
}

const isState = (photo: Photo, name: string) =>
  photo.countryCode === 'US' && photo.adminName1 === name;

export interface PlaceOption {
  value: string;
  label: string;
  flag: string;
  count: number;
}

function tally(photos: Photo[], describe: (photo: Photo) => Omit<PlaceOption, 'count'>) {
  const options = new Map<string, PlaceOption>();
  for (const photo of photos) {
    const option = describe(photo);
    const known = options.get(option.value);
    if (known) known.count += 1;
    else options.set(option.value, { ...option, count: 1 });
  }
  return [...options.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Most photographed first, with photos of unnamed places last. */
export function countryOptions(photos: Photo[]): PlaceOption[] {
  const unnamed = (option: PlaceOption) => Number(option.value === UNKNOWN_COUNTRY);
  return tally(photos, (photo) =>
    photo.countryCode === UNKNOWN_COUNTRY
      ? { value: UNKNOWN_COUNTRY, label: UNNAMED_PLACE, flag: '' }
      : { value: photo.countryCode, label: photo.countryName, flag: photo.flag },
  ).sort((a, b) => unnamed(a) - unnamed(b));
}

export function stateOptions(photos: Photo[]): PlaceOption[] {
  const inStates = photos.filter((photo) => photo.countryCode === 'US' && photo.adminName1);
  return tally(inStates, (photo) => ({
    value: photo.adminName1,
    label: photo.adminName1,
    flag: '',
  }));
}

export function cameraOptions(photos: Photo[]): PlaceOption[] {
  return tally(photos, (photo) => ({
    value: cameraOf(photo),
    label: photo.model || 'Not recorded',
    flag: '',
  }));
}

export const hourRange = (hour: string | number) => {
  const padded = String(hour).padStart(2, '0');
  return `${padded}:00–${padded}:59`;
};

/** Describes a filter in words, for headings and titles. */
export function describeFilter(filter: PhotoFilter, photos: Photo[], trips: Trip[]): string {
  const parts: string[] = [];
  if (filter.trip) parts.push(findTrip(trips, filter.trip)?.title ?? 'Unknown trip');
  if (filter.place) {
    const options = [...countryOptions(photos), ...stateOptions(photos)];
    parts.push(options.find((option) => option.value === filter.place)?.label ?? filter.place);
  }
  if (filter.q) parts.push(`“${filter.q}”`);
  if (filter.camera) {
    parts.push(filter.camera === UNKNOWN_CAMERA ? 'Camera not recorded' : filter.camera);
  }
  if (filter.day) {
    const day = WEEKDAYS[Number(filter.day)];
    parts.push(day ? `${day}s` : 'Unknown day');
  }
  if (filter.hour) parts.push(hourRange(filter.hour));
  return parts.join(' · ');
}
