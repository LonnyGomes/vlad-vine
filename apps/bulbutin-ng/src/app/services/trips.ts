import { Photo, UNKNOWN_COUNTRY, UNNAMED_PLACE } from './photo';

export interface Trip {
  /** UTC date of the first photo, `YYYY-MM-DD`. */
  id: string;
  title: string;
  /** Newest first, like the rest of the site. */
  photos: Photo[];
  /** Named places in the order they were visited. */
  places: string[];
  start: Date;
  end: Date;
  /** Furthest photo from home, in miles. */
  furthest: number;
}

const DAY = 24 * 60 * 60 * 1000;
/** A longer pause than this starts a new trip... */
const MAX_GAP = 4 * DAY;
/** ...unless he turns up in the same state or country region. */
const MAX_GAP_SAME_REGION = 10 * DAY;
const MAX_TITLE_REGIONS = 3;

/** The state for US photos, the country for the rest. */
export function regionOf(photo: Photo): string {
  if (photo.countryCode === UNKNOWN_COUNTRY) return '';
  return photo.countryCode === 'US' ? photo.adminName1 : photo.countryName;
}

export function tripTitle(photos: Photo[]): string {
  const counts = new Map<string, number>();
  for (const photo of photos) {
    const region = regionOf(photo);
    if (region) counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  const regions = [...counts.keys()];
  if (!regions.length) return UNNAMED_PLACE;
  if (regions.length <= MAX_TITLE_REGIONS) return joinNames(regions);

  // Too many to name: keep the most photographed ones, still in travel order.
  const kept = [...regions]
    .sort((a, b) => counts.get(b)! - counts.get(a)!)
    .slice(0, MAX_TITLE_REGIONS);
  const named = regions.filter((region) => kept.includes(region));
  return `${named.join(', ')} + ${regions.length - named.length} more`;
}

function joinNames(names: string[]): string {
  return names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** Groups photos into trips by the pauses between them. Expects and returns newest first. */
export function deriveTrips(photos: Photo[]): Trip[] {
  const groups: Photo[][] = [];
  let previous: Photo | undefined;

  for (const photo of [...photos].reverse()) {
    const gap = previous ? photo.timestamp.getTime() - previous.timestamp.getTime() : Infinity;
    const sameRegion = !!previous && regionOf(previous) === regionOf(photo);
    // A confirmed trip can span a gap in the camera roll. Never bridge an unrelated trip.
    const continued =
      photo.tripStart &&
      groups.at(-1)?.[0].timestamp.toISOString().slice(0, 10) === photo.tripStart;
    if (!continued && gap > (sameRegion ? MAX_GAP_SAME_REGION : MAX_GAP)) groups.push([]);
    groups[groups.length - 1].push(photo);
    previous = photo;
  }

  return groups
    .map((group) => ({
      id: group[0].timestamp.toISOString().slice(0, 10),
      title: tripTitle(group),
      photos: [...group].reverse(),
      places: [
        ...new Set(group.filter((p) => p.countryCode !== UNKNOWN_COUNTRY).map((p) => p.geoName)),
      ],
      start: group[0].timestamp,
      end: group[group.length - 1].timestamp,
      furthest: Math.max(...group.map((p) => p.distance)),
    }))
    .reverse();
}

/**
 * Finds a trip by id. A link made before earlier photos were added to the trip still names a day
 * inside it, so any date the trip covers also counts.
 */
export function findTrip(trips: Trip[], id: string): Trip | undefined {
  return (
    trips.find((trip) => trip.id === id) ??
    trips.find((trip) => trip.id <= id && id <= trip.end.toISOString().slice(0, 10))
  );
}
