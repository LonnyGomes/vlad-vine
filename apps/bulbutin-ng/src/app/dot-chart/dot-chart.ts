import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  inject,
  input,
  viewChild,
} from '@angular/core';
import * as Highcharts from 'highcharts';
import 'highcharts/modules/accessibility';
import { ImageFeed } from '../services/image-feed';
import { placeOf } from '../services/journey';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { getCSSColor } from '../../utils/getCSSColor';
import { ChartBuilder, ChartTheme } from './dot-layout';

/**
 * Shared frame for every chart. One blue dot is always one photo, and choosing a dot opens it.
 */
@Component({
  selector: 'app-dot-chart',
  template: '<div #plot class="plot"></div>',
  styleUrl: './dot-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DotChart implements AfterViewInit, OnDestroy {
  private imageFeed = inject(ImageFeed);
  private zone = inject(NgZone);
  private dates = new DateFormatPipe();
  private plot = viewChild.required<ElementRef<HTMLElement>>('plot');
  private chart?: Highcharts.Chart;
  private width = 0;
  private darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  private frame = 0;
  private redraw = () => {
    // Drawing changes the chart's height, which must not happen inside the resize callback
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.render());
  };
  private resize?: ResizeObserver;

  /** What the chart shows, for screen readers. */
  label = input.required<string>();
  build = input.required<ChartBuilder>();

  ngAfterViewInit() {
    this.render();
    this.darkModeQuery.addEventListener('change', this.redraw);
    this.resize = new ResizeObserver(() => {
      if (this.plot().nativeElement.clientWidth !== this.width) this.redraw();
    });
    this.resize.observe(this.plot().nativeElement);
    // Labels are measured, so they have to be drawn again once the real font is there
    document.fonts?.ready.then(() => this.chart && this.redraw());
  }

  ngOnDestroy() {
    this.darkModeQuery.removeEventListener('change', this.redraw);
    this.resize?.disconnect();
    cancelAnimationFrame(this.frame);
    this.chart?.destroy();
    this.chart = undefined;
  }

  private render() {
    const container = this.plot().nativeElement;
    this.width = container.clientWidth;
    if (!this.width) return;
    this.chart?.destroy();
    this.chart = this.zone.runOutsideAngular(
      () => new Highcharts.Chart(container, this.options(this.width)),
    );
  }

  private options(width: number): Highcharts.Options {
    const theme: ChartTheme = {
      blue: getCSSColor('--primary-color'),
      page: getCSSColor('--page'),
      ink: getCSSColor('--ink'),
      inkSoft: getCSSColor('--ink-soft'),
      rule: getCSSColor('--rule'),
      font: getCSSColor('--body-font'),
    };
    const describe = (id: number) => {
      const image = this.imageFeed.getImageById(id);
      return image
        ? { image, place: placeOf(image).full, date: this.dates.transform(image.timestamp) }
        : null;
    };
    const open = (id: number | undefined) => {
      if (id !== undefined) this.zone.run(() => this.imageFeed.openModal(id));
    };

    return Highcharts.merge(
      {
        chart: {
          backgroundColor: 'transparent',
          animation: false,
          style: { fontFamily: theme.font },
        },
        title: { text: undefined },
        credits: { enabled: false },
        legend: { enabled: false },
        accessibility: {
          description: this.label(),
          landmarkVerbosity: 'disabled',
          point: {
            descriptionFormatter: (point: Highcharts.Point) => {
              const about = describe(point.options.custom?.['id']);
              return about ? `${about.place}, ${about.date}. Open photo.` : '';
            },
          },
          keyboardNavigation: {
            focusBorder: { margin: 3, style: { color: theme.ink, lineWidth: 3, borderRadius: 14 } },
            seriesNavigation: { mode: 'serialize' },
          },
        },
        tooltip: {
          useHTML: true,
          outside: true,
          backgroundColor: theme.ink,
          borderWidth: 0,
          borderRadius: 0,
          shadow: false,
          padding: 10,
          hideDelay: 100,
          animation: false,
          formatter(this: Highcharts.Point) {
            const about = describe(this.options.custom?.['id']);
            if (!about) return false;
            return (
              `<div class="chart-tip" style="width:150px;white-space:normal;color:${theme.page};font-size:13px;line-height:1.3">` +
              `<img src="${about.image.imageThumb}" alt="" width="150" height="150" style="display:block;margin-bottom:8px">` +
              `<b style="display:block;font-size:15px">${about.place}</b>${about.date}</div>`
            );
          },
        },
        plotOptions: {
          series: {
            animation: false,
            states: { inactive: { enabled: false } },
          },
          scatter: {
            color: theme.blue,
            stickyTracking: false,
            marker: {
              symbol: 'circle',
              lineWidth: 0,
              states: { hover: { radiusPlus: 3, lineColor: theme.ink, lineWidth: 3 } },
            },
            jitter: { x: 0, y: 0 },
            point: {
              events: {
                click(this: Highcharts.Point) {
                  this.series.chart.tooltip?.hide(0);
                  open(this.options.custom?.['id']);
                },
              },
            },
          },
        },
      } as Highcharts.Options,
      this.build()(width, theme),
    );
  }
}
