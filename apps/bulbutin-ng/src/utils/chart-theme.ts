import type { AxisOptions, Options, XAxisOptions, YAxisOptions } from 'highcharts';
import { getCSSColor } from './getCSSColor';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What every chart shares: type, tooltip, motion and accessibility, all read from the site's tokens. */
export function chartTheme(description: string): Options {
  return {
    chart: {
      backgroundColor: 'transparent',
      spacing: [4, 4, 4, 4],
      animation: !reducedMotion(),
      style: { fontFamily: getCSSColor('--body-font') },
    },
    title: { text: undefined },
    legend: { enabled: false },
    credits: { enabled: false },
    accessibility: {
      description,
      landmarkVerbosity: 'disabled', // Each chart already sits in a section with a heading
      point: { descriptionFormat: '{point.name}' },
      keyboardNavigation: {
        focusBorder: { style: { color: getCSSColor('--focus-color'), lineWidth: 3 }, margin: 3 },
      },
    },
    tooltip: {
      backgroundColor: getCSSColor('--surface-raised'),
      borderColor: getCSSColor('--control-edge'),
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
      outside: false,
      shadow: { color: '#0a1a28', opacity: 0.12, offsetX: 0, offsetY: 2, width: 5 },
      style: { color: getCSSColor('--text-color'), fontSize: '14px', fontWeight: '500' },
    },
    plotOptions: { series: { animation: reducedMotion() ? false : { duration: 500 } } },
  };
}

/** Axis text and lines that stay behind the data. */
export function axisTheme(title?: string): XAxisOptions & YAxisOptions {
  const muted = getCSSColor('--text-muted');
  const grid = getCSSColor('--chart-grid');
  const theme: AxisOptions = {
    title: { text: title, style: { color: muted, fontSize: '13px', fontWeight: '600' } },
    labels: { style: { color: muted, fontSize: '13px', fontWeight: '500' } },
    lineColor: grid,
    tickColor: grid,
    gridLineColor: grid,
  };
  return theme as XAxisOptions & YAxisOptions;
}
