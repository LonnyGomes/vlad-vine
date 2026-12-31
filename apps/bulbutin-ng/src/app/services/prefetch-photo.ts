import { Directive, inject, input, OnDestroy } from '@angular/core';
import { saveData } from './image-feed';
import { Photo } from './photo';
import { PhotoLoader } from './photo-loader';

@Directive({
  selector: '[prefetchPhoto]',
  host: {
    '(pointerenter)': 'hover($event)',
    '(pointerleave)': 'cancel()',
    '(pointerdown)': 'start()',
    '(focus)': 'start()',
  },
})
export class PrefetchPhoto implements OnDestroy {
  readonly prefetchPhoto = input.required<Photo>();
  private readonly loader = inject(PhotoLoader);
  private timer?: number;

  hover(event: PointerEvent) {
    if (event.pointerType === 'mouse') this.timer = window.setTimeout(() => this.start(), 160);
  }

  start() {
    this.cancel();
    if (!saveData()) this.loader.prefetch(this.prefetchPhoto());
  }

  cancel() {
    window.clearTimeout(this.timer);
  }

  ngOnDestroy() {
    this.cancel();
  }
}
