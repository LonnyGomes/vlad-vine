import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Gallery } from './gallery';
import { ImageFeed } from './image-feed';

@Component({ template: '' })
class Page {}

describe('Gallery', () => {
  let gallery: Gallery;
  let feed: ImageFeed;
  let harness: RouterTestingHarness;
  const url = () => TestBed.inject(Router).url;
  // The router reacts to Back in a later task, so let that run before waiting.
  const settled = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'feed', component: Page },
          { path: 'map', component: Page },
          { path: 'stats', component: Page },
        ]),
      ],
    });
    gallery = TestBed.inject(Gallery);
    feed = TestBed.inject(ImageFeed);
    // The app does this while starting up. Without it, Back changes only the address.
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create('/feed');
  });

  it('reads the filter from the address', async () => {
    await harness.navigateByUrl('/feed?place=FR');
    expect(gallery.filtered()).toBeTrue();
    expect(gallery.description()).toBe('France');
    expect(gallery.photos().every((photo) => photo.countryCode === 'FR')).toBeTrue();
  });

  it('ignores filters on the stats page, which always covers everything', async () => {
    await harness.navigateByUrl('/stats?place=FR');
    expect(gallery.section()).toBe('stats');
    expect(gallery.filtered()).toBeFalse();
  });

  it('steps within the filter, wraps around, and goes back in one step', async () => {
    await harness.navigateByUrl('/feed?place=IE');
    const photos = gallery.photos();
    gallery.open(photos[0]);
    await settled();
    expect(gallery.openPhoto()).toBe(photos[0]);

    gallery.step(-1);
    await settled();
    expect(gallery.openPhoto()).toBe(photos[photos.length - 1]);
    gallery.step(1);
    await settled();
    expect(gallery.openPhoto()).toBe(photos[0]);

    gallery.close();
    await settled();
    expect(gallery.openPhoto()).toBeUndefined();
    expect(url()).toBe('/feed?place=IE');
  });

  it('closes a shared link without leaving the site', async () => {
    const back = spyOn(TestBed.inject(Location), 'back');
    await harness.navigateByUrl(`/feed?photo=${feed.images[5].key}`);
    gallery.close();
    await settled();
    expect(back).not.toHaveBeenCalled();
    expect(url()).toBe('/feed');
  });

  it('steps through all photos when the filter does not include the open one', async () => {
    const outside = feed.images.find((photo) => photo.countryCode !== 'IE')!;
    await harness.navigateByUrl(`/feed?place=IE&photo=${outside.key}`);
    expect(gallery.sequence().length).toBe(feed.images.length);
  });

  it('reports a photo that does not exist', async () => {
    await harness.navigateByUrl('/feed?photo=nope');
    expect(gallery.missingPhoto()).toBeTrue();
    expect(gallery.openPhoto()).toBeUndefined();
  });

  it('treats a trip and the other filters as alternatives', async () => {
    await harness.navigateByUrl('/feed?place=FR&q=paris');
    const trip = feed.trips[2];
    gallery.setFilter({ trip: trip.id });
    await settled();
    expect(gallery.filter()).toEqual({ trip: trip.id });
    expect(gallery.trip()).toBe(trip);

    gallery.setFilter({ place: 'FR' });
    await settled();
    expect(gallery.filter()).toEqual({ place: 'FR' });
  });

  it('selects on the map, starting from either end', async () => {
    await harness.navigateByUrl('/map?place=IE');
    gallery.stepMap(-1);
    await settled();
    expect(gallery.mapIndex()).toBe(gallery.photos().length - 1);
    gallery.stepMap(1);
    await settled();
    expect(gallery.mapIndex()).toBe(0);
  });

  it('drops a filter that would hide the photo on the map', async () => {
    await harness.navigateByUrl('/feed?place=IE');
    const outside = feed.images.find((photo) => photo.countryCode !== 'IE')!;
    expect(gallery.mapParams(gallery.photos()[0])).toEqual({
      place: 'IE',
      at: gallery.photos()[0].key,
    });
    expect(gallery.mapParams(outside)).toEqual({ at: outside.key });
  });

  it('shares a photo without the filter around it', async () => {
    await harness.navigateByUrl('/map?place=FR');
    const photo = feed.images[0];
    expect(gallery.shareUrl(gallery.photoParams(photo))).toBe(
      `${window.location.origin}/feed?photo=${photo.key}`,
    );
  });
});
