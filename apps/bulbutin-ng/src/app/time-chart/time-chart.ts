import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { Options, Point } from 'highcharts';
import { axisTheme, chartTheme } from '../../utils/chart-theme';
import { countBy, photos } from '../../utils/count-by';
import { getCSSColor } from '../../utils/getCSSColor';
import { mediaQuery } from '../../utils/media';
import { Chart } from '../chart/chart';
import { ImageFeed } from '../services/image-feed';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const clock = (hour: number | string) => `${String(hour).padStart(2, '0')}:00`;

@Component({
  selector: 'app-time-chart',
  imports: [Chart],
  template: '<app-chart [options]="options()" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeChart {
  private imageFeed = inject(ImageFeed);
  private isDarkMode = mediaQuery('(prefers-color-scheme: dark)');

  /** [day of the week, hour, photos] for every hour that has a photo. */
  readonly cells = computed(() =>
    countBy(this.imageFeed.images(), (image) => {
      const date = new Date(image.timestamp);
      return `${date.getDay()} ${date.getHours()}`;
    }).map(({ name, count }) => {
      const [day, hour] = name.split(' ').map(Number);
      return [day, hour, count];
    }),
  );

  protected options = computed<Options>(() => {
    const dark = this.isDarkMode();
    const cells = this.cells();
    const busiest = Math.max(...cells.map(([, , count]) => count));
    const theme = chartTheme('Number of photos by day of the week and hour of the day.');
    const xAxis = axisTheme();
    const yAxis = axisTheme();
    // Cells run from pale to deep in light mode and the other way round in dark mode.
    const inkFor = (count: number) => {
      const strength = (count - 1) / Math.max(1, busiest - 1);
      if (dark) return strength < 0.5 ? '#ffffff' : '#04101a';
      return strength > 0.5 ? '#ffffff' : '#0b2536';
    };

    return {
      ...theme,
      chart: { ...theme.chart, type: 'heatmap' },
      xAxis: { ...xAxis, categories: DAYS, opposite: true, lineWidth: 0 },
      yAxis: {
        ...yAxis,
        title: { text: undefined },
        min: 0,
        max: 23,
        tickInterval: 3,
        startOnTick: false,
        endOnTick: false,
        reversed: true,
        gridLineWidth: 0,
        labels: { ...yAxis.labels, formatter: ({ value }) => clock(value) },
      },
      colorAxis: {
        min: 1,
        max: busiest,
        minColor: getCSSColor('--heat-low'),
        maxColor: getCSSColor('--heat-high'),
      },
      tooltip: {
        ...theme.tooltip,
        formatter: function (this: Point) {
          const [day, hour, count] = cells[this.index];
          return `<b>${DAYS[day]} ${clock(hour)}</b><br/>${photos(count)}`;
        },
      },
      series: [
        {
          type: 'heatmap',
          name: 'Photos',
          data: cells.map(([x, y, value]) => ({
            x,
            y,
            value,
            name: `${DAYS[x]} ${clock(y)}, ${photos(value)}`,
            dataLabels: { color: inkFor(value) },
          })),
          borderWidth: 2,
          borderColor: getCSSColor('--surface-raised'),
          borderRadius: 4,
          dataLabels: {
            enabled: true,
            style: { fontSize: '12px', fontWeight: '600', textOutline: 'none' },
          },
        },
      ],
    };
  });
}
