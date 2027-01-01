import { TestBed } from '@angular/core/testing';

import { detailSize, ImageFeed } from './image-feed';
import { describePhoto, UNNAMED_PLACE } from './photo';
import { PHOTO_DESCRIPTIONS } from './photo-descriptions';

describe('ImageFeed', () => {
  let service: ImageFeed;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ImageFeed);
  });

  it('reserves larger display copies for high-resolution screens outside data saver', () => {
    expect(detailSize(390, 844, 3, false)).toBe(1440);
    expect(detailSize(1440, 900, 1, false)).toBe(1440);
    expect(detailSize(1440, 900, 2, false)).toBe(2400);
    expect(detailSize(1440, 900, 2, true)).toBe(1440);
    expect(service.images[0].image).toMatch(/\/(1440|2400)-.+\.webp$/);
  });

  it('gives every photo a unique key and a valid date, newest first', () => {
    const { images } = service;
    expect(new Set(images.map((image) => image.key)).size).toBe(images.length);
    const times = images.map((image) => image.timestamp.getTime());
    expect(times.some(Number.isNaN)).toBeFalse();
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('matches every description to a photo, and never uses one twice', () => {
    const described = service.images.filter((image) => image.description);
    const texts = Object.values(PHOTO_DESCRIPTIONS);
    expect(described.length).toBe(texts.length);
    expect(new Set(texts).size).toBe(texts.length);
    expect(describePhoto(described[0])).toBe(described[0].description);
    expect(describePhoto({ ...described[0], description: '' })).toContain('Photo taken');
  });

  it('puts every photo in exactly one trip', () => {
    const photos = service.trips.flatMap((trip) => trip.photos);
    expect(photos).toEqual([...service.images]);
    expect(new Set(service.trips.map((trip) => trip.id)).size).toBe(service.trips.length);
    expect(service.tripOf(service.images[0])).toBe(service.trips[0]);
  });

  it('counts named countries only', () => {
    const { totals, countries } = service.stats;
    expect(totals.countries).toBe(countries.filter((c) => c.countryCode !== 'XX').length);
    expect(totals.us).toBe(service.stats.states.length);
  });

  it('never calls a place unknown', () => {
    const unnamed = service.images.filter((image) => image.countryCode === 'XX');
    expect(unnamed.every((image) => image.place === UNNAMED_PLACE)).toBeTrue();
    expect(service.images.some((image) => image.place.includes('Unknown'))).toBeFalse();
  });

  it('finds photos by key', () => {
    expect(service.getImageByKey(service.images[3].key)).toBe(service.images[3]);
    expect(service.getImageByKey('nope')).toBeUndefined();
  });
});
