import { formatCoordinates, placeOf } from './place';

describe('placeOf', () => {
  const at = { geoName: '', countryCode: 'US', latitude: 21.1136, longitude: -74.9356 };

  it('should split the name from what contains it', () => {
    expect(placeOf({ ...at, formattedName: 'Ketchikan, Alaska' })).toEqual({
      name: 'Ketchikan',
      region: 'Alaska',
      label: 'Ketchikan, Alaska',
      known: true,
    });
  });

  it('should not repeat a place that contains itself', () => {
    const place = placeOf({ ...at, countryCode: 'SG', formattedName: 'Singapore, Singapore' });
    expect(place.name).toBe('Singapore');
    expect(place.region).toBe('');
    expect(place.label).toBe('Singapore');
  });

  it('should fall back to coordinates', () => {
    const place = placeOf({ ...at, countryCode: 'XX', formattedName: 'Unknown, Unknown' });
    expect(place.known).toBeFalse();
    expect(place.label).toBe('Unknown place, 21.11° N, 74.94° W');
  });

  it('should name the hemispheres', () => {
    expect(formatCoordinates(-8.5, 116.25)).toBe('8.50° S, 116.25° E');
  });
});
