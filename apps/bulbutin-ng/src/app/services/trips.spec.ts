import { inState, makePhoto, unnamed } from '../../testing/photos';
import { deriveTrips, findTrip, tripTitle } from './trips';

describe('deriveTrips', () => {
  it('starts a new trip after a pause of more than four days', () => {
    const trips = deriveTrips([
      makePhoto('2024-05-10T12:00:01', inState('Utah')),
      makePhoto('2024-05-06T12:00:00'),
      makePhoto('2024-05-02T12:00:00', inState('Ohio')),
    ]);
    expect(trips.map((trip) => trip.id)).toEqual(['2024-05-10', '2024-05-02']);
    expect(trips[1].photos.length).toBe(2);
  });

  it('allows a longer pause while he stays in the same region', () => {
    const photos = [
      makePhoto('2024-08-24T12:00:00', inState('Colorado')),
      makePhoto('2024-08-16T12:00:00', inState('Colorado')),
    ];
    expect(deriveTrips(photos).length).toBe(1);
    photos.push(makePhoto('2024-08-01T12:00:00', inState('Colorado')));
    expect(deriveTrips(photos).length).toBe(2);
  });

  it('bridges a long pause only for the confirmed trip start', () => {
    const late = makePhoto('2025-09-09T12:00:00', { tripStart: '2025-08-16' });
    expect(deriveTrips([late, makePhoto('2025-08-16T12:00:00')]).length).toBe(1);
    expect(deriveTrips([late, makePhoto('2025-08-01T12:00:00')]).length).toBe(2);
    expect(deriveTrips([late]).length).toBe(1);
  });

  it('lists named places in travel order and keeps photos newest first', () => {
    const [trip] = deriveTrips([
      makePhoto('2024-05-03T12:00:00', { geoName: 'Paris', distance: 20 }),
      makePhoto('2024-05-02T12:00:00', unnamed),
      makePhoto('2024-05-01T12:00:00', { geoName: 'Lyon', distance: 40 }),
    ]);
    expect(trip.places).toEqual(['Lyon', 'Paris']);
    expect(trip.photos[0].geoName).toBe('Paris');
    expect(trip.furthest).toBe(3829);
  });

  it('returns no trips for no photos', () => {
    expect(deriveTrips([])).toEqual([]);
  });
});

describe('tripTitle', () => {
  const photo = (state: string) => makePhoto('2024-05-01T12:00:00', inState(state));

  it('names states for US photos and countries elsewhere', () => {
    expect(tripTitle([photo('Utah')])).toBe('Utah');
    expect(tripTitle([photo('Utah'), makePhoto('2024-05-02T12:00:00')])).toBe('Utah & France');
    expect(tripTitle(['Nevada', 'Utah', 'Arizona'].map(photo))).toBe('Nevada, Utah & Arizona');
  });

  it('keeps the most photographed regions when there are many', () => {
    expect(tripTitle(['Ohio', 'Utah', 'Utah', 'Iowa', 'Iowa', 'Maine', 'Maine'].map(photo))).toBe(
      'Utah, Iowa, Maine + 1 more',
    );
  });

  it('does not make up a name', () => {
    expect(tripTitle([makePhoto('2024-05-01T12:00:00', unnamed)])).toBe('Unnamed location');
  });
});

describe('findTrip', () => {
  const trips = deriveTrips([makePhoto('2024-05-04T12:00:00'), makePhoto('2024-05-02T12:00:00')]);

  it('finds a trip by its first day or any day it covers', () => {
    expect(findTrip(trips, '2024-05-02')).toBe(trips[0]);
    expect(findTrip(trips, '2024-05-03')).toBe(trips[0]);
    expect(findTrip(trips, '2024-05-05')).toBeUndefined();
    expect(findTrip(trips, 'nonsense')).toBeUndefined();
  });
});
