import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  NgZone,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import type { Options } from 'highcharts';
import { mountChart } from '../../utils/chart-theme';
import { getCSSColor } from '../../utils/getCSSColor';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { Gallery, OPENED_HERE } from '../services/gallery';
import { ImageFeed } from '../services/image-feed';
import { Photo } from '../services/photo';

@Component({
  selector: 'app-altitude-chart',
  imports: [DateFormatPipe, DecimalPipe, RouterLink],
  templateUrl: './altitude-chart.html',
  styleUrl: './altitude-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AltitudeChart {
  protected gallery = inject(Gallery);
  protected readonly openedHere = OPENED_HERE;
  private zone = inject(NgZone);
  private container = viewChild.required<ElementRef<HTMLElement>>('chart');
  /** Oldest first, as the time axis runs. */
  protected readonly photos = inject(ImageFeed)
    .images.filter((photo) => photo.altitude != null)
    .reverse();

  protected selected = signal<Photo | undefined>(undefined);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      destroyRef.onDestroy(mountChart(this.container().nativeElement, () => this.options()));
    });
  }

  private label(photo: Photo): string {
    const date = new DateFormatPipe().transform(photo, 'date');
    return `${photo.place}, ${date}, ${Math.round(photo.altitude!).toLocaleString('en-US')} feet`;
  }

  private options(): Options {
    const photos = this.photos;
    const text = getCSSColor('--text-muted');
    return {
      accessibility: {
        landmarkVerbosity: 'disabled',
        point: { descriptionFormatter: (point) => this.label(photos[point.index]) },
      },
      lang: { accessibility: { chartContainerLabel: 'Altitude of each photo over time' } },
      chart: { type: 'scatter', spacing: [8, 4, 4, 0] },
      xAxis: { type: 'datetime' },
      yAxis: { title: { text: 'Feet', style: { color: text, fontSize: '13px' } } },
      tooltip: {
        formatter: function () {
          return photos[this.index].place + '<br>' + this.y!.toLocaleString('en-US') + ' ft';
        },
      },
      series: [
        {
          type: 'scatter',
          name: 'Altitude',
          color: getCSSColor('--primary-color'),
          data: photos.map((photo) => [photo.timestamp.getTime(), photo.altitude!]),
          cursor: 'pointer',
          stickyTracking: true,
          allowPointSelect: true,
          marker: {
            radius: 6,
            symbol: 'circle',
            lineWidth: 1,
            lineColor: getCSSColor('--surface'),
            states: {
              select: {
                radius: 9,
                fillColor: getCSSColor('--primary-color-dark'),
                lineColor: getCSSColor('--surface'),
                lineWidth: 2,
              },
            },
          },
          point: {
            events: {
              select: (event) => {
                const { index } = event.target as unknown as { index: number };
                this.zone.run(() => this.selected.set(photos[index]));
              },
            },
          },
        },
      ],
    };
  }
}
