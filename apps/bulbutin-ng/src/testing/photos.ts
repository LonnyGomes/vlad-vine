import { Photo, placeName } from '../app/services/photo';

let nextId = 0;

/** A photo with sensible defaults. `day` is a UTC date and time without the zone. */
export function makePhoto(day: string, fields: Partial<Photo> = {}): Photo {
  const id = nextId++;
  const photo = {
    id,
    key: `photo-${id}`,
    image: `photo-${id}.jpg`,
    imageThumb: `thumb-${id}.webp`,
    timestamp: new Date(`${day}Z`),
    speed: 0,
    make: 'Apple',
    model: 'iPhone 13 Pro',
    latitude: 48.86,
    longitude: 2.34,
    geoName: 'Paris',
    formattedName: 'Paris, France',
    countryCode: 'FR',
    countryName: 'France',
    flag: '🇫🇷',
    adminName1: 'Île-de-France',
    geoDistance: 0,
    distance: 3829,
    description: '',
    ...fields,
  };
  return { place: placeName(photo), ...photo };
}

export const inState = (state: string, city = 'Town'): Partial<Photo> => ({
  countryCode: 'US',
  countryName: 'United States',
  flag: '🇺🇸',
  adminName1: state,
  geoName: city,
  formattedName: `${city}, ${state}`,
});

export const unnamed: Partial<Photo> = {
  countryCode: 'XX',
  countryName: 'Unknown',
  adminName1: '',
  geoName: 'Unknown',
  formattedName: 'Unknown, Unknown',
};
