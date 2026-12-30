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
import { RouterLink } from '@angular/router';
import type { Options } from 'highcharts';
import 'highcharts/modules/heatmap';
import { mountChart } from '../../utils/chart-theme';
import { getCSSColor } from '../../utils/getCSSColor';
import { ImageFeed } from '../services/image-feed';
import { plural } from '../services/photo';
import { hourRange, WEEKDAYS } from '../services/photo-filter';

interface Slot {
  day: number;
  hour: number;
  photos: number;
}

@Component({
  selector: 'app-time-chart',
  imports: [RouterLink],
  templateUrl: './time-chart.html',
  styleUrl: './time-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeChart {
  private zone = inject(NgZone);
  private container = viewChild.required<ElementRef<HTMLElement>>('chart');
  private slots = this.countSlots();

  protected readonly weekdays = WEEKDAYS;
  protected hours = hourRange;
  protected count = (n: number) => plural(n, 'photo');
  protected selected = signal<Slot | undefined>(undefined);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      destroyRef.onDestroy(mountChart(this.container().nativeElement, () => this.options()));
    });
  }

  private countSlots(): Slot[] {
    const slots = new Map<string, Slot>();
    for (const { timestamp, dateEstimated } of inject(ImageFeed).images) {
      if (dateEstimated) continue;
      const day = timestamp.getDay();
      const hour = timestamp.getHours();
      const slot = slots.get(`${day}-${hour}`) ?? { day, hour, photos: 0 };
      slot.photos += 1;
      slots.set(`${day}-${hour}`, slot);
    }
    return [...slots.values()].sort((a, b) => a.day - b.day || a.hour - b.hour);
  }

  private describe = ({ day, hour, photos }: Slot) =>
    `${WEEKDAYS[day]}, ${hourRange(hour)}: ${this.count(photos)}`;

  private options(): Options {
    const slots = this.slots;
    const describe = this.describe;
    const surface = getCSSColor('--surface');
    return {
      accessibility: {
        landmarkVerbosity: 'disabled',
        point: { descriptionFormatter: (point) => describe(slots[point.index]) },
      },
      lang: { accessibility: { chartContainerLabel: 'Photos by day of the week and hour' } },
      chart: { type: 'heatmap', spacing: [4, 0, 4, 0] },
      xAxis: {
        categories: WEEKDAYS.map((day) => day.slice(0, 3)),
        min: 0,
        max: 6,
        opposite: true,
        lineWidth: 0,
      },
      yAxis: {
        min: 0,
        max: 23,
        tickInterval: 2,
        reversed: true,
        startOnTick: false,
        endOnTick: false,
        gridLineWidth: 1,
        labels: { format: '{#if (lt value 10)}0{/if}{value}:00' },
      },
      tooltip: {
        formatter: function () {
          return describe(slots[this.index]);
        },
      },
      colorAxis: {
        min: 0,
        minColor: getCSSColor('--surface-selected'),
        maxColor: getCSSColor('--heat'),
      },
      series: [
        {
          type: 'heatmap',
          name: 'Photos',
          data: slots.map(({ day, hour, photos }) => [day, hour, photos]),
          borderWidth: 2,
          borderColor: surface,
          borderRadius: 4,
          cursor: 'pointer',
          allowPointSelect: true,
          states: {
            select: {
              color: surface,
              borderColor: getCSSColor('--primary-color-dark'),
            },
          },
          dataLabels: {
            enabled: true,
            color: getCSSColor('--text-color'),
            style: { fontSize: '13px', fontWeight: '600', textOutline: 'none' },
          },
          point: {
            events: {
              select: (event) => {
                const { index } = event.target as unknown as { index: number };
                this.zone.run(() => this.selected.set(slots[index]));
              },
            },
          },
        },
      ],
    };
  }
}
