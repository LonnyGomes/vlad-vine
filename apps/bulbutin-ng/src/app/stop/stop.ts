import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { ImageCard } from '../image-card/image-card';
import { ImageFeed } from '../services/image-feed';
import { Stop as StopData } from '../services/journey';
import { letterSign, linePath, photoRows } from '../services/layout';

/**
 * One place in the feed, painted in that place's colour. The blue line crosses it at a position
 * that is his real distance from home.
 */
@Component({
  selector: 'app-stop',
  imports: [DecimalPipe, ImageCard],
  templateUrl: './stop.html',
  styleUrl: './stop.scss',
})
export class Stop {
  private imgFeed = inject(ImageFeed);
  private router = inject(Router);

  stop = input.required<StopData>();
  /** Width of the feed in CSS pixels. */
  width = input.required<number>();
  first = input(false);

  readonly layout = computed(() => {
    const { reach, fromReach, place, images } = this.stop();
    const width = this.width();
    const phone = width < 900;
    const line = phone ? 14 : 22;
    const margin = phone ? 24 : 44;
    const across = (value: number) => margin + value * (width - margin * 2);
    const x = across(reach);
    const flipped = reach > 0.5;
    const turn = phone ? 56 : 84;
    // The sign moves to the home side of the line as soon as there is room for it there
    const mode = phone ? 'phone' : flipped ? 'far' : x < 270 ? 'near' : 'mid';

    const beside = flipped ? x : width - x;
    let signWidth = beside - (phone ? 46 : 92);
    if (mode === 'mid') signWidth = x - 82;
    else if (!phone && images.length < 3) signWidth = ((signWidth - 32) * 5) / 13;

    return {
      mode,
      flipped,
      line,
      turn,
      x,
      path: linePath(across(fromReach), x, turn, phone ? 22 : 34),
      sign: letterSign(place.title, signWidth, phone ? 58 : 112, phone ? 3 : 2),
    };
  });

  readonly rows = computed(() => {
    const images = this.stop().images;
    let index = 0;
    return photoRows(images.length, this.width() >= 560).map((ratios) =>
      ratios.map((ratio) => ({ ratio, image: images[index++] })),
    );
  });

  showOnMap() {
    this.imgFeed.setMapIndexByImageId(this.stop().images[0].id);
    this.router.navigate(['/map']);
  }
}
