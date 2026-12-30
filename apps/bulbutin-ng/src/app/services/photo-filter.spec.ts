import { inState, makePhoto, unnamed } from '../../testing/photos';
import {
  cameraOptions,
  countryOptions,
  describeFilter,
  filterPhotos,
  PhotoFilter,
  readFilter,
  stateOptions,
} from './photo-filter';
import { deriveTrips } from './trips';

describe('photo filter', () => {
  const brussels = makePhoto('2023-09-02T12:00:00', {
    geoName: 'Bruxelles',
    formattedName: 'Bruxelles, Belgium',
    countryCode: 'BE',
    countryName: 'Belgium',
    adminName1: 'Bruxelles',
  });
  const paris = makePhoto('2023-09-04T12:00:00');
  const dc = makePhoto('2025-11-18T12:00:00', {
    ...inState('District of Columbia', 'Washington'),
    model: '',
  });
  const sea = makePhoto('2025-12-15T12:00:00', unnamed);
  const photos = [sea, dc, paris, brussels];
  const trips = deriveTrips(photos);
  const find = (filter: PhotoFilter) => filterPhotos(photos, filter, trips);

  it('keeps estimated dates searchable without counting invented capture times', () => {
    const photo = { ...paris, dateEstimated: true };
    expect(filterPhotos([photo], { q: 'Paris' }, [])).toEqual([photo]);
    expect(filterPhotos([photo], { hour: String(photo.timestamp.getHours()) }, [])).toEqual([]);
    expect(filterPhotos([photo], { day: String(photo.timestamp.getDay()) }, [])).toEqual([]);
  });

  it('keeps everything without a filter', () => {
    expect(find({})).toEqual(photos);
  });

  it('searches without regard to case, accents or order', () => {
    expect(find({ q: 'PARIS' })).toEqual([paris]);
    expect(find({ q: 'ile de france' })).toEqual([paris]);
    expect(find({ q: 'france par' })).toEqual([paris]);
  });

  it('matches the start of words, not the middle', () => {
    expect(find({ q: 'aris' })).toEqual([]);
  });

  it('knows common other names', () => {
    expect(find({ q: 'Brussels' })).toEqual([brussels]);
    expect(find({ q: 'washington dc' })).toEqual([dc]);
    expect(find({ q: 'usa' })).toEqual([dc]);
  });

  it('searches month and year', () => {
    expect(find({ q: 'sep 2023' })).toEqual([paris, brussels]);
  });

  it('finds nothing for text without letters or numbers', () => {
    expect(find({ q: '...' })).toEqual([]);
  });

  it('filters by country, state, camera, trip and time', () => {
    expect(find({ place: 'FR' })).toEqual([paris]);
    expect(find({ place: 'District of Columbia' })).toEqual([dc]);
    expect(find({ camera: 'Unknown' })).toEqual([dc]);
    expect(find({ trip: '2023-09-02' })).toEqual([paris, brussels]);
    expect(find({ trip: '1999-01-01' })).toEqual([]);
    const day = String(paris.timestamp.getDay());
    const hour = String(paris.timestamp.getHours());
    expect(find({ day, hour })).toContain(paris);
    expect(find({ day, hour: String((Number(hour) + 1) % 24) })).not.toContain(paris);
  });

  it('reads only known, non-empty parameters', () => {
    expect(readFilter({ q: ' paris ', place: '', photo: 'IMG_1' })).toEqual({ q: 'paris' });
  });

  it('counts options and puts unnamed places last', () => {
    expect(countryOptions([sea, sea, paris]).map((o) => [o.label, o.count])).toEqual([
      ['France', 1],
      ['Unnamed location', 2],
    ]);
    expect(stateOptions(photos).map((o) => o.value)).toEqual(['District of Columbia']);
    expect(cameraOptions(photos).map((o) => o.label)).toEqual(['iPhone 13 Pro', 'Not recorded']);
  });

  it('describes a filter in words', () => {
    expect(describeFilter({ place: 'FR', q: 'par' }, photos, trips)).toBe('France · “par”');
    expect(describeFilter({ day: '3', hour: '9' }, photos, trips)).toBe('Wednesdays · 09:00–09:59');
    expect(describeFilter({ trip: '1999-01-01' }, photos, trips)).toBe('Unknown trip');
  });
});
