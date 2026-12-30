import { ImageResult } from 'parse-photos/types';
import { buildStops, colourOf, formatCoordinates, milesBetween, placeOf, spotOf } from './journey';

const photo = (overrides: Partial<ImageResult>): ImageResult => ({
  id: 0,
  image: '/assets/x.jpg',
  imageThumb: '/assets/thumb-x.webp',
  timestamp: new Date('2024-06-01T12:00:00Z'),
  speed: 0,
  make: '',
  model: '',
  latitude: 38.9,
  longitude: -77,
  geoName: 'Washington',
  formattedName: 'Washington, District of Columbia',
  countryCode: 'US',
  countryName: 'United States',
  flag: '🇺🇸',
  adminName1: 'District of Columbia',
  geoDistance: 0,
  distance: 0,
  ...overrides,
});

describe('journey', () => {
  it('should split a place from its region', () => {
    expect(placeOf(photo({}))).toEqual(
      jasmine.objectContaining({ title: 'Washington', region: 'District of Columbia' }),
    );
  });

  it('should not repeat a city that is its own country', () => {
    const place = placeOf(photo({ formattedName: 'Singapore, Singapore' }));
    expect([place.title, place.region, place.full]).toEqual(['Singapore', '', 'Singapore']);
  });

  it('should show coordinates and no flag for unknown places', () => {
    const place = placeOf(photo({ countryCode: 'XX', latitude: 21.11, longitude: -74.94 }));
    expect(place.title).toBe('21.1°N 74.9°W');
    expect(place.flag).toBe('');
  });

  it('should format both hemispheres', () => {
    expect(formatCoordinates(-8.9, 116.3)).toBe('8.9°S 116.3°E');
  });

  it('should work for photos nobody has measured', () => {
    expect(spotOf(photo({}))).toBeNull();
    expect(colourOf([photo({})]).c).toBeLessThan(0.02);
  });

  it('should group neighbours and run the odometer backwards', () => {
    const paris = {
      latitude: 48.86,
      longitude: 2.35,
      formattedName: 'Paris, France',
      distance: 3830,
    };
    const images = [
      photo({ id: 3 }),
      photo({ id: 2, ...paris }),
      photo({ id: 1, ...paris }),
      photo({ id: 0, timestamp: new Date('2023-06-01T12:00:00Z') }),
    ];
    const leg = milesBetween(images[0], images[1]);
    const stops = buildStops(images, 10000);
    expect(stops.map((stop) => stop.images.length)).toEqual([1, 2, 1]);
    expect(stops.map((stop) => stop.odometer)).toEqual([10000, 10000 - leg, 10000 - 2 * leg]);
    expect(stops.map((stop) => stop.reach)).toEqual([0, 1, 0]);
    expect(stops.map((stop) => stop.fromReach)).toEqual([0, 0, 1]);
    expect(stops.map((stop) => stop.yearStart)).toEqual([true, false, true]);
  });
});
