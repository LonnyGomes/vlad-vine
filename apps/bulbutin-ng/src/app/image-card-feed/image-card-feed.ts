import { Component, inject } from '@angular/core';
import { ImageCard } from '../image-card/image-card';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-image-card-feed',
  imports: [ImageCard],
  templateUrl: './image-card-feed.html',
  styleUrl: './image-card-feed.scss',
})
export class ImageCardFeed {
  protected images = inject(ImageFeed).images;
  /** Roughly how many photos show before scrolling: one column on phones, a grid elsewhere. */
  protected aboveTheFold = window.innerWidth < 560 ? 2 : 10;
}
