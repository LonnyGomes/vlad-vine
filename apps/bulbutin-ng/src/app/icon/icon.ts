import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** One icon set for the site: 24px grid, 1.75px round strokes, drawn in the current text colour. */
const ICONS = {
  photos:
    'M8 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2M6.5 15l3.4-3.4a1.6 1.6 0 0 1 2.2 0L17.5 17M15.5 8.5h.01',
  pin: 'M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21ZM12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z',
  chart: 'M4 4v14a2 2 0 0 0 2 2h14M8.5 16v-5M12.5 16V8M16.5 16v-3',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5.2l3.4 2',
  distance: 'M12 3v2M12 13v8M5 5h11.5L20 9l-3.5 4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  mountain: 'M3 19 9 7l4.2 8.4M10.8 19l5-8 5.2 8ZM3 19h7.8',
  camera:
    'M12.5 5H9.3L7.8 7.2H5a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6M11.5 16.8a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6ZM18.5 3v6M15.5 6h6',
  close: 'M6 6l12 12M18 6 6 18',
  previous: 'M14.5 5.5 8 12l6.5 6.5',
  next: 'M9.5 5.5 16 12l-6.5 6.5',
  globe:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.5 9.5h17M3.5 14.5h17M12 3c2.5 2.5 3.7 5.5 3.7 9s-1.2 6.5-3.7 9c-2.5-2.5-3.7-5.5-3.7-9S9.5 5.5 12 3Z',
} as const;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path [attr.d]="path()" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: 1em;
      height: 1em;
      font-size: 24px;
    }
    svg {
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.75;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  name = input.required<IconName>();
  protected path = computed(() => ICONS[this.name()]);
}
