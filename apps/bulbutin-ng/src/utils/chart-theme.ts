import * as Highcharts from 'highcharts';
import 'highcharts/modules/accessibility';
import { getCSSColor } from './getCSSColor';

/** Shared look for every chart, read from the theme so it follows light and dark mode. */
export function chartTheme(): Highcharts.Options {
  const muted = getCSSColor('--text-muted');
  const axis: Highcharts.XAxisOptions & Highcharts.YAxisOptions = {
    title: { text: undefined },
    labels: { style: { color: muted, fontSize: '13px' } },
    lineColor: getCSSColor('--border'),
    tickColor: getCSSColor('--border'),
    gridLineColor: getCSSColor('--border'),
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    chart: {
      backgroundColor: 'transparent',
      animation: reducedMotion ? false : undefined,
      style: { fontFamily: getCSSColor('--body-font') },
    },
    accessibility: {
      keyboardNavigation: {
        focusBorder: {
          margin: 3,
          style: { color: getCSSColor('--focus'), lineWidth: 3, borderRadius: 4 },
        },
      },
    },
    title: { text: undefined },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: { ...axis },
    yAxis: { ...axis },
    tooltip: {
      backgroundColor: getCSSColor('--surface'),
      borderColor: getCSSColor('--border-control'),
      style: { color: getCSSColor('--text-color'), fontSize: '14px' },
    },
    plotOptions: { series: { animation: reducedMotion ? false : { duration: 500 } } },
  };
}

/** Draws a chart now and again after a colour scheme change. Returns a function that removes it. */
export function mountChart(container: HTMLElement, options: () => Highcharts.Options): () => void {
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  let chart: Highcharts.Chart | undefined;
  const draw = () => {
    chart?.destroy();
    chart = Highcharts.chart(container, Highcharts.merge(chartTheme(), options()));
  };
  draw();
  darkMode.addEventListener('change', draw);
  return () => {
    darkMode.removeEventListener('change', draw);
    chart?.destroy();
  };
}
