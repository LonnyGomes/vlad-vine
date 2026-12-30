import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { countBy } from '../../utils/count-by';
import { BarChart } from '../bar-chart/bar-chart';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-country-chart',
  imports: [BarChart],
  template: '<app-bar-chart [rows]="rows()" description="Number of photos in each country." />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryChart {
  private imageFeed = inject(ImageFeed);

  readonly rows = computed(() => {
    const images = this.imageFeed.images();
    // An unknown country has a blank white flag, which reads as a missing picture.
    const flags = new Map(
      images.map((image) => [image.countryName, image.countryCode === 'XX' ? '🌐' : image.flag]),
    );
    return countBy(images, (image) => image.countryName).map((row) => ({
      ...row,
      symbol: flags.get(row.name),
    }));
  });
}
