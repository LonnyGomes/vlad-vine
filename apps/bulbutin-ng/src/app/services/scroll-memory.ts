import { inject, Injectable } from '@angular/core';
import { Router, Scroll } from '@angular/router';
import { filter } from 'rxjs/operators';
import { readFilter } from './photo-filter';

/**
 * Restores the scroll position on Back and Forward, and starts new pages and new results at the
 * top. Unlike the router's own option, it leaves the page alone when only a photo opens or closes.
 */
@Injectable({ providedIn: 'root' })
export class ScrollMemory {
  private readonly router = inject(Router);
  private view?: string;

  start() {
    this.router.events
      .pipe(filter((event): event is Scroll => event instanceof Scroll))
      .subscribe((event) => {
        const view = this.viewOf(this.router.url);
        const changed = this.view !== undefined && this.view !== view;
        this.view = view;
        if (event.position) window.scrollTo(...event.position);
        else if (changed) window.scrollTo(0, 0);
      });
  }

  private viewOf(url: string): string {
    const { root, queryParams } = this.router.parseUrl(url);
    return JSON.stringify([root.children['primary']?.toString(), readFilter(queryParams)]);
  }
}
