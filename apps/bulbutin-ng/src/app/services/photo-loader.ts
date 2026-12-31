import { Injectable, signal } from '@angular/core';
import { Photo } from './photo';

type LoadState = 'loading' | 'loaded' | 'failed';

/** Most of the photos. Only used until a photo's first bytes give its real shape. */
const USUAL_RATIO = 4 / 3;
const KEEP_LOADED = 8;

/**
 * Loads display photos one at a time: the photo on screen first,
 * then the ones the visitor is likely to open next. Moving on stops every download that is no
 * longer the most urgent, so stepping quickly never has to wait for photos already passed.
 */
@Injectable({ providedIn: 'root' })
export class PhotoLoader {
  private readonly states = signal<Readonly<Record<string, LoadState>>>({});
  private readonly ratios = signal<Readonly<Record<string, number>>>({});
  /** Holding on to the images keeps the browser from asking the server for them again. */
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly retries = new Map<string, number>();
  private queue: Photo[] = [];

  state = (photo: Photo): LoadState => this.states()[photo.key] ?? 'loading';
  /** Width divided by height. */
  ratio = (photo: Photo): number => this.ratios()[photo.key] ?? USUAL_RATIO;

  /** Browsers do not ask again for an image that just failed, unless its address changes. */
  source(photo: Photo): string {
    const retries = this.retries.get(photo.key);
    return retries ? `${photo.image}?retry=${retries}` : photo.image;
  }

  /** Start at most one speculative request. Never interrupt an open detail view. */
  prefetch(photo: Photo) {
    if (this.queue.length || this.states()[photo.key]) return;
    this.stopLoading();
    this.load(photo);
  }

  /** Loads `photo` now and `next` afterwards, in that order. */
  show(photo: Photo, next: readonly Photo[] = []) {
    this.queue = [photo, ...next];
    this.stopLoading(photo);
    const pending = this.images.get(photo.key);
    if (pending) pending.fetchPriority = 'high';
    if (this.states()[photo.key] === 'failed') this.retry(photo);
    else this.loadNext();
  }

  retry(photo: Photo) {
    this.stopLoading(photo);
    this.retries.set(photo.key, (this.retries.get(photo.key) ?? 0) + 1);
    this.forget(photo.key);
    this.loadNext();
  }

  stop() {
    this.queue = [];
    this.stopLoading();
  }

  private stopLoading(except?: Photo) {
    for (const [key, image] of this.images) {
      if (key === except?.key || this.states()[key] !== 'loading') continue;
      this.forget(key);
      image.removeAttribute('src');
    }
  }

  private forget(key: string) {
    this.images.delete(key);
    this.states.update(({ [key]: _, ...others }) => others);
  }

  private loadNext() {
    const states = this.states();
    if (Object.values(states).includes('loading')) return;
    const photo = this.queue.find(({ key }) => !states[key]);
    if (photo) this.load(photo);
  }

  private load(photo: Photo) {
    const { key } = photo;
    const image = new Image();
    this.images.set(key, image);
    this.setState(key, 'loading');

    // The size is known from the first few kilobytes, long before the photo is complete.
    const sizeCheck = setInterval(() => {
      if (this.images.get(key) !== image) {
        clearInterval(sizeCheck);
        return;
      }
      this.readRatio(key, image);
    }, 50);
    const settle = (state: LoadState) => {
      clearInterval(sizeCheck);
      if (this.images.get(key) !== image) return; // stopped in the meantime
      this.readRatio(key, image);
      this.setState(key, state);
      this.dropOldest();
      this.loadNext();
    };
    image.onload = () =>
      // Decoding first keeps the change from thumbnail to photo smooth.
      image.decode().then(
        () => settle('loaded'),
        () => settle('loaded'),
      );
    image.onerror = () => settle('failed');
    image.fetchPriority = this.queue[0] === photo ? 'high' : 'low';
    image.src = this.source(photo);
  }

  private setState(key: string, state: LoadState) {
    this.states.update((states) => ({ ...states, [key]: state }));
  }

  private readRatio(key: string, image: HTMLImageElement) {
    if (!image.naturalWidth || this.ratios()[key]) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    this.ratios.update((ratios) => ({ ...ratios, [key]: ratio }));
  }

  private dropOldest() {
    const queued = new Set(this.queue.map((photo) => photo.key));
    for (const key of [...this.images.keys()]) {
      if (this.images.size <= KEEP_LOADED) return;
      if (!queued.has(key)) this.forget(key);
    }
  }
}

/** Thumbnails are small, so they can all load at once. */
export function preloadThumbnails(photos: readonly Photo[]) {
  for (const photo of photos) new Image().src = photo.imageThumb;
}

/** The photos around `index`, nearest first, starting with the direction of travel. */
export function neighbours(
  photos: readonly Photo[],
  index: number,
  offsets: readonly number[],
  direction: 1 | -1 = 1,
): Photo[] {
  const { length } = photos;
  if (!length || index < 0) return [];
  const at = (offset: number) => photos[(((index + offset * direction) % length) + length) % length];
  return [...new Set(offsets.map(at))].filter((photo) => photo !== photos[index]);
}
