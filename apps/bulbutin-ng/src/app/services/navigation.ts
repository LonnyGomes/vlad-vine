import { computed, inject, Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';
import { IconName } from '../icon/icon';
import { Gallery, Section } from './gallery';

interface Tab {
  path: string;
  label: string;
  icon: IconName;
  active: boolean;
  queryParams: Params;
}

const TABS: { section: Section; label: string; icon: IconName }[] = [
  { section: 'feed', label: 'Photos', icon: 'photos' },
  { section: 'map', label: 'Map', icon: 'map' },
  { section: 'stats', label: 'Stats', icon: 'stats' },
];

/** The three main destinations, shared by the header and the phone tab bar. */
@Injectable({ providedIn: 'root' })
export class Navigation {
  private gallery = inject(Gallery);

  /** Moving between photos and map keeps the filter. Choosing the current tab again clears it. */
  readonly tabs = computed<Tab[]>(() =>
    TABS.map(({ section, label, icon }) => {
      const active = this.gallery.section() === section;
      const queryParams = active || section === 'stats' ? {} : { ...this.gallery.filter() };
      return { path: `/${section}`, label, icon, active, queryParams };
    }),
  );

  /** Upright phones have no room for the filters, so a header button opens them over the page. */
  readonly filterOpen = signal(false);
  /** The photo strip under the map on upright phones. Stays as it was between visits to the map. */
  readonly shelfOpen = signal(false);

  closeFilter() {
    if (!this.filterOpen()) return;
    this.filterOpen.set(false);
    // The focused control is about to disappear.
    if (document.activeElement?.closest('#filters')) document.getElementById('filter-button')?.focus();
  }

  /** The router ignores links to the current address, so return to the top here. */
  activated(tab: Tab) {
    if (tab.active) window.scrollTo(0, 0);
  }
}
