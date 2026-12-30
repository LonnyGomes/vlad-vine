import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { Options, Point } from 'highcharts';
import { ImageResult } from 'parse-photos/types';
import { axisTheme, chartTheme } from '../../utils/chart-theme';
import { getCSSColor } from '../../utils/getCSSColor';
import { mediaQuery } from '../../utils/media';
import { placeOf } from '../../utils/place';
import { Chart } from '../chart/chart';
import { ImageFeed } from '../services/image-feed';

const feet = (image: ImageResult) => `${image.altitude!.toLocaleString('en-US')} feet`;
const date = (image: ImageResult) =>
  new Date(image.timestamp).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

@Component({
  selector: 'app-altitude-chart',
  imports: [Chart],
  template: '<app-chart [options]="options()" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AltitudeChart {
  private imageFeed = inject(ImageFeed);
  private isDarkMode = mediaQuery('(prefers-color-scheme: dark)');

  protected options = computed<Options>(() => {
    this.isDarkMode(); // Colours are read from CSS, so draw again when the theme changes
    const theme = chartTheme('Altitude of each photo in feet, by the date it was taken.');
    const xAxis = axisTheme();
    const yAxis = axisTheme('Feet');
    // Oldest first: Highcharts expects ascending x values.
    const images = this.imageFeed
      .images()
      .filter((image) => image.altitude != null)
      .reverse();

    return {
      ...theme,
      chart: { ...theme.chart, type: 'scatter' },
      xAxis: { ...xAxis, type: 'datetime', tickPixelInterval: 90 },
      yAxis: { ...yAxis, tickAmount: 5 },
      tooltip: {
        ...theme.tooltip,
        formatter: function (this: Point) {
          return `<b>${feet(images[this.index])}</b><br/>${this.name}`;
        },
      },
      series: [
        {
          type: 'scatter',
          name: 'Altitude',
          data: images.map((image) => ({
            x: new Date(image.timestamp).getTime(),
            y: image.altitude!,
            name: `${placeOf(image).name}, ${date(image)}`,
          })),
          accessibility: { point: { descriptionFormat: '{point.name}, {y} feet' } },
          color: getCSSColor('--chart-fill'),
          stickyTracking: true, // The nearest point answers, so a fingertip need not be exact
          marker: {
            radius: 6,
            symbol: 'circle',
            lineWidth: 2,
            lineColor: getCSSColor('--surface-raised'),
            states: { hover: { radius: 8, lineColor: getCSSColor('--text-color') } },
          },
        },
      ],
    };
  });
}
