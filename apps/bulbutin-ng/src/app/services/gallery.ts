import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Location } from '@angular/common';
import { NavigationEnd, Params, Router } from '@angular/router';
import { filter, map } from 'rxjs/operators';
import { ImageFeed } from './image-feed';
import { Photo } from './photo';
import {
  describeFilter,
  FILTER_KEYS,
  filterPhotos,
  isFiltered,
  PhotoFilter,
  readFilter,
} from './photo-filter';
import { findTrip } from './trips';

export type Section = 'feed' | 'map' | 'stats';

/** Marks history entries that opened a photo, so closing it can go back instead of adding one. */
export const OPENED_HERE = { openedHere: true };

/**
 * What the visitor is looking at. The address holds all of it, so reload, Back, Forward and shared
 * links work without extra code: this service only reads the address and navigates.
 *
 * - filter parameters narrow the photos on the feed and the map (see `PhotoFilter`)
 * - `photo` is the photo open in the photo view, on any page
 * - `at` is the photo selected on the map
 */
@Injectable({ providedIn: 'root' })
export class Gallery {
  private readonly feed = inject(ImageFeed);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  private readonly tree = computed(() => this.router.parseUrl(this.url()));

  readonly section = computed<Section>(() => {
    const path = this.tree().root.children['primary']?.segments[0]?.path;
    return path === 'map' || path === 'stats' ? path : 'feed';
  });

  readonly filter = computed<PhotoFilter>(
    () => (this.section() === 'stats' ? {} : readFilter(this.tree().queryParams)),
    { equal: (a, b) => FILTER_KEYS.every((key) => a[key] === b[key]) },
  );
  readonly filtered = computed(() => isFiltered(this.filter()));
  readonly photos = computed(() =>
    filterPhotos([...this.feed.images], this.filter(), this.feed.trips),
  );
  readonly description = computed(() =>
    describeFilter(this.filter(), [...this.feed.images], this.feed.trips),
  );
  /** The one trip being shown, when that is the only filter. */
  readonly trip = computed(() => {
    const { trip, ...others } = this.filter();
    return trip && !isFiltered(others) ? findTrip(this.feed.trips, trip) : undefined;
  });
  /** The visible photos grouped by trip, newest first. */
  readonly groups = computed(() => {
    const visible = new Set(this.photos());
    return this.feed.trips
      .map((trip) => ({ trip, photos: trip.photos.filter((photo) => visible.has(photo)) }))
      .filter((group) => group.photos.length);
  });

  private readonly photoKey = computed(() => this.tree().queryParams['photo'] as string);
  readonly openPhoto = computed(() => this.feed.getImageByKey(this.photoKey()));
  /** The address names a photo that is not in the catalog. */
  readonly missingPhoto = computed(() => !!this.photoKey() && !this.openPhoto());
  /** The photos that previous and next move through. */
  readonly sequence = computed(() => {
    const photo = this.openPhoto();
    const photos = this.photos();
    return !photo || photos.includes(photo) ? photos : [...this.feed.images];
  });
  readonly openIndex = computed(() => {
    const photo = this.openPhoto();
    return photo ? this.sequence().indexOf(photo) : -1;
  });

  /** The selected map photo, if the filter still shows it. */
  readonly mapPhoto = computed(() => {
    const photo = this.feed.getImageByKey(this.tree().queryParams['at']);
    return photo && this.photos().includes(photo) ? photo : undefined;
  });
  readonly mapIndex = computed(() => {
    const photo = this.mapPhoto();
    return photo ? this.photos().indexOf(photo) : -1;
  });

  /** Query parameters that open a photo over the current page. Use with `merge` and `OPENED_HERE`. */
  photoParams = (photo: Photo): Params => ({ photo: photo.key });

  /** Query parameters for a photo's place on the map, keeping a filter that includes it. */
  mapParams(photo: Photo): Params {
    const keep = this.photos().includes(photo) ? this.filter() : {};
    return { ...keep, at: photo.key };
  }

  shareUrl(params: Params): string {
    const tree = this.router.createUrlTree(['/feed'], { queryParams: params });
    return (
      window.location.origin + this.location.prepareExternalUrl(this.router.serializeUrl(tree))
    );
  }

  open(photo: Photo) {
    this.update({ photo: photo.key }, { state: OPENED_HERE });
  }

  /** Shows another photo in the open view. Closing still returns to where the first was opened. */
  show(photo: Photo) {
    const { openedHere } = (this.location.getState() ?? {}) as { openedHere?: boolean };
    this.update({ photo: photo.key }, { replaceUrl: true, state: openedHere ? OPENED_HERE : {} });
  }

  step(offset: 1 | -1) {
    const photos = this.sequence();
    if (photos.length < 2) return;
    this.show(photos[(this.openIndex() + offset + photos.length) % photos.length]);
  }

  close() {
    const state = (this.location.getState() ?? {}) as { openedHere?: boolean };
    if (state.openedHere) this.location.back();
    else this.update({ photo: null }, { replaceUrl: true });
  }

  /** Selecting on the map replaces the entry: Back should leave the map, not replay each step. */
  selectOnMap(photo: Photo | null) {
    this.update({ at: photo?.key ?? null }, { replaceUrl: true });
  }

  stepMap(offset: 1 | -1) {
    const photos = this.photos();
    if (!photos.length) return;
    const index = this.mapIndex();
    const next = index < 0 ? (offset > 0 ? 0 : -1) : index + offset;
    this.selectOnMap(photos[(next + photos.length) % photos.length]);
  }

  /** A trip stands alone: choosing one drops the other filters, and choosing those leaves it. */
  setFilter(change: PhotoFilter) {
    const current = this.filter();
    const next: PhotoFilter = change.trip
      ? { trip: change.trip }
      : { ...current, trip: undefined, ...change };
    const cleaned = readFilter(next as Record<string, string | undefined>);
    // One history entry per search, not one per keystroke.
    const typing = 'q' in change && !!current.q && !!cleaned.q;
    this.router.navigate([], { queryParams: cleaned, replaceUrl: typing });
  }

  clearFilter() {
    this.router.navigate([], { queryParams: {} });
  }

  private update(queryParams: Params, extras: { replaceUrl?: boolean; state?: object }) {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', ...extras });
  }
}
