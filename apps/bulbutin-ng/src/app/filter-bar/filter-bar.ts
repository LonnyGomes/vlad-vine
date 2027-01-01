import {
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Icon } from '../icon/icon';
import { Gallery } from '../services/gallery';
import { ImageFeed } from '../services/image-feed';
import { Navigation } from '../services/navigation';
import { PhotoFilter } from '../services/photo-filter';
import { findTrip } from '../services/trips';

const TYPING_PAUSE = 200;

/**
 * Search, place and trip. The same controls narrow the photo feed and the map. Upright phones have
 * no room for them there, so a header button opens them over the page (see `Navigation`).
 */
@Component({
  selector: 'app-filter-bar',
  imports: [DatePipe, Icon],
  templateUrl: './filter-bar.html',
  styleUrl: './filter-bar.scss',
  host: {
    '(document:pointerdown)': 'closeIfOutside($event)',
    '(document:focusin)': 'closeIfOutside($event)',
    '(document:keydown.escape)': 'nav.closeFilter()',
  },
})
export class FilterBar implements OnDestroy {
  protected gallery = inject(Gallery);
  protected feed = inject(ImageFeed);
  protected nav = inject(Navigation);
  private search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private timer?: ReturnType<typeof setTimeout>;

  /** Small screens hide the two lists behind a button. */
  protected expanded = signal(false);
  protected selected = computed(
    () => !!(this.gallery.filter().place || this.gallery.filter().trip),
  );
  protected tripId = computed(() => {
    const { trip } = this.gallery.filter();
    return trip && findTrip(this.feed.trips, trip)?.id;
  });

  protected choose(filter: PhotoFilter) {
    this.gallery.setFilter(filter);
    this.nav.closeFilter();
  }

  protected searchFor(q: string) {
    clearTimeout(this.timer);
    const filter = this.gallery.filter();
    this.timer = setTimeout(() => {
      if (this.gallery.filter() !== filter) return;
      this.gallery.setFilter({ q });
    }, TYPING_PAUSE);
  }

  protected clearSearch() {
    clearTimeout(this.timer);
    this.gallery.setFilter({ q: '' });
    this.search().nativeElement.focus();
  }

  /** Results already follow the typing, so Enter only puts the phone keyboard away. */
  protected dismissKeyboard(event: Event) {
    event.preventDefault();
    if (this.nav.filterOpen()) this.nav.closeFilter();
    else if (matchMedia('(pointer: coarse)').matches) this.search().nativeElement.blur();
  }

  /** Tapping or tabbing outside puts the panel away. The header button toggles it itself. */
  protected closeIfOutside(event: Event) {
    const target = event.target as Element;
    // Safari does not focus a tapped button, but the page around it, which also holds the panel.
    if (event.type === 'focusin' && target.contains(this.search().nativeElement)) return;
    if (!target.closest?.('#filters, #filter-button')) this.nav.closeFilter();
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
    this.nav.filterOpen.set(false);
  }
}
