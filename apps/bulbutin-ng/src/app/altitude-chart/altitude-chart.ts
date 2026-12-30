import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import type { AxisPlotLinesOptions, PointOptionsObject } from 'highcharts';
import { DotChart } from '../dot-chart/dot-chart';
import { ChartBuilder, dot } from '../dot-chart/dot-layout';
import { ImageFeed } from '../services/image-feed';

/** Every photo on a stem as tall as the ground it was taken on, in the order of the trip. */
@Component({
  selector: 'app-altitude-chart',
  imports: [DotChart],
  template: `<app-dot-chart
    [build]="build"
    label="Altitude of each photo in feet, oldest photo first"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AltitudeChart {
  private imageFeed = inject(ImageFeed);

  readonly build: ChartBuilder = (width, theme) => {
    const narrow = width < 600;
    const average = this.imageFeed.stats().altitude.average;
    const images = this.imageFeed
      .images()
      .filter((image) => image.altitude != null)
      .reverse();
    const heights = images.map((image) => image.altitude!);
    const highest = heights.indexOf(Math.max(...heights));
    const lowest = heights.indexOf(Math.min(...heights));

    const label = (text: string, below: boolean): PointOptionsObject => ({
      dataLabels: {
        enabled: true,
        format: text,
        align: 'center',
        y: below ? 24 : -10,
        crop: false,
        overflow: 'justify',
        allowOverlap: true,
        style: {
          color: theme.ink,
          fontSize: '15px',
          fontWeight: '800',
          textOutline: `5px ${theme.page}`,
        },
      } as PointOptionsObject['dataLabels'],
    });
    const points = images.map((image, index) => ({
      ...dot(image, index, image.altitude!),
      ...(index === highest ? label(`${image.altitude!.toLocaleString('en-US')} ft`, false) : {}),
      ...(index === lowest ? label(`${image.altitude!.toLocaleString('en-US')} ft`, true) : {}),
    }));

    const left = narrow ? 52 : 60;
    const step = (width - left - 12) / images.length;
    const years: AxisPlotLinesOptions[] = [];
    let labelEnd = -1;
    let line = 0;
    images.forEach((image, index) => {
      const year = new Date(image.timestamp).getFullYear();
      if (index && year === new Date(images[index - 1].timestamp).getFullYear()) return;
      // A year with few photos is narrower than its label, so the next one drops down a line
      line = index * step < labelEnd ? line + 1 : 0;
      labelEnd = index * step + 48;
      years.push({
        value: index - 0.5,
        width: index ? 1 : 0,
        color: theme.rule,
        label: {
          text: String(year),
          rotation: 0,
          align: 'left',
          verticalAlign: 'top',
          x: 6,
          y: 14 + line * 18,
          style: { color: theme.ink, fontSize: '14px', fontWeight: '700' },
        },
      });
    });

    return {
      chart: {
        height: narrow ? 380 : 440,
        marginLeft: left,
        marginRight: 12,
        marginTop: 4,
        marginBottom: 12,
      },
      xAxis: {
        visible: true,
        lineWidth: 0,
        tickLength: 0,
        labels: { enabled: false },
        plotLines: years,
      },
      yAxis: {
        title: { text: undefined },
        min: -1000,
        max: narrow ? 10000 : 9600,
        startOnTick: false,
        endOnTick: false,
        tickPositions: [0, 2000, 4000, 6000, 8000],
        gridLineWidth: 0,
        labels: {
          format: '{value:,.0f}',
          reserveSpace: false,
          style: {
            color: theme.inkSoft,
            fontSize: narrow ? '12px' : '14px',
            fontWeight: '600',
            textOverflow: 'none',
            whiteSpace: 'nowrap',
          },
        },
        plotLines: [
          { value: 0, width: 3, color: theme.ink, zIndex: 3 },
          {
            value: average,
            width: 1,
            color: theme.ink,
            dashStyle: 'ShortDash',
            zIndex: 3,
          },
        ],
      },
      series: [
        {
          type: 'column',
          name: 'Stems',
          data: heights,
          color: theme.rule,
          pointWidth: narrow ? 1 : 2,
          borderWidth: 0,
          enableMouseTracking: false,
          accessibility: { enabled: false },
        },
        { type: 'scatter', name: 'Photos', data: points, marker: { radius: narrow ? 4 : 5.5 } },
      ],
    };
  };
}
