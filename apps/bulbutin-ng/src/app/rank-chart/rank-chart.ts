import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Options } from 'highcharts';
import { mountChart } from '../../utils/chart-theme';
import { getCSSColor } from '../../utils/getCSSColor';
import { PlaceOption } from '../services/photo-filter';
import { plural } from '../services/photo';

/** Photos per country, state or camera. Each row is a link to exactly those photos. */
@Component({
  selector: 'app-rank-chart',
  imports: [RouterLink],
  templateUrl: './rank-chart.html',
  styleUrl: './rank-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankChart {
  items = input.required<PlaceOption[]>();
  /** The filter that a row sets. */
  filterBy = input.required<'place' | 'camera'>();
  showShare = input(false);

  protected readonly rowHeight = 44;
  protected flags = computed(() => this.items().some((item) => item.flag));
  private total = computed(() => this.items().reduce((sum, item) => sum + item.count, 0));
  private bars = viewChild.required<ElementRef<HTMLElement>>('bars');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      destroyRef.onDestroy(mountChart(this.bars().nativeElement, () => this.options()));
    });
  }

  protected link = (item: PlaceOption) => ({ [this.filterBy()]: item.value });

  protected valueText(item: PlaceOption): string {
    const photos = plural(item.count, 'photo');
    return this.showShare() ? `${photos}, ${this.share(item)}` : photos;
  }

  private share = (item: PlaceOption) => `${((100 * item.count) / this.total()).toFixed(1)}%`;

  private options(): Options {
    const items = this.items();
    const labels = items.map((item) =>
      this.showShare() ? `${item.count} (${this.share(item)})` : `${item.count}`,
    );
    return {
      // The links beside the bars already say everything the chart shows.
      accessibility: { enabled: false },
      chart: { type: 'bar', margin: [0, this.showShare() ? 96 : 40, 0, 0], spacing: [0, 0, 0, 0] },
      xAxis: { visible: false, min: 0, max: items.length - 1 },
      yAxis: { visible: false, min: 0, max: Math.max(...items.map((item) => item.count)) },
      tooltip: { enabled: false },
      plotOptions: {
        bar: { pointPadding: 0, groupPadding: 0, pointWidth: 18, borderWidth: 0, borderRadius: 4 },
      },
      series: [
        {
          type: 'bar',
          color: getCSSColor('--primary-color'),
          data: items.map((item) => item.count),
          dataLabels: {
            enabled: true,
            inside: false,
            crop: false,
            overflow: 'allow',
            formatter: function () {
              return labels[this.index];
            },
            style: {
              color: getCSSColor('--text-color'),
              fontSize: '14px',
              fontWeight: '600',
              textOutline: 'none',
            },
          },
        },
      ],
    };
  }
}
