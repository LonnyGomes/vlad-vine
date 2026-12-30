import {
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe, ViewportScroller } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ImageFeed } from '../services/image-feed';
import { placeOf, spotOf } from '../services/journey';
import { portraitCrop } from '../services/layout';
import { Stop } from '../stop/stop';
import { prefersReducedMotion } from '../../utils/reducedMotion';

@Component({
  selector: 'app-image-card-feed',
  imports: [DecimalPipe, RouterLink, Stop],
  templateUrl: './image-card-feed.html',
  styleUrl: './image-card-feed.scss',
})
export class ImageCardFeed {
  private imgFeed = inject(ImageFeed);
  private zone = inject(NgZone);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private stopList = viewChild.required<ElementRef<HTMLElement>>('stopList');

  readonly uploadUrl = this.imgFeed.uploadUrl;
  readonly stops = this.imgFeed.stops;
  readonly stats = this.imgFeed.stats;
  readonly totals = computed(() => this.stats().totals);
  readonly latest = computed(() => this.stops()[0]);
  readonly years = computed(() =>
    this.stops()
      .filter((stop) => stop.yearStart)
      .map((stop) => stop.year),
  );
  /** Measured before the first paint, so every stop is drawn at its final height. */
  readonly width = signal(this.measure());

  /** The most recent photo where he fills enough of the frame to introduce him. */
  readonly portrait = computed(() => {
    const image = this.imgFeed.images().find((candidate) => {
      const spot = spotOf(candidate);
      return spot && spot.r >= 0.17 && spot.r < 0.24;
    });
    if (!image) return null;
    const crop = portraitCrop(spotOf(image), 0.36);
    return { id: image.id, name: placeOf(image).full, url: `url("${image.imageThumb}")`, ...crop };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Year links have to stop below the bar that sticks to the top on phones
    inject(ViewportScroller).setOffset(() => [
      0,
      document.querySelector('app-navbar')?.clientWidth === window.innerWidth
        ? (document.querySelector('app-navbar')?.clientHeight ?? 0)
        : 0,
    ]);
    afterNextRender(() => {
      const resize = new ResizeObserver(() => {
        const width = this.host.nativeElement.clientWidth;
        if (width && width !== this.width()) this.zone.run(() => this.width.set(width));
      });
      resize.observe(this.host.nativeElement);

      let frame = 0;
      const onScroll = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => this.trackReading());
      };
      this.zone.runOutsideAngular(() =>
        window.addEventListener('scroll', onScroll, { passive: true }),
      );
      this.trackReading();

      destroyRef.onDestroy(() => {
        resize.disconnect();
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', onScroll);
        this.imgFeed.readingStop.set(null);
      });
    });
  }

  open(id: number) {
    this.imgFeed.openModal(id);
  }

  toTop() {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  private measure(): number {
    const rail = document.querySelector<HTMLElement>('main')?.clientWidth;
    return rail || document.documentElement.clientWidth || 1024;
  }

  /** Keeps the odometer in the rail on the stop in the middle of the screen. */
  private trackReading() {
    const sections = this.stopList().nativeElement.children;
    const middle = window.innerHeight * 0.5;
    let low = 0;
    let high = sections.length - 1;
    while (low < high) {
      const probe = Math.ceil((low + high) / 2);
      if (sections[probe].getBoundingClientRect().top <= middle) low = probe;
      else high = probe - 1;
    }
    const stop = this.stops()[low];
    if (stop && stop !== this.imgFeed.readingStop()) {
      this.zone.run(() => this.imgFeed.readingStop.set(stop));
    }
  }
}
