import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import type { PointOptionsObject, XAxisOptions, YAxisOptions } from 'highcharts';
import { DotChart } from '../dot-chart/dot-chart';
import { ChartBuilder, dot, groupImages, packDots } from '../dot-chart/dot-layout';
import { ImageFeed } from '../services/image-feed';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Day of the week against hour of the day. Hours run across on wide screens, down on phones. */
@Component({
  selector: 'app-time-chart',
  imports: [DotChart],
  template: `<app-dot-chart
    [build]="build"
    label="Photos by day of the week and hour of the day, in your time zone"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeChart {
  private imageFeed = inject(ImageFeed);

  readonly build: ChartBuilder = (width, theme) => {
    const hoursAcross = width >= 700;
    const cells = groupImages(this.imageFeed.images(), (image) => {
      const date = new Date(image.timestamp);
      return `${date.getDay()}-${date.getHours()}`;
    });
    const most = Math.max(...cells.map((cell) => cell.images.length));
    const left = 48;
    const top = 30;
    const cellWidth = (width - left) / (hoursAcross ? 24 : 7);
    const cellHeight = hoursAcross ? 58 : 34;
    const height = top + cellHeight * (hoursAcross ? 7 : 24);
    const perRow = hoursAcross ? 2 : 3;
    const pitch = Math.min(
      15,
      (cellWidth - 4) / perRow,
      (cellHeight - 4) / Math.ceil(most / perRow),
    );

    const points: PointOptionsObject[] = cells.flatMap((cell) => {
      const [day, hour] = cell.key.split('-').map(Number);
      const [column, row] = hoursAcross ? [hour, day] : [day, hour];
      const offsets = packDots(cell.images.length, perRow, pitch);
      return cell.images.map((image, index) =>
        dot(
          image,
          column + 0.5 + offsets[index][0] / cellWidth,
          row + 0.5 + offsets[index][1] / cellHeight,
        ),
      );
    });

    const style = {
      color: theme.ink,
      fontSize: '14px',
      fontWeight: '600',
      textOverflow: 'none',
      whiteSpace: 'nowrap',
    };
    const days: XAxisOptions & YAxisOptions = {
      min: 0,
      max: 7,
      tickPositions: [0, 1, 2, 3, 4, 5, 6, 7],
      labels: {
        style,
        formatter: ({ value }) => DAYS[Number(value)] ?? '',
      },
    };
    const hours: XAxisOptions & YAxisOptions = {
      min: 0,
      max: 24,
      tickPositions: [0, 3, 6, 9, 12, 15, 18, 21, 24],
      labels: {
        style: { ...style, color: theme.inkSoft },
        formatter: ({ value }) => (value === 24 ? '' : `${String(value).padStart(2, '0')}:00`),
      },
    };
    const shared = {
      title: { text: undefined },
      startOnTick: false,
      endOnTick: false,
      lineWidth: 0,
      tickLength: 0,
      gridLineWidth: 1,
      gridLineColor: theme.rule + '66',
    };
    const across = hoursAcross ? hours : days;
    const down = hoursAcross ? days : hours;

    return {
      chart: { height, marginLeft: left, marginTop: top, marginRight: 0, marginBottom: 1 },
      xAxis: {
        ...shared,
        ...across,
        opposite: true,
        labels: {
          ...across.labels,
          align: 'left',
          x: 3,
          y: -1,
          distance: 0,
          autoRotation: undefined,
          step: 1,
        },
      },
      yAxis: {
        ...shared,
        ...down,
        reversed: true,
        labels: { ...down.labels, align: 'left', x: -left, y: 17 },
      },
      series: [{ type: 'scatter', name: 'Photos', data: points, marker: { radius: pitch * 0.43 } }],
    };
  };
}
