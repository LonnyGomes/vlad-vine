import { Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { ImageCard } from '../image-card/image-card';
import { DateRangePipe } from '../pipes/date-format.pipe';
import { Photo, plural } from '../services/photo';
import { Trip } from '../services/trips';

/** One trip: what it was, and its photos. */
@Component({
  selector: 'app-trip-section',
  imports: [DateRangePipe, DecimalPipe, Icon, ImageCard, RouterLink],
  templateUrl: './trip-section.html',
  styleUrl: './trip-section.scss',
})
export class TripSection {
  trip = input.required<Trip>();
  /** The trip's photos that match the current filter. */
  photos = input.required<Photo[]>();
  /** The page shows only this trip, so its title need not link anywhere. */
  standalone = input(false);
  first = input(false);

  protected headingId = computed(() => `trip-${this.trip().id}`);
  protected places = computed(() => this.trip().places.join(', '));
  protected count = (n: number) => plural(n, 'photo');
}
