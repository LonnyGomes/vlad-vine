import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PrefetchPhoto } from '../services/prefetch-photo';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FilmGlobe } from '../film-globe/film-globe';
import { FilterBar } from '../filter-bar/filter-bar';
import { Icon } from '../icon/icon';
import { DateFormatPipe, DateRangePipe } from '../pipes/date-format.pipe';
import { Gallery, OPENED_HERE } from '../services/gallery';
import { ImageFeed } from '../services/image-feed';
import { Navigation } from '../services/navigation';
import { plural } from '../services/photo';
import { TripSection } from '../trip-section/trip-section';

/** All photos, grouped by trip, or the ones that match the filter. */
@Component({
  selector: 'app-image-card-feed',
  imports: [
    DateFormatPipe,
    DateRangePipe,
    DecimalPipe,
    FilmGlobe,
    FilterBar,
    Icon,
    RouterLink,
    TripSection,
    PrefetchPhoto,
  ],
  templateUrl: './image-card-feed.html',
  styleUrls: ['./image-card-feed.scss', './cinema.scss', './editorial.scss', './postcard.scss'],
})
export class ImageCardFeed {
  protected readonly hero = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('hero'))),
  );
  protected gallery = inject(Gallery);
  protected nav = inject(Navigation);
  protected feed = inject(ImageFeed);
  protected readonly openedHere = OPENED_HERE;
  protected readonly stats = this.feed.stats;
  protected readonly latest = this.feed.images[0];

  protected summary = computed(() => {
    const photos = this.gallery.photos().length;
    const trips = this.gallery.groups().length;
    return photos ? `${plural(photos, 'photo')} from ${plural(trips, 'trip')}` : 'No photos';
  });

  /** The trips before and after the one being shown. */
  protected neighbours = computed(() => {
    const trip = this.gallery.trip();
    if (!trip) return undefined;
    const index = this.feed.trips.indexOf(trip);
    return { newer: this.feed.trips[index - 1], older: this.feed.trips[index + 1] };
  });
}
