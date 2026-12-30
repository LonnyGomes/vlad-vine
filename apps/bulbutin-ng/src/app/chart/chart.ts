import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
} from '@angular/core';
import * as Highcharts from 'highcharts';
import 'highcharts/modules/accessibility';
import 'highcharts/modules/heatmap';

/** Draws Highcharts options and redraws when they change. The host element sets the size. */
@Component({
  selector: 'app-chart',
  template: '',
  styles: ':host { display: block; width: 100%; height: 100%; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Chart implements OnDestroy {
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private chart?: Highcharts.Chart;

  options = input.required<Highcharts.Options>();

  constructor() {
    effect(() => {
      this.chart?.destroy();
      this.chart = new Highcharts.Chart(this.host, this.options());
    });
  }

  ngOnDestroy() {
    this.chart?.destroy();
  }
}
