import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ImageResult } from 'parse-photos';
import { ImageFeed } from '../services/image-feed';
import { placeOf, spotOf } from '../services/journey';
import { cropAround } from '../services/layout';
import { DateFormatPipe } from '../pipes/date-format.pipe';

/** One photo in the feed, cropped around Bulbutin to whatever shape its row needs. */
@Component({
  selector: 'app-image-card',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './image-card.html',
  styleUrl: './image-card.scss',
})
export class ImageCard {
  private imgFeed = inject(ImageFeed);
  private dates = new DateFormatPipe();

  image = input.required<ImageResult>();
  /** Frame width divided by height. */
  ratio = input(1);
  eager = input(false);

  readonly loaded = signal(false);
  readonly failed = signal(false);
  readonly crop = computed(() => cropAround(spotOf(this.image()), this.ratio()));

  readonly label = computed(() => {
    const image = this.image();
    const taken = `Open photo: ${placeOf(image).full}, ${this.dates.transform(image.timestamp)}`;
    // Everything printed on the tile is part of its name, so it can be opened by voice
    return image.altitude == null
      ? taken
      : `${taken} alt. ${Math.round(image.altitude).toLocaleString('en-US')} ft`;
  });

  readonly corner = computed(() => {
    const dot = this.crop().dot;
    const vertical = dot && dot.y > 0.62 ? 'top' : 'bottom';
    return `${vertical} ${dot && dot.x < 0.5 ? 'right' : 'left'}`;
  });

  open() {
    this.imgFeed.openModal(this.image().id);
  }
}
