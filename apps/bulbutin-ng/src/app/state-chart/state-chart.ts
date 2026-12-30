import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { countBy } from '../../utils/count-by';
import { BarChart } from '../bar-chart/bar-chart';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-state-chart',
  imports: [BarChart],
  template: '<app-bar-chart [rows]="rows()" description="Number of photos in each US state." />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateChart {
  private imageFeed = inject(ImageFeed);

  readonly rows = computed(() =>
    countBy(
      this.imageFeed.images().filter((image) => image.countryCode === 'US' && image.adminName1),
      (image) => image.adminName1,
    ),
  );
}
