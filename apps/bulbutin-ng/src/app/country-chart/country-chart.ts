import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DotChart } from '../dot-chart/dot-chart';
import { ChartBuilder, groupImages, groupedDots } from '../dot-chart/dot-layout';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-country-chart',
  imports: [DotChart],
  template: `
    <app-dot-chart [build]="build" label="Photos in each country" />
    <div class="sr-only">
      <table>
        <caption>
          Photos in each country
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
export class CountryChart {
  private imageFeed = inject(ImageFeed);

  readonly groups = computed(() =>
    groupImages(this.imageFeed.images(), (image) => image.countryCode).map((group) => {
      const { flag, countryName } = group.images[0];
      const known = group.key !== 'XX';
      return { ...group, label: known ? `${flag} ${countryName}` : 'No country on file', note: '' };
    }),
  );

  readonly build: ChartBuilder = (width, theme) => groupedDots(this.groups(), width, theme);
}
