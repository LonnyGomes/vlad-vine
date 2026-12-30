import { DecimalPipe, NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImageResult } from 'parse-photos';
import { placeOf } from '../../utils/place';
import { Icon } from '../icon/icon';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-image-card',
  imports: [DateFormatPipe, DecimalPipe, Icon, NgOptimizedImage, RouterLink],
  templateUrl: './image-card.html',
  styleUrl: './image-card.scss',
})
export class ImageCard {
  private imgFeed = inject(ImageFeed);

  image = input.required<ImageResult>();
  /** Loads straight away, for photos visible when the page opens. */
  priority = input(false);

  protected place = computed(() => placeOf(this.image()));
  protected status = signal<'loading' | 'loaded' | 'failed'>('loading');

  selectForMap() {
    this.imgFeed.setMapIndexByImageId(this.image().id);
  }

  showFullImage() {
    this.imgFeed.openModal(this.image().id);
  }
}
