import { TestBed } from '@angular/core/testing';

import { ImageFeed } from './image-feed';

describe('ImageFeed', () => {
  let service: ImageFeed;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ImageFeed);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should account for every published mile', () => {
    // The first leg is from home, so the odometer ends on the first photo's distance
    const stops = service.stops();
    const first = service.images().at(-1)!;
    expect(stops[0].odometer).toBe(service.stats().distanceTraveled);
    expect(stops.at(-1)!.odometer).toBe(first.distance);
    expect(stops.flatMap((stop) => stop.images)).toEqual(service.images());
  });

  it('should start from either end when nothing is selected', () => {
    service.prevMapIndex();
    expect(service.mapIndex()).toBe(service.images().length - 1);
    service.clearSelection();
    service.nextMapIndex();
    expect(service.mapIndex()).toBe(0);
  });
});
