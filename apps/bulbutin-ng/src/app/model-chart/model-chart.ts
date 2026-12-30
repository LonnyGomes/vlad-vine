import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { countBy } from '../../utils/count-by';
import { BarChart } from '../bar-chart/bar-chart';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-model-chart',
  imports: [BarChart],
  template:
    '<app-bar-chart [rows]="rows()" description="Number of photos taken with each camera model." />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModelChart {
  private imageFeed = inject(ImageFeed);

  readonly rows = computed(() =>
    countBy(this.imageFeed.images(), (image) => image.model || 'Unknown'),
  );
}
