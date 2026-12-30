import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DotChart } from '../dot-chart/dot-chart';
import { ChartBuilder, groupImages, groupedDots } from '../dot-chart/dot-layout';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-model-chart',
  imports: [DotChart],
  template: `
    <app-dot-chart [build]="build" label="Photos taken with each camera" />
    <div class="sr-only">
      <table>
        <caption>
          Photos taken with each camera
        </caption>
        @for (group of groups(); track group.key) {
          <tr>
            <th scope="row">{{ group.label }}</th>
            <td>{{ group.images.length }}{{ group.note }}</td>
          </tr>
        }
      </table>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModelChart {
  private imageFeed = inject(ImageFeed);

  readonly groups = computed(() => {
    const total = this.imageFeed.images().length;
    return groupImages(this.imageFeed.images(), (image) => image.model || 'Unknown').map(
      (group) => ({
        ...group,
        label: group.key === 'Unknown' ? 'Camera not recorded' : group.key,
        note: `, ${((group.images.length / total) * 100).toFixed(1)}%`,
      }),
    );
  });

  readonly build: ChartBuilder = (width, theme) => groupedDots(this.groups(), width, theme);
}
