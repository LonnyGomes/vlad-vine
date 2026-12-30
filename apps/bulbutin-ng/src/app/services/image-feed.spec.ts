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

  it('should keep timestamps readable by Date in every locale', () => {
    const times = service.images().map((image) => new Date(image.timestamp).getTime());
    expect(times.some(Number.isNaN)).toBeFalse();
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('should start from the last photo when stepping back with nothing selected', () => {
    service.prevMapIndex();
    expect(service.mapIndex()).toBe(service.images().length - 1);
  });

  it('should wrap around both ends', () => {
    service.mapIndex.set(0);
    service.prevMapIndex();
    expect(service.mapIndex()).toBe(service.images().length - 1);
    service.nextMapIndex();
    expect(service.mapIndex()).toBe(0);
  });
});
