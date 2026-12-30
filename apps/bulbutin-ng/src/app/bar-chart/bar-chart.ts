import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Options, Point, SeriesBarOptions } from 'highcharts';
import { axisTheme, chartTheme } from '../../utils/chart-theme';
import { photos } from '../../utils/count-by';
import { getCSSColor } from '../../utils/getCSSColor';
import { mediaQuery } from '../../utils/media';
import { Chart } from '../chart/chart';

export interface BarRow {
  name: string;
  count: number;
  /** Shown before the name, e.g. a flag. */
  symbol?: string;
}

/** Photo counts by category. Each bar fills a sunken track and carries its own number. */
@Component({
  selector: 'app-bar-chart',
  imports: [Chart],
  template: '<app-chart [options]="options()" />',
  styles: ':host { display: block; height: 100%; }',
  host: { '[style.min-height.px]': 'rows().length * (isNarrow() ? 46 : 32) + 8' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChart {
  rows = input.required<BarRow[]>();
  description = input.required<string>();

  private isDarkMode = mediaQuery('(prefers-color-scheme: dark)');

  /** On the smallest phones the names go above the bars, which would otherwise be stubs. */
  protected isNarrow = mediaQuery('(max-width: 359px)');

  protected options = computed<Options>(() => {
    this.isDarkMode(); // Colours are read from CSS, so draw again when the theme changes
    const narrow = this.isNarrow();
    const rows = this.rows();
    const theme = chartTheme(this.description());
    const axis = axisTheme();
    const longest = Math.max(...rows.map((row) => row.count));
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    const label = (row: BarRow) => (row.symbol ? `${row.symbol}  ${row.name}` : row.name);
    const bar: SeriesBarOptions = {
      type: 'bar',
      pointWidth: 14,
      borderWidth: 0,
      borderRadius: { radius: 7, scope: 'point', where: 'all' },
      grouping: false,
    };

    return {
      ...theme,
      chart: {
        ...theme.chart,
        type: 'bar',
        marginRight: 40,
        ...(narrow && { marginLeft: 4, marginTop: 12, marginBottom: 0 }),
      },
      xAxis: {
        ...axis,
        categories: rows.map(label),
        lineWidth: 0,
        labels: {
          ...axis.labels,
          step: 1,
          align: 'left',
          reserveSpace: !narrow,
          ...(narrow && { x: 0, y: -13 }),
          style: {
            color: getCSSColor('--text-color'),
            fontSize: '14px',
            fontWeight: '500',
            whiteSpace: 'nowrap',
            textOverflow: 'none',
          },
        },
        accessibility: { description: 'Name' },
      },
      yAxis: {
        ...axis,
        // Every bar has its number, so the scale itself can stay quiet.
        visible: false,
        max: longest,
        endOnTick: false,
        accessibility: { description: 'Number of photos' },
      },
      tooltip: {
        ...theme.tooltip,
        formatter: function (this: Point) {
          const { count } = rows[this.x];
          const share = Math.round((count / total) * 100);
          return `<b>${label(rows[this.x])}</b><br/>${photos(count)}, ${share}% of these`;
        },
      },
      series: [
        {
          ...bar,
          name: 'Scale',
          data: rows.map(() => longest),
          color: getCSSColor('--surface-sunken'),
          animation: false,
          enableMouseTracking: false,
          accessibility: { enabled: false },
          // On the track rather than the bar, so the numbers line up in a column.
          dataLabels: {
            enabled: true,
            align: 'left',
            crop: false,
            overflow: 'allow',
            formatter: function (this: Point) {
              return String(rows[this.x].count);
            },
            style: {
              color: getCSSColor('--text-color'),
              fontSize: '14px',
              fontWeight: '700',
              textOutline: 'none',
            },
          },
          states: { inactive: { enabled: false } },
        },
        {
          ...bar,
          name: 'Photos',
          data: rows.map((row) => ({ y: row.count, name: `${row.name}, ${photos(row.count)}` })),
          color: getCSSColor('--chart-fill'),
          stickyTracking: true,
        },
      ],
    };
  });
}
