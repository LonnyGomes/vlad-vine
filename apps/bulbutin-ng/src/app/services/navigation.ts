import { computed, inject, Injectable } from '@angular/core';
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

  /** The router ignores links to the current address, so return to the top here. */
  activated(tab: Tab) {
    if (tab.active) window.scrollTo(0, 0);
  }
}
