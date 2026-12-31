import { Component, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PrefetchPhoto } from '../services/prefetch-photo';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { Gallery, OPENED_HERE } from '../services/gallery';
import { Photo } from '../services/photo';

@Component({
  selector: 'app-image-card',
  imports: [DateFormatPipe, DecimalPipe, PrefetchPhoto, RouterLink],
  templateUrl: './image-card.html',
  styleUrl: './image-card.scss',
})
export class ImageCard {
  protected gallery = inject(Gallery);
  protected readonly openedHere = OPENED_HERE;

  image = input.required<Photo>();
  /** Load right away. For photos likely to be on the first screen. */
  eager = input(false);

  protected failed = signal(false);
}
